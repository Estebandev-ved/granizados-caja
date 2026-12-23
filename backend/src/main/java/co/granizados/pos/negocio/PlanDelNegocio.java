package co.granizados.pos.negocio;

import co.granizados.pos.comun.AppProperties;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

/**
 * ¿Se le acabó el plan al negocio? El dueño lo trae escrito en su token de Antigravity; el token de un trabajador es de
 * la caja y no lo lleva, así que se le pregunta a Antigravity ({@code GET /caja/estado-negocio}) con un token de
 * 5 minutos firmado con CAJA_JWT_SECRET. La respuesta se guarda unos minutos para no preguntar en cada venta.
 * Ante la duda (sin configurar, sin respuesta o un negocio que Antigravity no conoce) se deja vender.
 */
@Service
public class PlanDelNegocio {

    private static final Logger log = LoggerFactory.getLogger(PlanDelNegocio.class);

    /** Cuánto se guarda una respuesta: es también lo que tarda en notarse que el dueño ya pagó. */
    static final Duration VIGENCIA = Duration.ofMinutes(5);
    /** Si no respondió, cuánto esperar antes de volver a preguntar: así una caída no demora cada venta. */
    static final Duration REINTENTO = Duration.ofMinutes(1);

    private static final Duration ESPERA_CONEXION = Duration.ofSeconds(2);
    private static final Duration ESPERA_RESPUESTA = Duration.ofSeconds(3);

    /** Lo que responde Antigravity: trial, activo o vencido, y hasta cuándo vale. */
    record Estado(String estado, String vigente_hasta) {
    }

    /** `estado` null = no se supo. */
    private record Guardado(Estado estado, Instant hasta) {
    }

    private final Clock clock;
    private final Map<Long, Guardado> guardados = new ConcurrentHashMap<>();
    /** Null = apagado: sin la API o sin el secreto no hay a quién preguntar. */
    private final RestClient http;
    private final JwtEncoder firma;

    public PlanDelNegocio(AppProperties props, Clock clock) {
        this.clock = clock;
        AppProperties.Antigravity a = props.antigravity();
        if (a == null || !a.entraConCuenta()) {
            this.http = null;
            this.firma = null;
            return;
        }
        var fabrica = new JdkClientHttpRequestFactory(HttpClient.newBuilder().connectTimeout(ESPERA_CONEXION).build());
        fabrica.setReadTimeout(ESPERA_RESPUESTA);
        this.http = RestClient.builder().baseUrl(a.apiUrl().replaceAll("/+$", "")).requestFactory(fabrica).build();
        this.firma = new NimbusJwtEncoder(new ImmutableSecret<>(
                new SecretKeySpec(a.jwtSecret().getBytes(StandardCharsets.UTF_8), "HmacSHA256")));
    }

    /**
     * La misma regla para el dueño (con lo que dice su token) y para su equipo (con lo que responde Antigravity).
     * La fecha también cuenta: un «trial» guardado sigue diciendo trial después de que la prueba terminó.
     */
    static boolean vencio(Object estado, Object vigenteHasta) {
        if ("vencido".equals(estado)) return true;
        // Sin fecha (cuenta sin fecha de fin) o con una ilegible no se bloquea
        if (vigenteHasta == null) return false;
        try {
            return Instant.parse(vigenteHasta.toString()).isBefore(Instant.now());
        } catch (DateTimeParseException e) {
            return false;
        }
    }

    public boolean vencido(long negocioId) {
        if (http == null) return false;
        Instant ahora = clock.instant();
        Guardado guardado = guardados.get(negocioId);
        if (guardado == null || !ahora.isBefore(guardado.hasta())) {
            guardado = consultar(negocioId, ahora);
            guardados.put(negocioId, guardado);
        }
        Estado e = guardado.estado();
        return e != null && vencio(e.estado(), e.vigente_hasta());
    }

    private Guardado consultar(long negocioId, Instant ahora) {
        try {
            Estado estado = http.get()
                    .uri("/caja/estado-negocio")
                    .header("Authorization", "Bearer " + token(negocioId))
                    .retrieve()
                    .body(Estado.class);
            if (estado != null && estado.estado() != null) return new Guardado(estado, ahora.plus(VIGENCIA));
            log.warn("Antigravity respondió sin estado para el negocio {}: se deja vender", negocioId);
        } catch (HttpClientErrorException.NotFound e) {
            // No es una cuenta de Antigravity (p. ej. el negocio del PIN sin enlazar): no hay plan que vencer
            return new Guardado(null, ahora.plus(VIGENCIA));
        } catch (Exception e) {
            log.warn("No se pudo consultar el plan del negocio {}: se deja vender ({})", negocioId, e.getMessage());
        }
        return new Guardado(null, ahora.plus(REINTENTO));
    }

    private String token(long negocioId) {
        // Hora real y no la del reloj de la app: quien revisa el vencimiento del token es otro servidor
        Instant ahora = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("caja")
                .audience(List.of("antigravity"))
                .claim("negocio_id", negocioId)
                .issuedAt(ahora)
                .expiresAt(ahora.plus(Duration.ofMinutes(5)))
                .build();
        return firma.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
    }

    /** Solo para pruebas: olvida lo que se sabía de cada negocio. */
    public void olvidar() {
        guardados.clear();
    }
}
