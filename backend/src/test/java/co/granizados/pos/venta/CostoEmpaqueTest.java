package co.granizados.pos.venta;

import static org.assertj.core.api.Assertions.assertThat;

import co.granizados.pos.PruebaIntegracion;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** El logo y el pitillo (COSTO_EMPAQUE) entran al costo de cada granizado, sin tocar lo que se le paga al proveedor. */
class CostoEmpaqueTest extends PruebaIntegracion {

    @Autowired
    VentaService ventas;

    private void ponerEmpaque(long valor) {
        jdbc.update("update config set valor = ? where clave = 'COSTO_EMPAQUE'", String.valueOf(valor));
    }

    private long costoDeLaVenta(String uid) {
        return jdbc.queryForObject("select costo_unitario from venta where client_uid = ?", Long.class, uid);
    }

    @Test
    void laVentaGuardaElCostoDelProductoMasElLogoYElPitillo() {
        jdbc.update("update producto set costo = 2200 where sabor = 'Smirnoff'");
        ponerEmpaque(215);

        ventas.registrar(new VentaService.NuevaVenta("emp-1", idDe("Smirnoff"), MetodoPago.NEQUI, 2));

        assertThat(costoDeLaVenta("emp-1")).isEqualTo(2415);
        // lo que se le paga al proveedor no cambia: el pedido sigue usando el costo del producto
        assertThat(jdbc.queryForObject("select costo from producto where sabor = 'Smirnoff'", Long.class)).isEqualTo(2200);
    }

    @Test
    void sinEmpaqueElCostoQuedaComoAntes() {
        jdbc.update("update producto set costo = 2200 where sabor = 'Smirnoff'");
        ponerEmpaque(0);

        ventas.registrar(new VentaService.NuevaVenta("emp-2", idDe("Smirnoff"), MetodoPago.EFECTIVO, 1));

        assertThat(costoDeLaVenta("emp-2")).isEqualTo(2200);
    }

    @Test
    void cambiarElEmpaqueNoReescribeLasVentasViejas() {
        jdbc.update("update producto set costo = 2200 where sabor = 'Smirnoff'");
        ponerEmpaque(215);
        ventas.registrar(new VentaService.NuevaVenta("emp-3", idDe("Smirnoff"), MetodoPago.NEQUI, 1));

        ponerEmpaque(300);
        ventas.registrar(new VentaService.NuevaVenta("emp-4", idDe("Smirnoff"), MetodoPago.NEQUI, 1));

        assertThat(costoDeLaVenta("emp-3")).isEqualTo(2415);
        assertThat(costoDeLaVenta("emp-4")).isEqualTo(2500);
    }
}
