package co.granizados.pos.seguridad;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.granizados.pos.PruebaIntegracion;
import co.granizados.pos.equipo.EquipoService;
import co.granizados.pos.negocio.TenantContext;
import java.time.Duration;
import java.util.Base64;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** Seguridad de la caja: intentos de PIN por celular, trabajadores de otros negocios y «cerrar sesión en todos los celulares». */
@AutoConfigureMockMvc
class SeguridadTest extends PruebaIntegracion {

    @Autowired
    MockMvc mvc;

    @Autowired
    EquipoService equipo;

    private MockHttpServletRequestBuilder login(String cuerpo, String ip) {
        return post("/api/auth/login").header("X-Forwarded-For", ip).contentType(MediaType.APPLICATION_JSON).content(cuerpo);
    }

    private String entrar(String cuerpo) throws Exception {
        String respuesta = mvc.perform(login(cuerpo, "10.0.0.1")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return respuesta.replaceAll(".*\"token\":\"([^\"]+)\".*", "$1");
    }

    private MockHttpServletRequestBuilder con(MockHttpServletRequestBuilder req, String token) {
        return req.header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON);
    }

    private <T> T como(long negocioId, Supplier<T> accion) {
        TenantContext.poner(negocioId);
        try {
            return accion.get();
        } finally {
            TenantContext.limpiar();
        }
    }

    private String negocioDelToken(String token) {
        String carga = new String(Base64.getUrlDecoder().decode(token.split("\\.")[1]));
        return carga.replaceAll(".*\"negocio_id\":(\\d+).*", "$1");
    }

    // ------------------------------------------------------------------ intentos

    @Test
    void cincoPinesMalosDesdeUnCelularLoBloqueanPeroOtroCelularSigueEntrando() throws Exception {
        for (int i = 0; i < 5; i++) {
            mvc.perform(login("{\"pin\":\"0000\"}", "10.0.0.9")).andExpect(status().isUnauthorized());
        }
        // El sexto intento ya no se prueba, ni con el PIN bueno
        mvc.perform(login("{\"pin\":\"4321\"}", "10.0.0.9")).andExpect(status().isTooManyRequests());
        // Otro celular no se ve afectado: un tercero no puede dejar al dueño sin entrar
        mvc.perform(login("{\"pin\":\"4321\"}", "10.0.0.10")).andExpect(status().isOk());
    }

    @Test
    void despuesDelBloqueoVuelveAEntrar() throws Exception {
        for (int i = 0; i < 5; i++) {
            mvc.perform(login("{\"pin\":\"0000\"}", "10.0.0.9")).andExpect(status().isUnauthorized());
        }
        mvc.perform(login("{\"pin\":\"4321\"}", "10.0.0.9")).andExpect(status().isTooManyRequests());
        reloj.avanzar(Duration.ofMinutes(6));
        mvc.perform(login("{\"pin\":\"4321\"}", "10.0.0.9")).andExpect(status().isOk());
    }

    @Test
    void unNegocioNoSePuedeAdivinarDesdeMuchosCelulares() throws Exception {
        como(2, () -> equipo.crear(new EquipoService.NuevoVendedor("Juan", "1111", 0)));
        for (int i = 0; i < 30; i++) {
            mvc.perform(login("{\"pin\":\"9999\",\"negocio\":2}", "10.1.0." + i)).andExpect(status().isUnauthorized());
        }
        // Cada celular intentó una vez, pero entre todos ya van 30 fallos a ese negocio
        mvc.perform(login("{\"pin\":\"1111\",\"negocio\":2}", "10.1.1.1")).andExpect(status().isTooManyRequests());
        // El negocio principal sigue entrando
        mvc.perform(login("{\"pin\":\"4321\"}", "10.1.1.1")).andExpect(status().isOk());
    }

    // ------------------------------------------------------------------ trabajador de otro negocio

    @Test
    void trabajadorDeOtroNegocioEntraConElCodigoYSoloVeLoDeEse() throws Exception {
        como(2, () -> equipo.crear(new EquipoService.NuevoVendedor("Juan", "1111", 0)));

        String token = entrar("{\"pin\":\"1111\",\"negocio\":2}");
        assertThat(negocioDelToken(token)).isEqualTo("2");
        mvc.perform(con(get("/api/estado"), token)).andExpect(status().isOk());
        // Sigue siendo trabajador: no entra a lo del dueño
        mvc.perform(con(get("/api/config"), token)).andExpect(status().isForbidden());
    }

    @Test
    void elPinDeUnTrabajadorNoSirveEnOtroNegocioNiSinCodigo() throws Exception {
        como(2, () -> equipo.crear(new EquipoService.NuevoVendedor("Juan", "1111", 0)));

        mvc.perform(login("{\"pin\":\"1111\"}", "10.0.0.2")).andExpect(status().isUnauthorized());
        mvc.perform(login("{\"pin\":\"1111\",\"negocio\":3}", "10.0.0.2")).andExpect(status().isUnauthorized());
    }

    @Test
    void conElCodigoDeOtroNegocioNoSeEntraComoDueno() throws Exception {
        // El PIN del dueño solo vale para el negocio principal
        mvc.perform(login("{\"pin\":\"4321\",\"negocio\":2}", "10.0.0.2")).andExpect(status().isUnauthorized());
    }

    // ------------------------------------------------------------------ cerrar sesiones

    @Test
    void cerrarSesionesTumbaLosTokensViejosYElNuevoSirve() throws Exception {
        String viejo = entrar("{\"pin\":\"4321\"}");
        mvc.perform(con(get("/api/estado"), viejo)).andExpect(status().isOk());

        mvc.perform(con(post("/api/seguridad/cerrar-sesiones").content("{\"equipo\":false}"), viejo))
                .andExpect(status().isOk());

        mvc.perform(con(get("/api/estado"), viejo)).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("Tu sesión se cerró. Entra de nuevo."));

        reloj.avanzar(Duration.ofSeconds(5));
        String nuevo = entrar("{\"pin\":\"4321\"}");
        mvc.perform(con(get("/api/estado"), nuevo)).andExpect(status().isOk());
    }

    @Test
    void cerrarSesionesSinElEquipoNoLeTumbaLaSesionAlTrabajador() throws Exception {
        como(1, () -> equipo.crear(new EquipoService.NuevoVendedor("Ana", "2222", 0)));
        String dueno = entrar("{\"pin\":\"4321\"}");
        String trabajador = entrar("{\"pin\":\"2222\"}");

        mvc.perform(con(post("/api/seguridad/cerrar-sesiones").content("{\"equipo\":false}"), dueno)).andExpect(status().isOk());

        mvc.perform(con(get("/api/estado"), dueno)).andExpect(status().isUnauthorized());
        mvc.perform(con(get("/api/estado"), trabajador)).andExpect(status().isOk());
    }

    @Test
    void cerrarSesionesConElEquipoTumbaTodo() throws Exception {
        como(1, () -> equipo.crear(new EquipoService.NuevoVendedor("Ana", "2222", 0)));
        String dueno = entrar("{\"pin\":\"4321\"}");
        String trabajador = entrar("{\"pin\":\"2222\"}");

        mvc.perform(con(post("/api/seguridad/cerrar-sesiones").content("{\"equipo\":true}"), dueno)).andExpect(status().isOk());

        mvc.perform(con(get("/api/estado"), dueno)).andExpect(status().isUnauthorized());
        mvc.perform(con(get("/api/estado"), trabajador)).andExpect(status().isUnauthorized());
    }

    @Test
    void cerrarSesionesDeUnNegocioNoTocaAOtro() throws Exception {
        como(2, () -> equipo.crear(new EquipoService.NuevoVendedor("Juan", "1111", 0)));
        String dueno = entrar("{\"pin\":\"4321\"}");
        String deOtro = entrar("{\"pin\":\"1111\",\"negocio\":2}");

        mvc.perform(con(post("/api/seguridad/cerrar-sesiones").content("{\"equipo\":true}"), dueno)).andExpect(status().isOk());

        mvc.perform(con(get("/api/estado"), deOtro)).andExpect(status().isOk());
    }

    @Test
    void lasLlavesInternasNoSalenEnLosAjustes() throws Exception {
        String dueno = entrar("{\"pin\":\"4321\"}");
        mvc.perform(con(post("/api/seguridad/cerrar-sesiones").content("{\"equipo\":true}"), dueno)).andExpect(status().isOk());
        reloj.avanzar(Duration.ofSeconds(5));
        String nuevo = entrar("{\"pin\":\"4321\"}");

        String ajustes = mvc.perform(con(get("/api/config"), nuevo)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(ajustes).doesNotContain("SESIONES_DESDE");
    }

    @Test
    void elTrabajadorNoPuedeCerrarSesionesNiVerElCodigo() throws Exception {
        como(1, () -> equipo.crear(new EquipoService.NuevoVendedor("Ana", "2222", 0)));
        String trabajador = entrar("{\"pin\":\"2222\"}");

        mvc.perform(con(post("/api/seguridad/cerrar-sesiones").content("{\"equipo\":true}"), trabajador)).andExpect(status().isForbidden());
        mvc.perform(con(get("/api/seguridad/codigo"), trabajador)).andExpect(status().isForbidden());
    }

    @Test
    void elDuenoVeElCodigoDeSuNegocio() throws Exception {
        String dueno = entrar("{\"pin\":\"4321\"}");
        mvc.perform(con(get("/api/seguridad/codigo"), dueno)).andExpect(status().isOk())
                .andExpect(jsonPath("$.codigo").value(1));
    }
}
