package co.granizados.pos.reporte;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import co.granizados.pos.PruebaIntegracion;
import co.granizados.pos.equipo.EquipoService;
import co.granizados.pos.gasto.GastoService;
import co.granizados.pos.plata.LugarPlata;
import co.granizados.pos.plata.PlataService;
import co.granizados.pos.venta.MetodoPago;
import co.granizados.pos.venta.VentaService;
import co.granizados.pos.venta.VentaService.NuevaVenta;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** Las cuentas por semana en un CSV: lo que se vendió, lo que costó, el equipo, los gastos y lo que se pagó el dueño. */
class CuentasTest extends PruebaIntegracion {

    @Autowired
    CuentasService cuentas;

    @Autowired
    ReporteService reportes;

    @Autowired
    VentaService ventas;

    @Autowired
    GastoService gastos;

    @Autowired
    PlataService plata;

    @Autowired
    EquipoService equipo;

    private String[] fila(String csv, String empieza) {
        return java.util.Arrays.stream(csv.split("\n")).filter(l -> l.startsWith(empieza)).findFirst().orElseThrow().split(";");
    }

    @Test
    void sumaVentasCostosGastosYRetirosDeLaSemana() {
        // el reloj de las pruebas es el viernes 25 de septiembre de 2026; esa semana arranca el lunes 21
        jdbc.update("update producto set costo = 2415, stock = 100 where sabor = 'Smirnoff'");
        ventas.registrar(new NuevaVenta("c-1", idDe("Smirnoff"), MetodoPago.EFECTIVO, 10));
        gastos.registrar(new GastoService.NuevoGasto("cg-1", "TRANSPORTE", "traer pedido", 15_000, null));
        gastos.registrar(new GastoService.NuevoGasto("cg-2", "HIELO", "bolsas", 5_000, null));
        plata.retirar(new PlataService.NuevoRetiro("cr-1", 20_000, LugarPlata.CASA, "gusto"));

        String csv = cuentas.csv("2026-09-21", "2026-09-27");

        assertThat(csv).startsWith("sep=;\nsemana (lunes);desde;hasta;dias_con_venta;granizados;ventas;");
        String[] s = fila(csv, "2026-09-21");
        assertThat(s[3]).isEqualTo("1");        // días con venta
        assertThat(s[4]).isEqualTo("10");       // granizados
        assertThat(s[5]).isEqualTo("60000");    // ventas
        assertThat(s[6]).isEqualTo("24150");    // costo
        assertThat(s[8]).isEqualTo("20000");    // gastos sin equipo
        assertThat(s[9]).isEqualTo("15000");    // de ellos, transporte
        assertThat(s[12]).isEqualTo("15850");   // ganancia real = 60.000 − 24.150 − 20.000
        assertThat(s[15]).isEqualTo("20000");   // me pagué
        assertThat(fila(csv, "TOTAL")[5]).isEqualTo("60000");
    }

    @Test
    void sacaUnaFilaPorSemanaAunqueNoHayaVentas() {
        String csv = cuentas.csv("2026-09-07", "2026-09-27");

        // 7, 14 y 21 de septiembre + el total
        assertThat(csv.split("\n")).hasSize(2 + 3 + 1);
        assertThat(fila(csv, "2026-09-07")[5]).isEqualTo("0");
    }

    @Test
    void elCsvDeVentasDiceQuienVendioYSuComision() {
        jdbc.update("update producto set stock = 100 where sabor = 'Smirnoff'");
        var juan = equipo.crear(new EquipoService.NuevoVendedor("Juan", "1111", 10));
        jdbc.update("update venta set vendedor_id = null"); // sin ventas previas
        ventas.registrar(new NuevaVenta("q-1", idDe("Smirnoff"), MetodoPago.NEQUI, 2));
        jdbc.update("update venta set vendedor_id = ?, comision_unitaria = 1800 where client_uid = 'q-1'", juan.id());

        String csv = reportes.csv("2026-09-25", "2026-09-25");

        assertThat(csv).contains(";Nequi;Juan;3600;No;No");
    }

    @Test
    void rechazaUnRangoAlReves() {
        assertThatThrownBy(() -> cuentas.csv("2026-09-27", "2026-09-21")).isInstanceOf(IllegalArgumentException.class);
    }
}
