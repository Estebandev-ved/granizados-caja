package co.granizados.pos.resumen;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.granizados.pos.PruebaIntegracion;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

/** Sin PANEL_KEY (como está producción hasta que se ponga) el resumen del panel no existe. */
@AutoConfigureMockMvc
class PanelApagadoTest extends PruebaIntegracion {

    @Autowired
    MockMvc mvc;

    @Test
    void sinLlaveConfiguradaQuedaApagado() throws Exception {
        mvc.perform(get("/api/panel/resumen")).andExpect(status().isNotFound());
        mvc.perform(get("/api/panel/resumen").header("X-Panel-Key", "")).andExpect(status().isNotFound());
    }
}
