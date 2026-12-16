package co.granizados.pos.negocio;

import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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

/** Las ideas que el dueño le manda a Antigravity: se guardan, le llegan al aviso y el trabajador no entra. */
@AutoConfigureMockMvc
class SugerenciaTest extends PruebaIntegracion {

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
    void laIdeaQuedaGuardadaYLlegaAlAviso() throws Exception {
        jdbc.update("delete from config where clave = 'PERFIL'");
        jdbc.update("insert into config (clave, valor, nota) values ('PERFIL', '{\"nombre\":\"Café del Parque\",\"rubro\":\"cafe\"}', null)");
        String dueno = entrar("4321");

        mvc.perform(con(dueno, post("/api/sugerencias")).content("{\"texto\":\"  Quiero   imprimir\\nrecibos  \"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.texto").value("Quiero imprimir recibos"));
        mvc.perform(con(dueno, get("/api/sugerencias"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].texto").value("Quiero imprimir recibos"));
        verify(notificador, timeout(3000)).enviar(contains("Café del Parque"), eq("Quiero imprimir recibos"));
    }

    @Test
    void noRecibeVacioNiDemasiado() throws Exception {
        String dueno = entrar("4321");
        mvc.perform(con(dueno, post("/api/sugerencias")).content("{\"texto\":\"  \"}")).andExpect(status().isBadRequest());
        mvc.perform(con(dueno, post("/api/sugerencias")).content("{\"texto\":\"ok\"}")).andExpect(status().isBadRequest());
        mvc.perform(con(dueno, post("/api/sugerencias")).content("{\"texto\":\"" + "a".repeat(501) + "\"}")).andExpect(status().isBadRequest());
    }

    @Test
    void hayUnTopeDeIdeasPorDia() throws Exception {
        String dueno = entrar("4321");
        for (int i = 0; i < 10; i++) {
            mvc.perform(con(dueno, post("/api/sugerencias")).content("{\"texto\":\"Idea numero " + i + "\"}")).andExpect(status().isCreated());
        }
        mvc.perform(con(dueno, post("/api/sugerencias")).content("{\"texto\":\"Una más\"}")).andExpect(status().isBadRequest());
        reloj.poner("2026-09-26T09:00-05:00");
        mvc.perform(con(dueno, post("/api/sugerencias")).content("{\"texto\":\"Una más\"}")).andExpect(status().isCreated());
    }

    @Test
    void elTrabajadorNoEntra() throws Exception {
        equipo.crear(new EquipoService.NuevoVendedor("Ana", "1111", 0));
        String ana = entrar("1111");
        mvc.perform(con(ana, get("/api/sugerencias"))).andExpect(status().isForbidden());
        mvc.perform(con(ana, post("/api/sugerencias")).content("{\"texto\":\"Quiero algo nuevo\"}")).andExpect(status().isForbidden());
    }
}
