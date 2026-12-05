package co.granizados.pos.resumen;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.granizados.pos.PruebaIntegracion;
import co.granizados.pos.venta.MetodoPago;
import co.granizados.pos.venta.VentaService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@AutoConfigureMockMvc
@TestPropertySource(properties = "app.panel-key=" + PanelTest.LLAVE)
class PanelTest extends PruebaIntegracion {

    static final String LLAVE = "llave-de-prueba-del-panel-0123456789";

    @Autowired
    MockMvc mvc;

    @Autowired
    VentaService ventas;

    @Test
    void conLaLlaveDaSoloElResumenDelDia() throws Exception {
        jdbc.update("update config set valor = '60000' where clave = 'META_DIARIA'");
        ventas.registrar(new VentaService.NuevaVenta("panel-1", idDe("Smirnoff"), MetodoPago.NEQUI, 2));

        mvc.perform(get("/api/panel/resumen").header("X-Panel-Key", LLAVE))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dia").value("2026-09-25"))
                .andExpect(jsonPath("$.total").value(12000))
                .andExpect(jsonPath("$.unidades").value(2))
                .andExpect(jsonPath("$.meta").value(60000))
                .andExpect(jsonPath("$.length()").value(5)); // nada de costos, ganancia ni clientes
    }

    @Test
    void sinLlaveOConOtraNoDejaVerNada() throws Exception {
        mvc.perform(get("/api/panel/resumen")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/panel/resumen").header("X-Panel-Key", LLAVE + "x")).andExpect(status().isUnauthorized());
    }

    @Test
    void laLlaveDelPanelNoAbreElRestoDeLaApi() throws Exception {
        mvc.perform(get("/api/estado").header("X-Panel-Key", LLAVE)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/panel/otra").header("X-Panel-Key", LLAVE)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/panel/resumen").header("X-Panel-Key", LLAVE)).andExpect(status().isUnauthorized());
    }
}
