package co.granizados.pos.reporte;

import co.granizados.pos.comun.AppProperties;
import co.granizados.pos.equipo.EquipoService;
import co.granizados.pos.gasto.Gasto;
import co.granizados.pos.gasto.GastoRepository;
import co.granizados.pos.inventario.EntradaInventarioRepository;
import co.granizados.pos.inventario.TipoMovimiento;
import co.granizados.pos.pedido.PedidoService;
import co.granizados.pos.plata.IngresoRepository;
import co.granizados.pos.plata.Retiro;
import co.granizados.pos.plata.RetiroRepository;
import co.granizados.pos.venta.MetodoPago;
import co.granizados.pos.venta.Venta;
import co.granizados.pos.venta.VentaRepository;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.HashSet;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Las cuentas del dueño semana por semana en un solo CSV: lo que vendió, lo que costó (producto, logo y pitillo), lo que
 * se llevó el equipo, los gastos (con el transporte aparte), lo que pagó a los trabajadores y al proveedor y lo que se
 * pagó él. Es lo que hace falta para saber a dónde se va la plata. Cada semana arranca el lunes; la primera y la última
 * cuentan solo los días pedidos.
 */
@Service
public class CuentasService {

    /** Más de esto no es una consulta de cuentas sino un respaldo (para eso está la copia). */
    private static final int MAX_DIAS = 400;

    private final VentaRepository ventas;
    private final GastoRepository gastos;
    private final EntradaInventarioRepository movimientos;
    private final IngresoRepository ingresos;
    private final RetiroRepository retiros;
    private final PedidoService pedidos;
    private final EquipoService equipo;
    private final ZoneId zona;

    public CuentasService(VentaRepository ventas, GastoRepository gastos, EntradaInventarioRepository movimientos,
                          IngresoRepository ingresos, RetiroRepository retiros, PedidoService pedidos, EquipoService equipo,
                          AppProperties props) {
        this.ventas = ventas;
        this.gastos = gastos;
        this.movimientos = movimientos;
        this.ingresos = ingresos;
        this.retiros = retiros;
        this.pedidos = pedidos;
        this.equipo = equipo;
        this.zona = props.zoneId();
    }

    /** Lo de una semana, en pesos enteros. */
    private static final class Semana {
        final LocalDate lunes;
        LocalDate desde, hasta;
        int granizados;
        long ventas, costo, mermas, gastos, transporte, gastoTrabajadores, equipoGano, ingresosExtra, pagosEquipo, pedidos, retiros;
        final Set<LocalDate> dias = new HashSet<>();

        Semana(LocalDate lunes) {
            this.lunes = lunes;
        }

        long equipo() {
            return Math.max(equipoGano, gastoTrabajadores);
        }

        long gananciaReal() {
            return ventas - costo - mermas - gastos - equipo() + ingresosExtra;
        }
    }

    @Transactional(readOnly = true)
    public String csv(String desdeTexto, String hastaTexto) {
        LocalDate desde = LocalDate.parse(desdeTexto);
        LocalDate hasta = LocalDate.parse(hastaTexto);
        if (hasta.isBefore(desde)) throw new IllegalArgumentException("El rango está al revés");
        if (ChronoUnit.DAYS.between(desde, hasta) > MAX_DIAS) throw new IllegalArgumentException("Pide máximo " + MAX_DIAS + " días");
        Instant inicio = desde.atStartOfDay(zona).toInstant();
        Instant fin = hasta.plusDays(1).atStartOfDay(zona).toInstant();

        Map<LocalDate, Semana> semanas = new TreeMap<>();
        // Todas las semanas del rango salen, hayan vendido o no (una semana en cero también dice algo)
        for (LocalDate d = desde.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)); !d.isAfter(hasta); d = d.plusWeeks(1)) {
            Semana s = new Semana(d);
            s.desde = d.isBefore(desde) ? desde : d;
            LocalDate domingo = d.plusDays(6);
            s.hasta = domingo.isAfter(hasta) ? hasta : domingo;
            semanas.put(d, s);
        }

        for (Venta v : ventas.entre(inicio, fin)) {
            LocalDate dia = v.getCreadaEn().atZone(zona).toLocalDate();
            Semana s = semanas.get(lunesDe(dia));
            if (s == null) continue;
            s.ventas += v.getTotal();
            s.costo += (long) v.getCostoUnitario() * v.getCantidad();
            if (!v.esDelTrabajador() && v.getMetodo() != MetodoPago.REGALO) {
                s.granizados += v.getCantidad();
                s.dias.add(dia);
            }
        }
        for (var e : movimientos.entre(TipoMovimiento.MERMA, inicio, fin)) {
            Semana s = semanas.get(lunesDe(e.getCreadaEn().atZone(zona).toLocalDate()));
            if (s != null) s.mermas += (long) -e.getCantidad() * e.getProducto().getCosto();
        }
        for (Gasto g : gastos.findByCreadoEnGreaterThanEqualAndCreadoEnLessThanOrderByCreadoEnDescIdDesc(inicio, fin)) {
            Semana s = semanas.get(lunesDe(g.getCreadoEn().atZone(zona).toLocalDate()));
            if (s == null || g.esCompra()) continue;
            if (CierreMesService.TRABAJADORES.equalsIgnoreCase(g.getCategoria())) {
                s.gastoTrabajadores += g.getMonto();
            } else {
                s.gastos += g.getMonto();
                if ("TRANSPORTE".equalsIgnoreCase(g.getCategoria())) s.transporte += g.getMonto();
            }
        }
        for (Retiro r : retiros.findByCreadoEnGreaterThanEqualAndCreadoEnLessThanOrderByCreadoEnDescIdDesc(inicio, fin)) {
            Semana s = semanas.get(lunesDe(r.getCreadoEn().atZone(zona).toLocalDate()));
            if (s != null) s.retiros += r.getMonto();
        }
        // Pagos a los trabajadores: la plata que de verdad salió ese día
        for (var h : equipo.historial(desde, hasta)) {
            for (var p : h.pagos()) {
                Semana s = semanas.get(lunesDe(p.creadoEn().atZone(zona).toLocalDate()));
                if (s != null) s.pagosEquipo += p.monto();
            }
        }
        // Pedidos al proveedor: lo que se pagó por los que llegaron esa semana (pueden haberse pedido antes del rango)
        for (var p : pedidos.listarEntre(inicio.minus(30, ChronoUnit.DAYS), fin)) {
            if (p.recibidoEn() == null || p.pagado() == null) continue;
            if (p.recibidoEn().isBefore(inicio) || !p.recibidoEn().isBefore(fin)) continue;
            Semana s = semanas.get(lunesDe(p.recibidoEn().atZone(zona).toLocalDate()));
            if (s != null) s.pedidos += p.pagado();
        }
        for (Semana s : semanas.values()) {
            Instant i = s.desde.atStartOfDay(zona).toInstant();
            Instant f = s.hasta.plusDays(1).atStartOfDay(zona).toInstant();
            s.ingresosExtra = Optional.ofNullable(ingresos.gananciaEntre(i, f)).orElse(0L);
            s.equipoGano = Math.max(0, equipo.liquidar(s.desde, s.hasta).stream()
                    .mapToLong(EquipoService.Liquidacion::porPagar).sum());
        }

        StringBuilder sb = new StringBuilder("sep=;\nsemana (lunes);desde;hasta;dias_con_venta;granizados;ventas;"
                + "costo_producto_logo_pitillo;mermas;gastos_sin_equipo;de_ellos_transporte;equipo_gano;ingresos_extra;"
                + "ganancia_real;pagos_al_equipo;pedidos_pagados_al_proveedor;me_pague\n");
        Semana total = new Semana(desde);
        for (Semana s : semanas.values()) {
            fila(sb, s.lunes.toString(), s);
            total.granizados += s.granizados;
            total.ventas += s.ventas;
            total.costo += s.costo;
            total.mermas += s.mermas;
            total.gastos += s.gastos;
            total.transporte += s.transporte;
            total.gastoTrabajadores += s.gastoTrabajadores;
            total.equipoGano += s.equipo();
            total.ingresosExtra += s.ingresosExtra;
            total.pagosEquipo += s.pagosEquipo;
            total.pedidos += s.pedidos;
            total.retiros += s.retiros;
            total.dias.addAll(s.dias);
        }
        total.desde = desde;
        total.hasta = hasta;
        fila(sb, "TOTAL", total);
        return sb.toString();
    }

    private static LocalDate lunesDe(LocalDate dia) {
        return dia.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }

    private static void fila(StringBuilder sb, String etiqueta, Semana s) {
        sb.append(etiqueta).append(';').append(s.desde).append(';').append(s.hasta).append(';')
                .append(s.dias.size()).append(';').append(s.granizados).append(';').append(s.ventas).append(';')
                .append(s.costo).append(';').append(s.mermas).append(';').append(s.gastos).append(';')
                .append(s.transporte).append(';').append(s.equipo()).append(';').append(s.ingresosExtra).append(';')
                .append(s.gananciaReal()).append(';').append(s.pagosEquipo).append(';').append(s.pedidos).append(';')
                .append(s.retiros).append('\n');
    }
}
