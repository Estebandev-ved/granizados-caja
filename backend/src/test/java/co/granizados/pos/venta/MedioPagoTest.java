package co.granizados.pos.venta;

import static org.assertj.core.api.Assertions.assertThat;

import co.granizados.pos.PruebaIntegracion;
import co.granizados.pos.resumen.EstadoService;
import co.granizados.pos.venta.VentaService.NuevaVenta;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class MedioPagoTest extends PruebaIntegracion {

    @Autowired
    VentaService ventas;

    @Autowired
    EstadoService estado;

    private NuevaVenta por(String uid, MetodoPago metodo, String medio) {
        return new NuevaVenta(uid, idDe("Smirnoff"), metodo, 1, null, null, null, null, null, null, medio);
    }

    @Test
    void otroMedioEntraALaCuentaComoNequiYSeVeConSuNombre() {
        ventas.registrar(por("m1", MetodoPago.NEQUI, "  Daviplata "));

        var hoy = estado.estado().hoy();
        assertThat(hoy.nequi()).isEqualTo(6000);
        assertThat(hoy.efectivo()).isZero();
        var venta = estado.estado().ultimas().get(0);
        assertThat(venta.metodo()).isEqualTo(MetodoPago.NEQUI);
        assertThat(venta.medio()).isEqualTo("Daviplata");
    }

    @Test
    void sinMedioEsNequiDeSiempre() {
        ventas.registrar(por("m1", MetodoPago.NEQUI, null));
        ventas.registrar(por("m2", MetodoPago.NEQUI, "   "));

        assertThat(estado.estado().ultimas()).allSatisfy(u -> assertThat(u.medio()).isNull());
    }

    @Test
    void elMedioSoloVaConNequi() {
        ventas.registrar(por("m1", MetodoPago.EFECTIVO, "Daviplata"));

        var venta = estado.estado().ultimas().get(0);
        assertThat(venta.medio()).isNull();
        assertThat(estado.estado().hoy().efectivo()).isEqualTo(6000);
    }
}
