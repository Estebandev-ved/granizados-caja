package co.granizados.pos.negocio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.granizados.pos.PruebaIntegracion;
import co.granizados.pos.equipo.EquipoService;
import co.granizados.pos.equipo.EquipoService.NuevoVendedor;
import co.granizados.pos.producto.Producto;
import co.granizados.pos.producto.ProductoRepository;
import co.granizados.pos.producto.TipoProducto;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * El trabajador entra con su PIN y su token es de la caja: no dice si el negocio está al día. La caja se lo pregunta a
 * Antigravity (aquí, un servidor de mentira) y con el plan vencido el equipo, igual que el dueño, solo puede mirar.
 */
@AutoConfigureMockMvc
class PlanDelTrabajadorTest extends PruebaIntegracion {

    private static final String SECRETO = "secreto-de-prueba-de-antigravity-32bytes!!";

    /** Lo que contesta el Antigravity de mentira. Estado 0 = corta la conexión sin contestar. */
    private record Respuesta(int estado, String cuerpo, Duration demora) {
    }

    private record Consulta(String ruta, String autorizacion) {
    }

    private static volatile Respuesta respuesta;
    private static final List<Consulta> consultas = new CopyOnWriteArrayList<>();
    private static final HttpServer ANTIGRAVITY = arrancar();

    private static HttpServer arrancar() {
        try {
            HttpServer servidor = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            servidor.createContext("/", intercambio -> {
                consultas.add(new Consulta(intercambio.getRequestURI().getPath(),
                        intercambio.getRequestHeaders().getFirst("Authorization")));
                Respuesta r = respuesta;
                try {
                    Thread.sleep(r.demora());
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
                if (r.estado() == 0) {
                    intercambio.close();
                    return;
                }
                byte[] bytes = r.cuerpo().getBytes(StandardCharsets.UTF_8);
                intercambio.getResponseHeaders().set("Content-Type", "application/json");
                intercambio.sendResponseHeaders(r.estado(), bytes.length);
                intercambio.getResponseBody().write(bytes);
                intercambio.close();
            });
            servidor.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
            servidor.start();
            return servidor;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @DynamicPropertySource
    static void antigravity(DynamicPropertyRegistry props) {
        props.add("app.antigravity.jwt-secret", () -> SECRETO);
        props.add("app.antigravity.api-url", () -> "http://127.0.0.1:" + ANTIGRAVITY.getAddress().getPort() + "/api/");
    }

    @Autowired
    MockMvc mvc;

    @Autowired
    EquipoService equipo;

    @Autowired
    ProductoRepository productos;

    @Autowired
    NegocioService negocios;

    @Autowired
    PlanDelNegocio plan;

    private long camisa;
    private String trabajador;

    @BeforeEach
    void unTrabajadorDelNegocioDos() throws Exception {
        plan.olvidar();
        consultas.clear();
        alDia();
        negocios.olvidar();
        TenantContext.poner(2L);
        try {
            negocios.asegurar(2);
            camisa = productos.saveAndFlush(new Producto("Camisa", TipoProducto.NORMAL, 50_000, 10, 1)).getId();
            equipo.crear(new NuevoVendedor("Ana", "2222", 10));
        } finally {
            TenantContext.limpiar();
        }
        trabajador = entrar("{\"pin\":\"2222\",\"negocio\":2}");
    }

    private static void contesta(int estado, String cuerpo) {
        respuesta = new Respuesta(estado, cuerpo, Duration.ZERO);
    }

    private static void plan(String estado, Instant vigenteHasta) {
        String fecha = vigenteHasta == null ? "null" : "\"" + vigenteHasta + "\"";
        contesta(200, "{\"estado\":\"" + estado + "\",\"vigente_hasta\":" + fecha + "}");
    }

    private static void alDia() {
        plan("activo", Instant.now().plus(Duration.ofDays(20)));
    }

    private static void vencido() {
        plan("vencido", Instant.now().minus(Duration.ofDays(1)));
    }

    private String entrar(String cuerpo) throws Exception {
        String respuestaLogin = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(cuerpo))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return respuestaLogin.replaceAll(".*\"token\":\"([^\"]+)\".*", "$1");
    }

    private MockHttpServletRequestBuilder con(String token, MockHttpServletRequestBuilder req) {
        return req.header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON);
    }

    private String venta(String uid) {
        return "{\"clientUid\":\"" + uid + "\",\"productoId\":" + camisa + ",\"metodo\":\"EFECTIVO\",\"cantidad\":1}";
    }

    private ResultActions vender(String uid) throws Exception {
        return mvc.perform(con(trabajador, post("/api/ventas")).content(venta(uid)));
    }

    private void seVende(String uid) throws Exception {
        vender(uid).andExpect(status().isOk()).andExpect(jsonPath("$.estado").value("REGISTRADA"));
    }

    private void noSeVende(String uid) throws Exception {
        vender(uid).andExpect(status().isPaymentRequired()).andExpect(jsonPath("$.codigo").value("SUSCRIPCION_VENCIDA"));
    }

    @Test
    void conElPlanVencidoElTrabajadorSoloPuedeMirar() throws Exception {
        seVende("v-antes");
        plan.olvidar();
        vencido();

        noSeVende("v-1");
        mvc.perform(con(trabajador, post("/api/ventas/lote")).content("[" + venta("v-2") + "]"))
                .andExpect(status().isPaymentRequired());
        mvc.perform(con(trabajador, delete("/api/ventas/v-antes"))).andExpect(status().isPaymentRequired());
        mvc.perform(con(trabajador, post("/api/mi-turno/cierre")).content("{}")).andExpect(status().isPaymentRequired());
        mvc.perform(con(trabajador, get("/api/estado"))).andExpect(status().isOk());

        // Solo quedó la venta de antes, y sigue en pie
        assertThat(contar("venta")).isEqualTo(1);
        assertThat(contar("venta_borrada")).isZero();
    }

    @Test
    void siLaFechaYaPasoNoPuedeAunqueElEstadoDigaTrial() throws Exception {
        plan("trial", Instant.now().minus(Duration.ofHours(1)));

        noSeVende("v-1");
        assertThat(contar("venta")).isZero();
    }

    @Test
    void conElPlanAlDiaVendeNormal() throws Exception {
        seVende("v-1");
        assertThat(contar("venta")).isEqualTo(1);
    }

    @Test
    void unPlanSinFechaDeFinVendeNormal() throws Exception {
        plan("activo", null);

        seVende("v-1");
    }

    @Test
    void siAntigravityFallaSeVendeIgual() throws Exception {
        contesta(500, "{\"error\":\"Error al consultar el estado\"}");

        seVende("v-1");
        assertThat(consultas).hasSize(1);
    }

    @Test
    void siAntigravityCortaLaConexionSeVendeIgual() throws Exception {
        contesta(0, "");

        seVende("v-1");
    }

    @Test
    void siAntigravityNoContestaATiempoSeVendeIgual() throws Exception {
        respuesta = new Respuesta(200, "{\"estado\":\"vencido\",\"vigente_hasta\":null}", Duration.ofSeconds(6));
        long antes = System.nanoTime();

        seVende("v-1");
        assertThat(Duration.ofNanos(System.nanoTime() - antes)).isLessThan(Duration.ofSeconds(6));
    }

    @Test
    void unaRespuestaQueNoSeEntiendeNoFrenaLasVentas() throws Exception {
        contesta(200, "<!doctype html><title>no es la API</title>");
        seVende("v-1");

        plan.olvidar();
        contesta(200, "{}");
        seVende("v-2");
    }

    @Test
    void unNegocioQueAntigravityNoConoceVendeNormal() throws Exception {
        contesta(404, "{\"codigo\":\"NEGOCIO_NO_EXISTE\"}");

        seVende("v-1");
        reloj.avanzar(Duration.ofMinutes(2));
        seVende("v-2");
        assertThat(consultas).hasSize(1);
    }

    @Test
    void guardaLaRespuestaUnosMinutosYLuegoNotaQueElDuenoYaPago() throws Exception {
        vencido();
        noSeVende("v-1");

        alDia();
        reloj.avanzar(Duration.ofMinutes(4));
        noSeVende("v-2");
        assertThat(consultas).hasSize(1);

        reloj.avanzar(Duration.ofMinutes(2));
        seVende("v-2");
        seVende("v-3");
        assertThat(consultas).hasSize(2);
    }

    @Test
    void despuesDeUnaCaidaVuelveAPreguntarEnUnMinuto() throws Exception {
        contesta(500, "{}");
        seVende("v-1");
        seVende("v-2");
        assertThat(consultas).hasSize(1);

        vencido();
        reloj.avanzar(Duration.ofSeconds(61));
        noSeVende("v-3");
        assertThat(consultas).hasSize(2);
    }

    @Test
    void preguntaConUnTokenDeCincoMinutosFirmadoParaAntigravity() throws Exception {
        seVende("v-1");

        assertThat(consultas).hasSize(1);
        assertThat(consultas.getFirst().ruta()).isEqualTo("/api/caja/estado-negocio");
        assertThat(consultas.getFirst().autorizacion()).startsWith("Bearer ");
        // El decodificador verifica la firma con el secreto compartido y que no haya vencido
        Jwt jwt = NimbusJwtDecoder.withSecretKey(new SecretKeySpec(SECRETO.getBytes(StandardCharsets.UTF_8), "HmacSHA256"))
                .macAlgorithm(MacAlgorithm.HS256).build()
                .decode(consultas.getFirst().autorizacion().substring(7));
        assertThat(jwt.getClaimAsString("iss")).isEqualTo("caja");
        assertThat(jwt.getAudience()).containsExactly("antigravity");
        assertThat(((Number) jwt.getClaim("negocio_id")).longValue()).isEqualTo(2L);
        assertThat(Duration.between(jwt.getIssuedAt(), jwt.getExpiresAt())).isEqualTo(Duration.ofMinutes(5));
    }

    @Test
    void mirarYLasPeticionesDelDuenoConPinNoPreguntan() throws Exception {
        vencido();

        mvc.perform(con(trabajador, get("/api/estado"))).andExpect(status().isOk());
        String dueno = entrar("{\"pin\":\"4321\"}");
        mvc.perform(con(dueno, post("/api/gastos"))
                        .content("{\"clientUid\":\"g-1\",\"categoria\":\"HIELO\",\"concepto\":\"\",\"monto\":1000}"))
                .andExpect(status().isOk());

        assertThat(consultas).isEmpty();
    }

    @Test
    void laAlertaDeEmergenciaFuncionaAunConElPlanVencido() throws Exception {
        // El plan de la calle es del negocio principal
        jdbc.update("update config set valor = '1' where clave = 'CALLE_ACTIVO'");
        equipo.crear(new NuevoVendedor("Juan", "1111", 10));
        String enLaCalle = entrar("{\"pin\":\"1111\"}");
        vencido();

        mvc.perform(con(enLaCalle, post("/api/calle/salidas"))
                        .content("{\"clientUid\":\"s1\",\"lugar\":\"La Kurva\",\"inicio\":\"2026-09-25T16:00:00Z\"}"))
                .andExpect(status().isPaymentRequired());
        mvc.perform(con(enLaCalle, post("/api/calle/sos")).content("{\"clientUid\":\"a1\",\"tipo\":\"HURTO\"}"))
                .andExpect(status().isOk());
        assertThat(contar("alerta_sos")).isEqualTo(1);
    }
}
