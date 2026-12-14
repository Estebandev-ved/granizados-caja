package co.granizados.pos.equipo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.granizados.pos.PruebaIntegracion;
import co.granizados.pos.equipo.EquipoService.NuevoVendedor;
import co.granizados.pos.pedido.PedidoService;
import co.granizados.pos.producto.ProductoService;
import co.granizados.pos.producto.TipoProducto;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * Un negocio con cajeros (equipo sin comisión, como una cafetería): venden del inventario de la casa, no ganan por
 * venta ni tienen premios, y entregan todo lo que recibieron en efectivo. Y los productos que se preparan al momento
 * no se cuentan en inventario.
 */
@AutoConfigureMockMvc
class CajeroTest extends PruebaIntegracion {

    @Autowired
    EquipoService equipo;

    @Autowired
    ProductoService productos;

    @Autowired
    PedidoService pedidos;

    @Autowired
    MockMvc mvc;

    private void deCaja() {
        jdbc.update("update config set valor = '{\"rubro\":\"cafe\",\"comision\":false}' where clave = 'PERFIL' and negocio_id = 1");
    }

    private String entrar(String pin) throws Exception {
        String cuerpo = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{\"pin\":\"" + pin + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return cuerpo.replaceAll(".*\"token\":\"([^\"]+)\".*", "$1");
    }

    private MockHttpServletRequestBuilder con(String token, MockHttpServletRequestBuilder req) {
        return req.header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON);
    }

    private String venta(String uid, long productoId, String metodo, int cantidad) {
        return "{\"clientUid\":\"" + uid + "\",\"productoId\":" + productoId + ",\"metodo\":\"" + metodo
                + "\",\"cantidad\":" + cantidad + "}";
    }

    private void vender(String token, String uid, long productoId, String metodo, int cantidad) throws Exception {
        mvc.perform(con(token, post("/api/ventas")).content(venta(uid, productoId, metodo, cantidad)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.estado").value("REGISTRADA"));
    }

    @Test
    void elCajeroVendeDelInventarioSinComisionNiPremios() throws Exception {
        deCaja();
        // Aunque tenga porcentaje y haya meta y premios puestos, a un cajero no le corresponde nada de eso
        var ana = equipo.crear(new NuevoVendedor("Ana", "1111", 10));
        jdbc.update("update config set valor = '2' where clave = 'META_EQUIPO'");
        jdbc.update("update config set valor = '5000' where clave = 'PREMIO_EQUIPO'");
        jdbc.update("update config set valor = '1:3000' where clave = 'PREMIOS_ESCALONES'");
        String token = entrar("1111");

        vender(token, "v-1", idDe("Smirnoff"), "EFECTIVO", 3);

        assertThat(stockDe("Smirnoff")).isEqualTo(7);
        mvc.perform(con(token, get("/api/estado"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.hoy.total").value(18000))
                .andExpect(jsonPath("$.premios").doesNotExist())
                .andExpect(jsonPath("$.metaEquipo").doesNotExist())
                .andExpect(jsonPath("$.productos[?(@.sabor == 'Smirnoff')].stock").value(7))
                .andExpect(jsonPath("$.productos[?(@.sabor == 'Smirnoff')].costo").value(0));

        var cuentas = equipo.liquidar(equipo.hoy(), equipo.hoy()).getFirst();
        assertThat(cuentas.comision()).isZero();
        assertThat(cuentas.bonos()).isZero();
        assertThat(cuentas.saldo()).isEqualTo(18000);

        var cierre = equipo.cerrarTurno(ana.id());
        assertThat(cierre.entregar()).isEqualTo(18000);
        assertThat(cierre.comision()).isZero();
        assertThat(cierre.bonos()).isZero();
        assertThat(cierre.devuelve()).isEmpty();
    }

    @Test
    void elCajeroNoAnotaConsumosQueSeDescuentenDeUnPago() throws Exception {
        deCaja();
        equipo.crear(new NuevoVendedor("Ana", "1111", 0));
        String token = entrar("1111");

        mvc.perform(con(token, post("/api/ventas")).content(venta("c-1", idDe("Smirnoff"), "CONSUMO", 1)))
                .andExpect(status().isBadRequest());
        assertThat(stockDe("Smirnoff")).isEqualTo(10);
    }

    @Test
    void conComisionTodoSigueIgualQueSiempre() throws Exception {
        equipo.crear(new NuevoVendedor("Juan", "1111", 10));
        String token = entrar("1111");

        vender(token, "v-1", idDe("Smirnoff"), "EFECTIVO", 1);

        // Sin carga no le queda nada que mostrar, y gana su porcentaje
        mvc.perform(con(token, get("/api/estado"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.productos[?(@.sabor == 'Smirnoff')].stock").value(0))
                .andExpect(jsonPath("$.premios.comision").value(600));
    }

    @Test
    void loQueSePreparaAlMomentoNoSeCuentaNiSeLePideAlProveedor() throws Exception {
        var capuchino = productos.crear(new ProductoService.DatosProducto("Capuchino", TipoProducto.NORMAL, 6000, 2000L, 3,
                null, null, null, null, true));
        assertThat(capuchino.sinInventario()).isTrue();
        deCaja();
        equipo.crear(new NuevoVendedor("Ana", "1111", 0));
        String token = entrar("1111");

        vender(token, "v-1", capuchino.id(), "NEQUI", 4);

        assertThat(stockDe("Capuchino")).isZero();
        assertThat(pedidos.sugerido(null, 7).items()).extracting(i -> i.productoId()).doesNotContain(capuchino.id());

        mvc.perform(con(token, delete("/api/ventas/v-1"))).andExpect(status().isNoContent());
        assertThat(stockDe("Capuchino")).isZero();

        // Un celular sin actualizar no manda el campo: no se pierde
        var editado = productos.editar(capuchino.id(), new ProductoService.DatosProducto("Capuchino", TipoProducto.NORMAL,
                6500, null, 3, null, null, null, null, null));
        assertThat(editado.sinInventario()).isTrue();
    }
}
