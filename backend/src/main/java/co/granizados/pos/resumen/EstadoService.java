package co.granizados.pos.resumen;

import co.granizados.pos.ajustes.AjustesService;
import co.granizados.pos.comun.AppProperties;
import co.granizados.pos.equipo.EquipoService;
import co.granizados.pos.equipo.Vendedor;
import co.granizados.pos.equipo.Sesion;
import co.granizados.pos.gasto.GastoRepository;
import co.granizados.pos.inventario.EntradaInventarioRepository;
import co.granizados.pos.inventario.TipoMovimiento;
import co.granizados.pos.pedido.PedidoService;
import co.granizados.pos.plata.IngresoRepository;
import co.granizados.pos.producto.ProductoDto;
import co.granizados.pos.producto.ProductoRepository;
import co.granizados.pos.producto.TipoProducto;
import co.granizados.pos.venta.MetodoPago;
import co.granizados.pos.venta.Venta;
import co.granizados.pos.venta.VentaRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Arma lo que la app necesita al abrir: productos, cómo va el día y las últimas ventas. */
@Service
public class EstadoService {

    public record PorSabor(String sabor, int unidades) {
    }

    /**
     * Todo en pesos enteros. La ganancia es lo que queda después de pagar el producto,
     * los gastos del día y lo que se perdió en mermas, más los ingresos extra marcados como ganancia
     * (por ejemplo el cobro de una venta vieja).
     */
    public record ResumenDia(long total, long nequi, long efectivo, int unidades, List<PorSabor> porSabor,
                             long costo, long gastos, long mermas, long ganancia, long ingresos,
                             /** Solo lo que vendió el dueño en persona (sin el equipo): sirve para su carga del día. */
                             List<PorSabor> propias,
                             /** La parte de cerveza, que ya está dentro de los totales de arriba. */
                             Cerveza cerveza,
                             /** Lo que se ganó hoy el equipo (comisión + premios − consumos − faltantes) que no está ya
                              *  anotado como gasto «Trabajadores». Ya va restado en `ganancia`. */
                             long equipo) {
    }

    /** Lo vendido en cerveza. `ganancia = total − costo` (los gastos y mermas son de todo el negocio). */
    public record Cerveza(int unidades, long total, long costo, long ganancia) {
        public static Cerveza de(List<Venta> lista) {
            int unidades = 0;
            long total = 0, costo = 0;
            for (Venta v : lista) {
                if (v.getProducto().getTipo() != TipoProducto.CERVEZA) continue;
                unidades += v.getCantidad();
                total += v.getTotal();
                costo += v.getCostoUnitario() * v.getCantidad();
            }
            return new Cerveza(unidades, total, costo, total - costo);
        }
    }

    /** `cargo` solo en un CONSUMO: lo que se le descuenta al trabajador que se lo tomó (0 = era gratis). */
    public record VentaReciente(String clientUid, String hora, String sabor, long total, MetodoPago metodo, long cargo,
                                /** Tiene foto del comprobante de pago. */
                                boolean comprobante,
                                /** Quién la hizo: el nombre del trabajador, o null si fue el dueño. */
                                String vendedor, int cantidad,
                                /** Se vendió con promo (se cobró menos que precio × cantidad). */
                                boolean enPromo,
                                /** Otro medio de pago con que se cobró por la cuenta (null = Nequi). */
                                String medio,
                                /** Momento exacto (ms): las ventas de una misma compra («varios a la vez») lo comparten. */
                                long compra,
                                /** La mesa donde se vendió (null = sin mesa). */
                                String mesa) {
    }

    /** La meta del día y los días seguidos cumpliéndola. `valor = 0` significa que está apagada. */
    public record Meta(long valor, int racha) {
    }

    public record Estado(List<ProductoDto> productos, ResumenDia hoy, List<VentaReciente> ultimas, LocalDate dia,
                         PedidoService.PedidoEnCamino pedido, Meta meta,
                         /** Solo para un trabajador: su meta de unidades del día (null si está apagada). */
                         EquipoService.MetaEquipo metaEquipo,
                         /** Solo para un trabajador: lo que lleva ganado hoy (comisión y premios por escalón). */
                         EquipoService.PremiosDia premios,
                         /** La promoción del negocio tal como la guardó el dueño (JSON); vacía si no hay. Le llega a todos los celulares. */
                         String promo,
                         /** El perfil del negocio (JSON: nombre, rubro, funciones que usa); null si todavía no lo llenó. */
                         String perfil,
                         /** Solo para el dueño: las categorías de gasto que ha usado en los últimos meses (incluye las propias). */
                         List<String> categoriasGasto,
                         /** Solo para el dueño: lo gastado en el mes que va, por categoría. */
                         Map<String, Long> gastosMes,
                         /** Solo para el dueño: los topes de gasto al mes por categoría (JSON); null si no puso ninguno. */
                         String topesGasto,
                         /** El plan de la calle (precios, comisiones y si está prendido). Le llega a todos los celulares; null = este negocio no lo tiene. */
                         co.granizados.pos.calle.CalleConfig calle) {
    }

    /** Null en los negocios que no tienen plan de la calle: así la app no muestra nada de eso. */
    private co.granizados.pos.calle.CalleConfig calleDe() {
        return equipo.hayCalle() ? equipo.calle() : null;
    }

    private static final DateTimeFormatter HORA = DateTimeFormatter.ofPattern("h:mm a", Locale.US);

    /** Cuántas ventas del día se mandan al celular para poder borrar cualquiera, no solo la última. */
    static final int MAX_ULTIMAS = 40;

    /** Cuántos días hacia atrás mira la racha (incluyendo hoy). */
    static final int DIAS_RACHA = 90;

    private final ProductoRepository productos;
    private final VentaRepository ventas;
    private final PedidoService pedidos;
    private final GastoRepository gastos;
    private final EntradaInventarioRepository movimientos;
    private final IngresoRepository ingresosExtra;
    private final AjustesService ajustes;
    private final EquipoService equipo;
    private final co.granizados.pos.equipo.VendedorRepository vendedores;
    private final co.granizados.pos.venta.ComprobanteService comprobantes;
    private final Clock clock;
    private final ZoneId zona;

    public EstadoService(ProductoRepository productos, VentaRepository ventas, PedidoService pedidos,
                         GastoRepository gastos, EntradaInventarioRepository movimientos,
                         IngresoRepository ingresosExtra, AjustesService ajustes, EquipoService equipo, Clock clock,
                         AppProperties props, co.granizados.pos.venta.ComprobanteService comprobantes,
                         co.granizados.pos.equipo.VendedorRepository vendedores) {
        this.vendedores = vendedores;
        this.comprobantes = comprobantes;
        this.productos = productos;
        this.ventas = ventas;
        this.pedidos = pedidos;
        this.gastos = gastos;
        this.movimientos = movimientos;
        this.ingresosExtra = ingresosExtra;
        this.ajustes = ajustes;
        this.equipo = equipo;
        this.clock = clock;
        this.zona = props.zoneId();
    }

    /** Una categoría de gasto propia se sigue ofreciendo mientras se haya usado en este tiempo. */
    static final int DIAS_CATEGORIAS = 120;

    /** "Hoy" es el día calendario en Bogotá, no en UTC. */
    public LocalDate hoy() {
        return LocalDate.now(clock.withZone(zona));
    }

    @Transactional(readOnly = true)
    public Estado estado() {
        LocalDate dia = hoy();
        List<Venta> delDia = ventasDe(dia);
        Long vendedor = Sesion.vendedorId();
        if (vendedor != null) return estadoDeTrabajador(vendedor, dia, delDia);
        Map<Long, String> nombres = new HashMap<>();
        if (delDia.stream().anyMatch(v -> v.getVendedorId() != null)) {
            for (Vendedor x : vendedores.findAll()) nombres.put(x.getId(), x.getNombre());
        }
        List<VentaReciente> ultimas = delDia.stream().limit(MAX_ULTIMAS)
                .map(v -> new VentaReciente(v.getClientUid(), HORA.format(v.getCreadaEn().atZone(zona)),
                        v.getProducto().nombre(), v.getTotal(), v.getMetodo(), v.getCargoVendedor(), false,
                        v.getVendedorId() == null ? null : nombres.getOrDefault(v.getVendedorId(), "Trabajador"), v.getCantidad(),
                        v.isEnPromo(), v.getMedio(), v.getCreadaEn().toEpochMilli(), v.getMesa()))
                .toList();
        ultimas = conFoto(ultimas);
        List<ProductoDto> activos = productos.findByActivoTrueOrderByOrdenAscIdAsc().stream().map(ProductoDto::de).toList();
        ResumenDia resumen = resumenDe(dia, delDia);
        return new Estado(activos, resumen, ultimas, dia, pedidos.enCamino(), metaDe(dia), null, null, promoDe(), textoDe("PERFIL"),
                gastos.categoriasDesde(dia.minusDays(DIAS_CATEGORIAS).atStartOfDay(zona).toInstant()), gastosDelMes(dia),
                textoDe("TOPES_GASTO"), calleDe());
    }

    /**
     * Lo que ve un trabajador: solo sus ventas, sin costos ni ganancia, y como "stock" lo que le queda de su carga,
     * así la pantalla de Vender funciona igual y no puede vender lo que no sacó. Un cajero (equipo sin comisión) no
     * saca carga: ve el inventario de la casa, sin costos, y no tiene metas ni premios.
     */
    private Estado estadoDeTrabajador(Long vendedor, LocalDate dia, List<Venta> delDia) {
        List<Venta> mias = delDia.stream().filter(v -> vendedor.equals(v.getVendedorId())).toList();
        boolean deCaja = equipo.deCaja();
        Map<Long, Integer> queda = deCaja ? Map.of() : equipo.queda(vendedor, dia, delDia);
        List<ProductoDto> suyos = productos.findByActivoTrueOrderByOrdenAscIdAsc().stream()
                .map(p -> new ProductoDto(p.getId(), p.getSabor(), p.getTipo(), p.nombre(), p.getPrecio(), 0,
                        deCaja ? p.getStock() : queda.getOrDefault(p.getId(), 0),
                        deCaja ? p.getStockMinimo() : EquipoService.POCOS, true, p.getOrden(), p.getCategoria(),
                        p.getTarifaImpuesto(), p.isSinInventario(), p.getFoto()))
                .toList();
        List<VentaReciente> ultimas = mias.stream().limit(MAX_ULTIMAS)
                .map(v -> new VentaReciente(v.getClientUid(), HORA.format(v.getCreadaEn().atZone(zona)),
                        v.getProducto().nombre(), v.getTotal(), v.getMetodo(), v.getCargoVendedor(), false, null, v.getCantidad(),
                        v.isEnPromo(), v.getMedio(), v.getCreadaEn().toEpochMilli(), v.getMesa()))
                .toList();
        ultimas = conFoto(ultimas);
        ResumenDia r = resumir(mias, 0, 0, 0);
        // Lo que se tomó él no cuenta como vendido, pero sí salió de su carga: por eso sigue en `porSabor`
        int consumidos = mias.stream().filter(Venta::esDelTrabajador).mapToInt(Venta::getCantidad).sum();
        ResumenDia visible = new ResumenDia(r.total(), r.nequi(), r.efectivo(), r.unidades() - consumidos, r.porSabor(), 0, 0, 0,
                r.total(), 0, r.porSabor(), r.cerveza(), 0);
        return new Estado(suyos, visible, ultimas, dia, null, new Meta(0, 0), deCaja ? null : equipo.metaDe(vendedor, dia),
                deCaja ? null : equipo.premiosDe(vendedor, mias), promoDe(), textoDe("PERFIL"), null, null, null, calleDe());
    }

    /** Marca las ventas que tienen foto del comprobante. */
    private List<VentaReciente> conFoto(List<VentaReciente> lista) {
        var conFoto = comprobantes.conFoto(lista.stream().map(VentaReciente::clientUid).toList());
        if (conFoto.isEmpty()) return lista;
        return lista.stream().map(u -> conFoto.contains(u.clientUid())
                ? new VentaReciente(u.clientUid(), u.hora(), u.sabor(), u.total(), u.metodo(), u.cargo(), true, u.vendedor(), u.cantidad(), u.enPromo(), u.medio(), u.compra(), u.mesa()) : u).toList();
    }

    /** Lo gastado desde el primero del mes hasta hoy, por categoría (para los topes de gasto). */
    private Map<String, Long> gastosDelMes(LocalDate dia) {
        Map<String, Long> mes = new LinkedHashMap<>();
        for (Object[] fila : gastos.porCategoriaEntre(dia.withDayOfMonth(1).atStartOfDay(zona).toInstant(),
                dia.plusDays(1).atStartOfDay(zona).toInstant())) {
            mes.put((String) fila[0], ((Number) fila[1]).longValue());
        }
        return mes;
    }

    private String promoDe() {
        return textoDe("PROMO");
    }

    private String textoDe(String clave) {
        String valor = ajustes.mapa().get(clave);
        return valor == null || valor.isBlank() ? null : valor;
    }

    /** La meta puesta en Ajustes, más la racha. Con 0 la meta está apagada y no hay racha. */
    private Meta metaDe(LocalDate dia) {
        long valor;
        try {
            valor = Long.parseLong(ajustes.mapa().getOrDefault(AjustesService.META_DIARIA, "0").trim());
        } catch (NumberFormatException e) {
            valor = 0;
        }
        if (valor <= 0) return new Meta(0, 0);
        return new Meta(valor, racha(valor, dia));
    }

    /**
     * Días seguidos que cumplieron la meta: los de hasta ayer, más hoy si ya la alcanzó.
     * Un día sin ventas rompe la racha.
     */
    private int racha(long valor, LocalDate dia) {
        LocalDate desde = dia.minusDays(DIAS_RACHA - 1);
        Map<LocalDate, Long> porDia = ventas
                .entre(desde.atStartOfDay(zona).toInstant(), dia.plusDays(1).atStartOfDay(zona).toInstant())
                .stream()
                .collect(Collectors.groupingBy(v -> v.getCreadaEn().atZone(zona).toLocalDate(),
                        Collectors.summingLong(Venta::getTotal)));

        int racha = porDia.getOrDefault(dia, 0L) >= valor ? 1 : 0;
        LocalDate d = dia.minusDays(1);
        while (!d.isBefore(desde)) {
            if (porDia.getOrDefault(d, 0L) < valor) break;
            racha++;
            d = d.minusDays(1);
        }
        return racha;
    }

    @Transactional(readOnly = true)
    public ResumenDia resumenDe(LocalDate dia) {
        return resumenDe(dia, ventasDe(dia));
    }

    private ResumenDia resumenDe(LocalDate dia, List<Venta> delDia) {
        Instant desde = dia.atStartOfDay(zona).toInstant();
        Instant hasta = dia.plusDays(1).atStartOfDay(zona).toInstant();
        long gastosDia = Optional.ofNullable(gastos.montoEntre(desde, hasta)).orElse(0L);
        // Las mermas se guardan con el delta (negativo): lo que se perdió vale −delta × costo
        long mermasDia = movimientos.entre(TipoMovimiento.MERMA, desde, hasta).stream()
                .mapToLong(e -> (long) -e.getCantidad() * e.getProducto().getCosto())
                .sum();
        long ingresosDia = Optional.ofNullable(ingresosExtra.gananciaEntre(desde, hasta)).orElse(0L);
        ResumenDia r = resumir(delDia, gastosDia, mermasDia, ingresosDia);
        long equipoDia = equipoDe(dia, desde, hasta, delDia);
        if (equipoDia == 0) return r;
        return new ResumenDia(r.total(), r.nequi(), r.efectivo(), r.unidades(), r.porSabor(), r.costo(), r.gastos(), r.mermas(),
                r.ganancia() - equipoDia, r.ingresos(), r.propias(), r.cerveza(), equipoDia);
    }

    /**
     * Lo que le toca al equipo por este día: lo que se ganaron (comisión + premios − consumos − faltantes), sin contar
     * lo que ya se anotó como gasto «Trabajadores» ese día (así no se resta dos veces). Igual que el cierre del mes.
     */
    private long equipoDe(LocalDate dia, Instant desde, Instant hasta, List<Venta> delDia) {
        if (delDia.stream().noneMatch(v -> v.getVendedorId() != null)) return 0;
        long ganado = Math.max(0, equipo.liquidar(dia, dia).stream().mapToLong(EquipoService.Liquidacion::porPagar).sum());
        long anotado = 0;
        for (Object[] fila : gastos.porCategoriaEntre(desde, hasta)) {
            if ("TRABAJADORES".equals(fila[0])) anotado += ((Number) fila[1]).longValue();
        }
        return Math.max(0, ganado - anotado);
    }

    /** Lo vendido en el mes que va. Las unidades se cuentan como en el cierre del mes: sin regalos, consumos ni faltantes. */
    public record Mes(long total, int unidades) {
    }

    @Transactional(readOnly = true)
    public Mes mesQueVa() {
        LocalDate dia = hoy();
        long total = 0;
        int unidades = 0;
        for (Venta v : ventas.entre(dia.withDayOfMonth(1).atStartOfDay(zona).toInstant(),
                dia.plusDays(1).atStartOfDay(zona).toInstant())) {
            total += v.getTotal();
            if (!v.esDelTrabajador() && v.getMetodo() != MetodoPago.REGALO) unidades += v.getCantidad();
        }
        return new Mes(total, unidades);
    }

    private List<Venta> ventasDe(LocalDate dia) {
        return ventas.entre(dia.atStartOfDay(zona).toInstant(), dia.plusDays(1).atStartOfDay(zona).toInstant());
    }

    private static ResumenDia resumir(List<Venta> lista, long gastos, long mermas, long ingresos) {
        Map<String, Integer> propiasPorSabor = new LinkedHashMap<>();
        for (Venta v : lista) {
            if (v.getVendedorId() == null) propiasPorSabor.merge(v.getProducto().nombre(), v.getCantidad(), Integer::sum);
        }
        List<PorSabor> propias = propiasPorSabor.entrySet().stream()
                .map(e -> new PorSabor(e.getKey(), e.getValue()))
                .sorted(Comparator.comparingInt(PorSabor::unidades).reversed())
                .toList();
        long total = 0, nequi = 0, efectivo = 0, costo = 0;
        int unidades = 0;
        Map<String, Integer> porSabor = new LinkedHashMap<>();
        for (Venta v : lista) {
            total += v.getTotal();
            unidades += v.getCantidad();
            costo += v.getCostoUnitario() * v.getCantidad();
            efectivo += v.efectivo(); // el fiado no es plata hasta que se cobra
            nequi += v.nequi();
            porSabor.merge(v.getProducto().nombre(), v.getCantidad(), Integer::sum);
        }
        List<PorSabor> ranking = porSabor.entrySet().stream()
                .map(e -> new PorSabor(e.getKey(), e.getValue()))
                .sorted(Comparator.comparingInt(PorSabor::unidades).reversed())
                .toList();
        return new ResumenDia(total, nequi, efectivo, unidades, ranking, costo, gastos, mermas,
                total - costo - gastos - mermas + ingresos, ingresos, propias, Cerveza.de(lista), 0);
    }
}
