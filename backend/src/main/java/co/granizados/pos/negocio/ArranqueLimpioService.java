package co.granizados.pos.negocio;

import co.granizados.pos.caja.Arqueo;
import co.granizados.pos.comun.AppProperties;
import co.granizados.pos.equipo.BaseVendedor;
import co.granizados.pos.equipo.CargaVendedor;
import co.granizados.pos.equipo.ConteoCarga;
import co.granizados.pos.equipo.EntregaVendedor;
import co.granizados.pos.equipo.MetaVendedor;
import co.granizados.pos.equipo.NotaVendedor;
import co.granizados.pos.equipo.PagoVendedor;
import co.granizados.pos.equipo.PrestamoVendedor;
import co.granizados.pos.fiado.Deuda;
import co.granizados.pos.gasto.Gasto;
import co.granizados.pos.inventario.EntradaInventario;
import co.granizados.pos.inventario.TipoMovimiento;
import co.granizados.pos.pedido.PedidoProveedor;
import co.granizados.pos.plata.AporteMeta;
import co.granizados.pos.plata.ConteoPlata;
import co.granizados.pos.plata.Ingreso;
import co.granizados.pos.plata.PagoProveedor;
import co.granizados.pos.plata.Retiro;
import co.granizados.pos.plata.Traslado;
import co.granizados.pos.producto.ProductoRepository;
import co.granizados.pos.venta.Comprobante;
import co.granizados.pos.venta.Venta;
import co.granizados.pos.venta.VentaBorrada;
import co.granizados.pos.venta.VentaRepository;
import jakarta.persistence.EntityManager;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * «Arrancar en limpio»: un negocio que estuvo ensayando borra las pruebas antes de empezar de verdad. Se van las ventas,
 * los gastos y todo lo que movió plata o inventario; se quedan los productos, los ajustes y el equipo.
 *
 * <p>Borra datos sin vuelta atrás, así que tiene tres candados: nunca en el negocio principal (el de quien lleva la
 * plataforma), solo durante los primeros {@value #DIAS} días desde la primera venta y solo escribiendo la palabra
 * {@value #CONFIRMACION}. Cada fila se lee antes de borrarla, y Hibernate solo deja leer las del negocio del token.
 */
@Service
public class ArranqueLimpioService {

    static final int DIAS = 14;
    static final String CONFIRMACION = "BORRAR";

    /** En este orden: primero lo que apunta a otra fila. Una tabla nueva de movimientos va aquí. */
    private static final List<Class<?>> MOVIMIENTOS = List.of(
            Comprobante.class, VentaBorrada.class, Deuda.class, Venta.class, EntradaInventario.class,
            PedidoProveedor.class, PagoProveedor.class, Gasto.class, Arqueo.class, Ingreso.class, Retiro.class,
            ConteoPlata.class, Traslado.class, AporteMeta.class, PrestamoVendedor.class, PagoVendedor.class,
            EntregaVendedor.class, BaseVendedor.class, CargaVendedor.class, MetaVendedor.class, ConteoCarga.class,
            NotaVendedor.class);

    /** `hasta` es el último día en que se puede (null si todavía no hay ventas). */
    public record Situacion(boolean disponible, int ventas, LocalDate hasta) {
    }

    private final EntityManager em;
    private final VentaRepository ventas;
    private final ProductoRepository productos;
    private final long negocioPrincipal;
    private final ZoneId zona;
    private final Clock clock;

    public ArranqueLimpioService(EntityManager em, VentaRepository ventas, ProductoRepository productos,
                                 AppProperties props, Clock clock) {
        this.em = em;
        this.ventas = ventas;
        this.productos = productos;
        this.negocioPrincipal = props.negocioId();
        this.zona = props.zoneId();
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Situacion situacion() {
        if (esPrincipal()) return new Situacion(false, 0, null);
        LocalDate primera = ventas.primeraDesde(Instant.EPOCH).map(i -> i.atZone(zona).toLocalDate()).orElse(null);
        LocalDate hasta = primera == null ? null : primera.plusDays(DIAS - 1L);
        boolean disponible = hasta == null || !LocalDate.now(clock.withZone(zona)).isAfter(hasta);
        return new Situacion(disponible, todas(Venta.class).size(), hasta);
    }

    @Transactional
    public Situacion arrancar(String confirmacion) {
        if (esPrincipal()) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Eso no está disponible en este negocio");
        if (!situacion().disponible()) {
            throw new IllegalArgumentException("Eso solo se puede en los primeros " + DIAS + " días: tu caja ya tiene historia");
        }
        if (confirmacion == null || !CONFIRMACION.equalsIgnoreCase(confirmacion.trim())) {
            throw new IllegalArgumentException("Escribe " + CONFIRMACION + " para confirmar");
        }

        // Lo que se vendió o se anotó como perdido en las pruebas vuelve al inventario
        Map<Long, Integer> devolver = new HashMap<>();
        for (Venta v : todas(Venta.class)) {
            if (!v.getProducto().isSinInventario()) devolver.merge(v.getProducto().getId(), v.getCantidad(), Integer::sum);
        }
        for (EntradaInventario e : todas(EntradaInventario.class)) {
            if (e.getTipo() == TipoMovimiento.MERMA) devolver.merge(e.getProducto().getId(), -e.getCantidad(), Integer::sum);
        }

        for (Class<?> tabla : MOVIMIENTOS) {
            todas(tabla).forEach(em::remove);
            em.flush();
        }
        devolver.forEach(productos::sumarStock);
        return situacion();
    }

    /** Las filas de ESTE negocio (el filtro por negocio lo pone Hibernate). */
    private <T> List<T> todas(Class<T> tabla) {
        return em.createQuery("select e from " + tabla.getSimpleName() + " e", tabla).getResultList();
    }

    private boolean esPrincipal() {
        Long negocio = TenantContext.actual();
        return negocio == null || negocio == negocioPrincipal;
    }
}
