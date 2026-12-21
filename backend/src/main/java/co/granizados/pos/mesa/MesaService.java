package co.granizados.pos.mesa;

import co.granizados.pos.comun.AppProperties;
import co.granizados.pos.venta.Venta;
import co.granizados.pos.venta.VentaRepository;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Cuánto deja cada mesa y qué se pide más. Se calcula en Java sobre las ventas del periodo (la hora de Bogotá no se
 * calcula igual en H2 y en PostgreSQL). Una cuenta son las ventas de la misma mesa con la misma hora: así las manda el
 * celular cuando se cobra una mesa entera.
 */
@Service
public class MesaService {

    /** Cuántos platos salen por mesa y en el general. */
    static final int TOP_MESA = 5;
    static final int TOP_GENERAL = 8;

    /** Un producto pedido: cuántas unidades y cuánta plata dejó. */
    public record Plato(String nombre, int unidades, long total) {
    }

    /** `ganancia` = lo cobrado menos el costo de lo vendido (no resta equipo ni gastos). `porcentaje` = parte de lo vendido en mesas. */
    public record Mesa(String nombre, long total, long ganancia, int cuentas, int unidades, long ticket, int porcentaje,
                       List<Plato> platos) {
    }

    /**
     * `mesas` va de la que más vendió a la que menos. `sinMesa` = lo vendido sin mesa (mostrador, para llevar), aparte
     * para que no mezcle los números de las mesas. `mejor` y `menor` solo salen si hay al menos dos mesas con ventas.
     */
    public record Resumen(String desde, String hasta, long total, long ganancia, int cuentas, int unidades, long ticket,
                          String mejor, String menor, List<Mesa> mesas, List<Plato> masPedidos, Mesa sinMesa) {
    }

    private final VentaRepository ventas;
    private final ZoneId zona;

    public MesaService(VentaRepository ventas, AppProperties props) {
        this.ventas = ventas;
        this.zona = props.zoneId();
    }

    /** Entre dos días de Bogotá, ambos incluidos. */
    @Transactional(readOnly = true)
    public Resumen resumen(LocalDate desde, LocalDate hasta) {
        if (hasta.isBefore(desde)) throw new IllegalArgumentException("El rango está al revés");
        List<Venta> delPeriodo = ventas.entre(desde.atStartOfDay(zona).toInstant(), hasta.plusDays(1).atStartOfDay(zona).toInstant())
                .stream()
                // Lo que el trabajador se toma o le faltó no es una venta
                .filter(v -> !v.esDelTrabajador())
                .toList();

        Map<String, Acumulado> porMesa = new LinkedHashMap<>();
        Acumulado sin = new Acumulado("");
        Acumulado general = new Acumulado("");
        for (Venta v : delPeriodo) {
            String mesa = v.getMesa();
            if (mesa == null || mesa.isBlank()) {
                sin.sumar(v);
            } else {
                porMesa.computeIfAbsent(mesa, Acumulado::new).sumar(v);
                general.sumar(v);
            }
        }

        long totalMesas = general.total;
        List<Mesa> mesas = porMesa.values().stream()
                .map(a -> a.aMesa(totalMesas, TOP_MESA))
                .sorted(Comparator.comparingLong(Mesa::total).reversed().thenComparing(Mesa::nombre))
                .toList();
        boolean varias = mesas.size() >= 2 && mesas.get(0).total() != mesas.get(mesas.size() - 1).total();
        return new Resumen(desde.toString(), hasta.toString(), general.total, general.ganancia, general.cuentas(), general.unidades,
                general.cuentas() == 0 ? 0 : general.total / general.cuentas(),
                varias ? mesas.get(0).nombre() : null, varias ? mesas.get(mesas.size() - 1).nombre() : null,
                mesas, general.platos(TOP_GENERAL), sin.unidades == 0 ? null : sin.aMesa(0, TOP_MESA));
    }

    /** Lo que se va sumando de una mesa. */
    private static final class Acumulado {
        final String nombre;
        long total;
        long ganancia;
        int unidades;
        final Set<String> cuentas = new HashSet<>();
        final Map<String, long[]> platos = new LinkedHashMap<>(); // nombre → [unidades, total]

        Acumulado(String nombre) {
            this.nombre = nombre;
        }

        void sumar(Venta v) {
            total += v.getTotal();
            ganancia += v.getTotal() - v.getCostoUnitario() * v.getCantidad();
            unidades += v.getCantidad();
            cuentas.add(v.getMesa() + "|" + v.getCreadaEn().toEpochMilli());
            long[] p = platos.computeIfAbsent(v.getProducto().nombre(), k -> new long[2]);
            p[0] += v.getCantidad();
            p[1] += v.getTotal();
        }

        int cuentas() {
            return cuentas.size();
        }

        List<Plato> platos(int max) {
            List<Plato> lista = new ArrayList<>();
            platos.forEach((n, p) -> lista.add(new Plato(n, (int) p[0], p[1])));
            lista.sort(Comparator.comparingInt(Plato::unidades).reversed().thenComparing(Comparator.comparingLong(Plato::total).reversed())
                    .thenComparing(Plato::nombre));
            return lista.size() > max ? List.copyOf(lista.subList(0, max)) : lista;
        }

        Mesa aMesa(long totalMesas, int maxPlatos) {
            int cuentas = cuentas();
            return new Mesa(nombre, total, ganancia, cuentas, unidades, cuentas == 0 ? 0 : total / cuentas,
                    totalMesas <= 0 ? 0 : (int) Math.round(total * 100.0 / totalMesas), platos(maxPlatos));
        }
    }
}
