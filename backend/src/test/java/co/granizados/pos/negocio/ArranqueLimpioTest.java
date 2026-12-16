package co.granizados.pos.negocio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import co.granizados.pos.PruebaIntegracion;
import co.granizados.pos.equipo.EquipoService;
import co.granizados.pos.gasto.GastoService;
import co.granizados.pos.producto.Producto;
import co.granizados.pos.producto.ProductoRepository;
import co.granizados.pos.producto.TipoProducto;
import co.granizados.pos.venta.MetodoPago;
import co.granizados.pos.venta.VentaService;
import co.granizados.pos.venta.VentaService.NuevaVenta;
import java.util.function.Supplier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.server.ResponseStatusException;

/** «Arrancar en limpio» borra sin vuelta atrás: aquí se comprueba que solo toque lo que debe. */
class ArranqueLimpioTest extends PruebaIntegracion {

    @Autowired
    ArranqueLimpioService arranque;

    @Autowired
    VentaService ventas;

    @Autowired
    GastoService gastos;

    @Autowired
    EquipoService equipo;

    @Autowired
    ProductoRepository productos;

    @Autowired
    NegocioService negocios;

    @BeforeEach
    void negocioDos() {
        negocios.olvidar();
        como(2, () -> {
            negocios.asegurar(2);
            productos.saveAndFlush(new Producto("Gaseosa", TipoProducto.NORMAL, 3_500, 2, 1));
            return null;
        });
        jdbc.update("update producto set stock = 10 where negocio_id = 2");
    }

    private <T> T como(long negocioId, Supplier<T> accion) {
        TenantContext.poner(negocioId);
        try {
            return accion.get();
        } finally {
            TenantContext.limpiar();
        }
    }

    private long gaseosa() {
        return jdbc.queryForObject("select id from producto where negocio_id = 2 and sabor = 'Gaseosa'", Long.class);
    }

    private int cuantas(String tabla, long negocio) {
        return jdbc.queryForObject("select count(*) from " + tabla + " where negocio_id = ?", Integer.class, negocio);
    }

    /** El negocio 1 vende y gasta, y el 2 ensaya con de todo un poco. */
    private void ensayar() {
        ventas.registrar(new NuevaVenta("uno-1", idDe("Smirnoff"), MetodoPago.EFECTIVO, 2));
        gastos.registrar(new GastoService.NuevoGasto("uno-g", "HIELO", "bolsas", 10_000, null));
        como(2, () -> {
            ventas.registrar(new NuevaVenta("dos-1", gaseosa(), MetodoPago.EFECTIVO, 3));
            gastos.registrar(new GastoService.NuevoGasto("dos-g", "INSUMOS", "vasos", 5_000, null));
            equipo.crear(new EquipoService.NuevoVendedor("Ana", "2222", 0));
            return null;
        });
    }

    @Test
    void borraLasPruebasDeEseNegocioYDevuelveLoVendidoAlInventario() {
        ensayar();

        como(2, () -> arranque.arrancar("borrar"));

        assertThat(cuantas("venta", 2)).isZero();
        assertThat(cuantas("gasto", 2)).isZero();
        assertThat(jdbc.queryForObject("select stock from producto where id = ?", Integer.class, gaseosa())).isEqualTo(10);
        // Se quedan los productos, los ajustes y el equipo
        assertThat(cuantas("producto", 2)).isEqualTo(1);
        assertThat(cuantas("vendedor", 2)).isEqualTo(1);
        assertThat(cuantas("config", 2)).isPositive();
        // Y lo del otro negocio no se toca
        assertThat(cuantas("venta", 1)).isEqualTo(1);
        assertThat(cuantas("gasto", 1)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select stock from producto where id = ?", Integer.class, idDe("Smirnoff"))).isEqualTo(8);
    }

    @Test
    void enElNegocioPrincipalNoExiste() {
        ensayar();

        assertThat(arranque.situacion().disponible()).isFalse();
        assertThatThrownBy(() -> arranque.arrancar("BORRAR")).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> como(1, () -> arranque.arrancar("BORRAR"))).isInstanceOf(ResponseStatusException.class);
        assertThat(cuantas("venta", 1)).isEqualTo(1);
    }

    @Test
    void sinLaPalabraNoBorraNada() {
        ensayar();

        assertThatThrownBy(() -> como(2, () -> arranque.arrancar("si"))).isInstanceOf(IllegalArgumentException.class);
        assertThat(cuantas("venta", 2)).isEqualTo(1);
    }

    @Test
    void despuesDeDosSemanasYaNoSePuede() {
        ensayar();

        reloj.poner("2026-10-08T15:00-05:00"); // día 14 desde el 25 de septiembre
        assertThat(como(2, () -> arranque.situacion()).disponible()).isTrue();

        reloj.poner("2026-10-09T08:00-05:00");
        assertThat(como(2, () -> arranque.situacion()).disponible()).isFalse();
        assertThatThrownBy(() -> como(2, () -> arranque.arrancar("BORRAR"))).isInstanceOf(IllegalArgumentException.class);
        assertThat(cuantas("venta", 2)).isEqualTo(1);
    }
}
