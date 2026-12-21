package co.granizados.pos.mesa;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import co.granizados.pos.PruebaIntegracion;
import co.granizados.pos.resumen.EstadoService;
import co.granizados.pos.venta.MetodoPago;
import co.granizados.pos.venta.VentaService;
import co.granizados.pos.venta.VentaService.NuevaVenta;
import java.time.Instant;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class MesasTest extends PruebaIntegracion {

    private static final LocalDate HOY = LocalDate.parse("2026-09-25");

    @Autowired
    VentaService ventas;

    @Autowired
    MesaService mesas;

    @Autowired
    EstadoService estado;

    /** Una línea de una cuenta: las de la misma mesa y la misma hora son la misma cuenta. */
    private void linea(String uid, String sabor, int cantidad, String mesa, Instant cuando) {
        ventas.registrar(new NuevaVenta(uid, idDe(sabor), MetodoPago.EFECTIVO, cantidad, cuando, null, null, null, null, null, null, mesa));
    }

    private Instant haceMinutos(int m) {
        return reloj.instant().minusSeconds(m * 60L);
    }

    @Test
    void cadaMesaSumaSusCuentasYSaleDeLaQueMasVendioALaQueMenos() {
        Instant primera = haceMinutos(60);
        linea("a1", "Smirnoff", 2, "Mesa 1", primera);
        linea("a2", "Margarita", 1, "Mesa 1", primera); // misma cuenta: misma mesa y misma hora
        linea("b1", "Smirnoff", 1, "Mesa 1", haceMinutos(20));
        linea("c1", "Smirnoff", 1, "Mesa 2", haceMinutos(30));

        var r = mesas.resumen(HOY, HOY);

        assertThat(r.mesas()).extracting(MesaService.Mesa::nombre).containsExactly("Mesa 1", "Mesa 2");
        var m1 = r.mesas().get(0);
        assertThat(m1.total()).isEqualTo(24_000);
        assertThat(m1.cuentas()).isEqualTo(2);
        assertThat(m1.unidades()).isEqualTo(4);
        assertThat(m1.ticket()).isEqualTo(12_000);
        assertThat(m1.porcentaje()).isEqualTo(80);
        assertThat(m1.platos().get(0).nombre()).contains("Smirnoff");
        assertThat(m1.platos().get(0).unidades()).isEqualTo(3);
        assertThat(r.total()).isEqualTo(30_000);
        assertThat(r.cuentas()).isEqualTo(3);
        assertThat(r.ticket()).isEqualTo(10_000);
        assertThat(r.mejor()).isEqualTo("Mesa 1");
        assertThat(r.menor()).isEqualTo("Mesa 2");
    }

    @Test
    void loQueMasSePideSaleDeTodasLasMesas() {
        linea("a1", "Smirnoff", 2, "Mesa 1", haceMinutos(50));
        linea("b1", "Smirnoff", 1, "Mesa 2", haceMinutos(40));
        linea("b2", "Margarita", 1, "Mesa 2", haceMinutos(40));

        var r = mesas.resumen(HOY, HOY);

        assertThat(r.masPedidos().get(0).nombre()).contains("Smirnoff");
        assertThat(r.masPedidos().get(0).unidades()).isEqualTo(3);
        assertThat(r.masPedidos().get(0).total()).isEqualTo(18_000);
    }

    @Test
    void loVendidoSinMesaVaAparteYNoMezclaLasMesas() {
        linea("a1", "Smirnoff", 1, "Mesa 1", haceMinutos(50));
        linea("b1", "Smirnoff", 2, null, haceMinutos(40));
        linea("c1", "Smirnoff", 1, "   ", haceMinutos(30));

        var r = mesas.resumen(HOY, HOY);

        assertThat(r.total()).isEqualTo(6_000);
        assertThat(r.mesas()).hasSize(1);
        assertThat(r.sinMesa()).isNotNull();
        assertThat(r.sinMesa().total()).isEqualTo(18_000);
        assertThat(r.sinMesa().unidades()).isEqualTo(3);
        // Con una sola mesa no hay «mejor» ni «peor» que comparar
        assertThat(r.mejor()).isNull();
        assertThat(r.menor()).isNull();
    }

    @Test
    void elNombreDeLaMesaSeLimpiaParaQueNoSeParta() {
        linea("a1", "Smirnoff", 1, "  Mesa    3 ", haceMinutos(50));
        linea("a2", "Smirnoff", 1, "Mesa 3", haceMinutos(40));

        assertThat(mesas.resumen(HOY, HOY).mesas()).extracting(MesaService.Mesa::nombre).containsExactly("Mesa 3");
    }

    @Test
    void sinVentasConMesaNoHayNadaQueMostrar() {
        var r = mesas.resumen(HOY, HOY);

        assertThat(r.mesas()).isEmpty();
        assertThat(r.sinMesa()).isNull();
        assertThat(r.total()).isZero();
        assertThat(r.ticket()).isZero();
    }

    @Test
    void laMesaSeVeEnLasVentasDeHoy() {
        linea("a1", "Smirnoff", 1, "Terraza 2", haceMinutos(10));

        assertThat(estado.estado().ultimas().get(0).mesa()).isEqualTo("Terraza 2");
    }

    @Test
    void elRangoAlReves() {
        assertThatThrownBy(() -> mesas.resumen(HOY, HOY.minusDays(1))).isInstanceOf(IllegalArgumentException.class);
    }
}
