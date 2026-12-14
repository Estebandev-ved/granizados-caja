package co.granizados.pos.negocio;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.granizados.pos.PruebaIntegracion;
import co.granizados.pos.equipo.EquipoService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** El logo del emprendimiento: lo pone el dueño, lo ve el equipo. */
@AutoConfigureMockMvc
class LogoTest extends PruebaIntegracion {

    @Autowired
    EquipoService equipo;

    @Autowired
    MockMvc mvc;

    private String entrar(String pin) throws Exception {
        String cuerpo = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{\"pin\":\"" + pin + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return cuerpo.replaceAll(".*\"token\":\"([^\"]+)\".*", "$1");
    }

    private MockHttpServletRequestBuilder con(String token, MockHttpServletRequestBuilder req) {
        return req.header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON);
    }

    @Test
    void elDuenoLoPoneYElTrabajadorSoloLoVe() throws Exception {
        equipo.crear(new EquipoService.NuevoVendedor("Ana", "1111", 0));
        String dueno = entrar("4321");
        String ana = entrar("1111");

        mvc.perform(con(dueno, get("/api/logo"))).andExpect(status().isOk()).andExpect(jsonPath("$.imagen").isEmpty());
        mvc.perform(con(dueno, put("/api/logo")).content("{\"imagen\":\"data:image/png;base64,AQID\"}")).andExpect(status().isNoContent());
        mvc.perform(con(ana, get("/api/logo"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.imagen").value("data:image/png;base64,AQID"));
        mvc.perform(con(ana, put("/api/logo")).content("{\"imagen\":\"data:image/png;base64,BAU=\"}")).andExpect(status().isForbidden());
        mvc.perform(con(ana, delete("/api/logo"))).andExpect(status().isForbidden());

        mvc.perform(con(dueno, delete("/api/logo"))).andExpect(status().isNoContent());
        mvc.perform(con(dueno, get("/api/logo"))).andExpect(jsonPath("$.imagen").isEmpty());
    }

    @Test
    void soloRecibeFotosPequenas() throws Exception {
        String dueno = entrar("4321");
        mvc.perform(con(dueno, put("/api/logo")).content("{\"imagen\":\"data:image/svg+xml;base64,AQID\"}")).andExpect(status().isBadRequest());
        mvc.perform(con(dueno, put("/api/logo")).content("{\"imagen\":\"hola\"}")).andExpect(status().isBadRequest());
        String pesado = java.util.Base64.getEncoder().encodeToString(new byte[200_001]);
        mvc.perform(con(dueno, put("/api/logo")).content("{\"imagen\":\"data:image/png;base64," + pesado + "\"}")).andExpect(status().isBadRequest());
    }
}
