package co.granizados.pos.venta;

import static org.assertj.core.api.Assertions.assertThat;

import co.granizados.pos.PruebaIntegracion;
import co.granizados.pos.reporte.ReporteService;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** El IVA o el consumo van incluidos en el precio: se sacan de lo cobrado y no cuentan como ganancia. */
class ImpuestosTest extends PruebaIntegracion {

    @Autowired
    VentaService ventas;

    @Autowired
    ReporteService reportes;

    private static final Instant JUEVES_10 = Instant.parse("2026-09-24T15:00:00Z");

    private void configurar(String tipo, int tarifa) {
        jdbc.update("update config set valor = ? where clave = 'IMPUESTO_TIPO'", tipo);
        jdbc.update("update config set valor = ? where clave = 'IMPUESTO_TARIFA'", String.valueOf(tarifa));
    }

    private long impuestoDe(String uid) {
        return jdbc.queryForObject("select impuesto_unitario from venta where client_uid = ?", Long.class, uid);
    }

    @Test
    void laCuentaSacaElImpuestoDelPrecioFinal() {
        assertThat(Impuestos.porUnidad(6000, 1, 19)).isEqualTo(958);   // 6.000 = 5.042 + 958
        assertThat(Impuestos.porUnidad(6000, 1, 8)).isEqualTo(444);    // 6.000 = 5.556 + 444
        assertThat(Impuestos.porUnidad(12000, 2, 19)).isEqualTo(958);  // por unidad, aunque sean varias
        assertThat(Impuestos.porUnidad(6000, 1, 0)).isZero();
        assertThat(Impuestos.porUnidad(0, 1, 19)).isZero();            // un regalo no tiene impuesto
    }

    @Test
    void sinImpuestoConfiguradoTodoQuedaComoAntes() {
        jdbc.update("update producto set costo = 2200, tarifa_impuesto = 19 where sabor = 'Smirnoff'");

        ventas.registrar(new VentaService.NuevaVenta("imp-0", idDe("Smirnoff"), MetodoPago.NEQUI, 1));

        // Aunque el producto tenga su tarifa, el negocio no cobra impuestos: se ignora
        assertThat(impuestoDe("imp-0")).isZero();
        assertThat(jdbc.queryForObject("select costo_unitario from venta where client_uid = 'imp-0'", Long.class)).isEqualTo(2200);
    }

    @Test
    void conImpuestoLaVentaGuardaLoQueEsImpuestoYNoLoCuentaComoGanancia() {
        configurar("CONSUMO", 8);
        jdbc.update("update producto set costo = 2200 where sabor = 'Smirnoff'");

        ventas.registrar(new VentaService.NuevaVenta("imp-1", idDe("Smirnoff"), MetodoPago.EFECTIVO, 2, JUEVES_10));

        assertThat(impuestoDe("imp-1")).isEqualTo(444);
        assertThat(jdbc.queryForObject("select costo_unitario from venta where client_uid = 'imp-1'", Long.class)).isEqualTo(2644);

        var t = reportes.reporte("2026-09-24", "2026-09-24").totales();
        assertThat(t.ventas()).isEqualTo(12000);
        assertThat(t.impuesto()).isEqualTo(888);
        // 12.000 − producto 4.400 − impuesto 888
        assertThat(t.ganancia()).isEqualTo(6712);
    }

    @Test
    void cadaProductoPuedeLlevarSuPropiaTarifa() {
        configurar("IVA", 19);
        jdbc.update("update producto set tarifa_impuesto = 0 where sabor = 'Smirnoff'");   // excluido
        jdbc.update("update producto set tarifa_impuesto = 5 where sabor = 'Sangría'");   // reducida

        ventas.registrar(new VentaService.NuevaVenta("imp-2", idDe("Smirnoff"), MetodoPago.NEQUI, 1));
        ventas.registrar(new VentaService.NuevaVenta("imp-3", idDe("Sangría"), MetodoPago.NEQUI, 1));

        assertThat(impuestoDe("imp-2")).isZero();
        assertThat(impuestoDe("imp-3")).isEqualTo(286); // 6.000 = 5.714 + 286
    }

    @Test
    void unRegaloNoDejaImpuesto() {
        configurar("IVA", 19);

        ventas.registrar(new VentaService.NuevaVenta("imp-4", idDe("Smirnoff"), MetodoPago.REGALO, 1));

        assertThat(impuestoDe("imp-4")).isZero();
    }

    @Test
    void elCsvTrae_ElImpuestoDeCadaVenta() {
        configurar("IVA", 19);
        ventas.registrar(new VentaService.NuevaVenta("imp-5", idDe("Smirnoff"), MetodoPago.NEQUI, 1, JUEVES_10));

        String[] lineas = reportes.csv("2026-09-24", "2026-09-24").split("\n");

        assertThat(lineas[2]).endsWith(";958");
    }
}
