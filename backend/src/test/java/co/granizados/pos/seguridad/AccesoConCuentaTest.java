package co.granizados.pos.seguridad;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.granizados.pos.PruebaIntegracion;
import co.granizados.pos.comun.AppProperties;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

/** Entrar con la cuenta de Antigravity y, con PIN_DUENO=false, sin el PIN del dueño. */
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "app.antigravity.jwt-secret=secreto-de-prueba-de-antigravity-32bytes!!",
        "app.antigravity.api-url=https://api.ejemplo.test/api/",
        "app.antigravity.pin-dueno=false"
})
class AccesoConCuentaTest extends PruebaIntegracion {

    @Autowired
    MockMvc mvc;

    @Autowired
    AppProperties props;

    @Test
    void laPantallaDeEntradaSabeComoEntrarSinHaberIniciadoSesion() throws Exception {
        mvc.perform(get("/api/acceso"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.antigravity").value("https://api.ejemplo.test/api"))
                .andExpect(jsonPath("$.pinDueno").value(false));
    }

    @Test
    void conElPinDelDuenoApagadoEsePinYaNoEntra() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"pin\":\"" + props.pin() + "\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void sinOtraFormaDeEntrarElPinNoSePuedeApagar() {
        assertTrue(new AppProperties.Antigravity("", "https://api.ejemplo.test/api", false).pinDelDuenoActivo());
        assertTrue(new AppProperties.Antigravity("x".repeat(32), "", false).pinDelDuenoActivo());
        assertTrue(new AppProperties.Antigravity("x".repeat(32), "https://a.test/api", null).pinDelDuenoActivo());
        assertEquals(false, new AppProperties.Antigravity("x".repeat(32), "https://a.test/api", false).pinDelDuenoActivo());
    }
}
