package co.granizados.pos.seguridad;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.granizados.pos.PruebaIntegracion;
import co.granizados.pos.equipo.EquipoService;
import co.granizados.pos.equipo.Vendedor;
import co.granizados.pos.equipo.VendedorRepository;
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

/** El enlace personal del trabajador: entra a SU negocio con solo tocarlo, y no sirve para nada más. */
@AutoConfigureMockMvc
class InvitacionTest extends PruebaIntegracion {

    @Autowired
    MockMvc mvc;

    @Autowired
    EquipoService equipo;

    @Autowired
    Invitaciones invitaciones;

    @Autowired
    VendedorRepository vendedores;

    private <T> T como(long negocioId, Supplier<T> accion) {
        TenantContext.poner(negocioId);
        try {
            return accion.get();
        } finally {
            TenantContext.limpiar();
        }
    }

    private MockHttpServletRequestBuilder canjear(String codigo, String ip) {
        return post("/api/auth/invitacion").header("X-Forwarded-For", ip)
                .contentType(MediaType.APPLICATION_JSON).content("{\"codigo\":\"" + codigo + "\"}");
    }

    private String tokenDe(String respuesta) {
        return respuesta.replaceAll(".*\"token\":\"([^\"]+)\".*", "$1");
    }

    private String carga(String token) {
        return new String(Base64.getUrlDecoder().decode(token.split("\\.")[1]));
    }

    private String duenoEntra() throws Exception {
        return tokenDe(mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{\"pin\":\"4321\"}"))
                .andReturn().getResponse().getContentAsString());
    }

    private Vendedor trabajadorDe(long negocio, String nombre, String pin) {
        long id = como(negocio, () -> equipo.crear(new EquipoService.NuevoVendedor(nombre, pin, 0)).id());
        return como(negocio, () -> vendedores.findById(id).orElseThrow());
    }

    @Test
    void elDuenoLeMandaElEnlaceYElTrabajadorEntraSinEscribirNada() throws Exception {
        String dueno = duenoEntra();
        long id = como(1, () -> equipo.crear(new EquipoService.NuevoVendedor("Ana", "5555", 0)).id());

        String enlace = mvc.perform(post("/api/equipo/" + id + "/invitacion").header("Authorization", "Bearer " + dueno))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String codigo = enlace.replaceAll(".*\"codigo\":\"([^\"]+)\".*", "$1");

        String respuesta = mvc.perform(canjear(codigo, "10.0.0.1")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String token = tokenDe(respuesta);
        assertThat(carga(token)).contains("\"rol\":\"vendedor\"").contains("\"nombre\":\"Ana\"").contains("\"negocio_id\":1");
        mvc.perform(get("/api/estado").header("Authorization", "Bearer " + token)).andExpect(status().isOk());
        // Sigue siendo trabajador: no entra a lo del dueño
        mvc.perform(get("/api/config").header("Authorization", "Bearer " + token)).andExpect(status().isForbidden());
    }

    @Test
    void elEnlaceDeUnNegocioNuncaCaeEnElOtroAunqueElPinSeRepita() throws Exception {
        trabajadorDe(1, "Pedro", "5555");
        Vendedor ana = trabajadorDe(2, "Ana", "5555");

        String codigo = invitaciones.crear(2, ana).codigo();
        String token = tokenDe(mvc.perform(canjear(codigo, "10.0.0.2")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());

        assertThat(carga(token)).contains("\"nombre\":\"Ana\"").contains("\"negocio_id\":2");
    }

    @Test
    void unEnlaceCambiadoONoVigenteNoSirve() throws Exception {
        Vendedor ana = trabajadorDe(2, "Ana", "5555");
        String codigo = invitaciones.crear(2, ana).codigo();

        // Cambiarle el negocio al enlace a mano rompe la firma
        String cambiado = codigo.replaceFirst("^2\\.", "1.");
        mvc.perform(canjear(cambiado, "10.0.0.3")).andExpect(status().isUnauthorized());
        mvc.perform(canjear("cualquier-cosa", "10.0.0.3")).andExpect(status().isUnauthorized());

        // A los tres días ya no vale
        reloj.avanzar(Duration.ofDays(3));
        mvc.perform(canjear(codigo, "10.0.0.3")).andExpect(status().isUnauthorized());
    }

    @Test
    void siDesactivanAlTrabajadorOLeCambianElPinElEnlaceSeCae() throws Exception {
        Vendedor ana = trabajadorDe(2, "Ana", "5555");
        Vendedor luis = trabajadorDe(2, "Luis", "6666");
        String deAna = invitaciones.crear(2, ana).codigo();
        String deLuis = invitaciones.crear(2, luis).codigo();

        como(2, () -> equipo.cambiar(ana.getId(), new EquipoService.CambioVendedor(null, null, null, false)));
        como(2, () -> equipo.cambiar(luis.getId(), new EquipoService.CambioVendedor(null, "7777", null, null)));

        mvc.perform(canjear(deAna, "10.0.0.4")).andExpect(status().isUnauthorized());
        mvc.perform(canjear(deLuis, "10.0.0.4")).andExpect(status().isUnauthorized());
    }

    @Test
    void elEnlaceNoSirveComoSesionDeLaApi() throws Exception {
        Vendedor ana = trabajadorDe(2, "Ana", "5555");
        String codigo = invitaciones.crear(2, ana).codigo();
        mvc.perform(get("/api/estado").header("Authorization", "Bearer " + codigo)).andExpect(status().isUnauthorized());
    }

    @Test
    void unTrabajadorNoPuedePedirEnlaces() throws Exception {
        long id = como(1, () -> equipo.crear(new EquipoService.NuevoVendedor("Ana", "5555", 0)).id());
        String token = tokenDe(mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{\"pin\":\"5555\"}"))
                .andReturn().getResponse().getContentAsString());
        mvc.perform(post("/api/equipo/" + id + "/invitacion").header("Authorization", "Bearer " + token)).andExpect(status().isForbidden());
    }

    @Test
    void probarEnlacesALaFuerzaBloqueaElCelular() throws Exception {
        for (int i = 0; i < 5; i++) {
            mvc.perform(canjear("falso-" + i, "10.0.0.9")).andExpect(status().isUnauthorized());
        }
        mvc.perform(canjear("falso-6", "10.0.0.9")).andExpect(status().isTooManyRequests());
    }
}
