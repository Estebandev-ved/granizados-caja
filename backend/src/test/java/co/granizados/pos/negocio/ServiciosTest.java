package co.granizados.pos.negocio;

import static org.assertj.core.api.Assertions.assertThat;

import co.granizados.pos.PruebaIntegracion;
import co.granizados.pos.equipo.EquipoService;
import co.granizados.pos.equipo.EquipoService.NuevoVendedor;
import co.granizados.pos.gasto.Gasto;
import co.granizados.pos.gasto.GastoService;
import co.granizados.pos.plata.PlataService;
import co.granizados.pos.reporte.CierreMesService;
import co.granizados.pos.reporte.ReporteService;
import co.granizados.pos.resumen.EstadoService;
import co.granizados.pos.venta.MetodoPago;
import co.granizados.pos.venta.VentaService;
import co.granizados.pos.venta.VentaService.NuevaVenta;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/**
 * Un negocio de servicios (uñas): los materiales ya van en el costo de cada servicio, así que comprarlos saca plata
 * pero no baja la ganancia, y el trabajador lee unos términos sin mercancía.
 */
class ServiciosTest extends PruebaIntegracion {

    @Autowired
    GastoService gastos;

    @Autowired
    EstadoService estado;

    @Autowired
    ReporteService reportes;

    @Autowired
    CierreMesService cierreMes;

    @Autowired
    PlataService plata;

    @Autowired
    EquipoService equipo;

    @Autowired
    VentaService ventas;

    @Test
    void comprarMaterialesSacaPlataPeroNoBajaLaGanancia() {
        plata.contar(new PlataService.NuevoConteo("c-1", 100000, 0, 0));
        reloj.avanzar(java.time.Duration.ofMinutes(1));
        long antes = estado.estado().hoy().ganancia();

        gastos.registrar(new GastoService.NuevoGasto("g-1", Gasto.COMPRA_MATERIAL, "esmaltes", 40000, reloj.instant()));

        assertThat(estado.estado().hoy().ganancia()).isEqualTo(antes);
        assertThat(plata.saldo().caja()).isEqualTo(60000);
        String hoy = LocalDate.now(reloj).format(DateTimeFormatter.ISO_LOCAL_DATE);
        var reporte = reportes.reporte(hoy, hoy);
        assertThat(reporte.totales().gastos()).isZero();
        // Sigue saliendo en la lista de lo que se gastó, para saber a dónde se fue la plata
        assertThat(reporte.gastosDetalle()).extracting(g -> g.monto()).containsExactly(40000L);
        assertThat(cierreMes.cierre(hoy.substring(0, 7)).gastos()).isZero();
    }

    @Test
    void losTerminosDeUnSalonNoHablanDeMercancia() {
        jdbc.update("update config set valor = '{\"rubro\":\"belleza\"}' where clave = 'PERFIL' and negocio_id = 1");
        var ana = equipo.crear(new NuevoVendedor("Ana", "1111", 40));

        String texto = equipo.terminos(ana.id()).secciones().toString().toLowerCase();

        assertThat(texto).contains("servicio").contains("40 %")
                .doesNotContain("granizado").doesNotContain("sabor").doesNotContain("licor").doesNotContain("me lo tomo")
                .doesNotContain("tu reto");
    }

    @Test
    void enUnSalonNoHayRetoQuePaguePlataExtra() {
        var ana = equipo.crear(new NuevoVendedor("Ana", "1111", 40));
        Long producto = jdbc.queryForObject("select min(id) from producto where negocio_id = 1", Long.class);
        jdbc.update("update producto set costo = 2000 where id = ?", producto);
        ventas.registrar(new NuevaVenta("v-1", producto, MetodoPago.EFECTIVO, 1, reloj.instant(), null, null, null, null));
        jdbc.update("update venta set vendedor_id = ? where client_uid = 'v-1'", ana.id());
        reloj.avanzar(java.time.Duration.ofDays(1));
        assertThat(equipo.retoDe(ana.id(), false).porExtra()).isPositive();

        jdbc.update("update config set valor = '{\"rubro\":\"belleza\"}' where clave = 'PERFIL' and negocio_id = 1");

        assertThat(equipo.retoDe(ana.id(), false).porExtra()).isZero();
        assertThat(equipo.retoDe(ana.id(), false).opciones()).isEmpty();
    }
}
