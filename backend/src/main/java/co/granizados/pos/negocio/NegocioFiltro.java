package co.granizados.pos.negocio;

import co.granizados.pos.comun.AppProperties;
import co.granizados.pos.seguridad.Sesiones;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Decide de qué negocio es cada petición. Siempre sale del token ya verificado (claim {@code negocio_id}); un
 * encabezado o parámetro del cliente jamás se usa. Los tokens de antes de multi-negocio no traen el claim y
 * pertenecen al negocio por defecto (Dopamina Cocktails), así que siguen funcionando.
 * No es un bean a propósito: lo arma SecurityConfig dentro de la cadena, justo después de verificar el token.
 */
public class NegocioFiltro extends OncePerRequestFilter {

    private final long porDefecto;
    private final NegocioService negocios;
    private final Sesiones sesiones;

    public NegocioFiltro(AppProperties props, NegocioService negocios, Sesiones sesiones) {
        this.porDefecto = props.negocioId();
        this.negocios = negocios;
        this.sesiones = sesiones;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        try {
            long negocioId = negocioDe(SecurityContextHolder.getContext().getAuthentication());
            TenantContext.poner(negocioId);
            if (SecurityContextHolder.getContext().getAuthentication() instanceof JwtAuthenticationToken token
                    && !sesiones.vigente(negocioId, token.getToken())) {
                response.setStatus(401);
                response.setContentType("application/json;charset=UTF-8");
                response.getWriter().write("{\"error\":\"Tu sesión se cerró. Entra de nuevo.\"}");
                return;
            }
            if (suscripcionVencida(SecurityContextHolder.getContext().getAuthentication()) && escribe(request)) {
                response.setStatus(402);
                response.setContentType("application/json;charset=UTF-8");
                response.getWriter().write("{\"error\":\"Tu suscripción venció. Renuévala para volver a registrar movimientos.\",\"codigo\":\"SUSCRIPCION_VENCIDA\"}");
                return;
            }
            if (SecurityContextHolder.getContext().getAuthentication() instanceof JwtAuthenticationToken) {
                negocios.asegurar(negocioId);
            }
            chain.doFilter(request, response);
        } finally {
            TenantContext.limpiar();
        }
    }

    /**
     * Con la suscripción vencida solo se puede mirar. El token de Antigravity trae el estado y hasta cuándo vale
     * (`vigente_hasta`). El token dura días, así que la fecha también cuenta: quien entra el día 6 de su prueba
     * llega con un token «trial» que seguiría sirviendo después de que la prueba terminó.
     */
    private static boolean suscripcionVencida(Authentication auth) {
        if (!(auth instanceof JwtAuthenticationToken token)) return false;
        if ("vencido".equals(token.getToken().getClaimAsString("estado"))) return true;
        return pasoLaFecha(token.getToken().getClaim("vigente_hasta"));
    }

    /** `vigente_hasta` viene como texto ISO-8601 (o no viene: cuenta sin fecha de fin). Una fecha ilegible no bloquea. */
    private static boolean pasoLaFecha(Object vigenteHasta) {
        if (vigenteHasta == null) return false;
        try {
            return Instant.parse(vigenteHasta.toString()).isBefore(Instant.now());
        } catch (DateTimeParseException e) {
            return false;
        }
    }

    private static boolean escribe(HttpServletRequest request) {
        String metodo = request.getMethod();
        return !(metodo.equals("GET") || metodo.equals("HEAD") || metodo.equals("OPTIONS"));
    }

    private long negocioDe(Authentication auth) {
        if (auth instanceof JwtAuthenticationToken token) {
            Jwt jwt = token.getToken();
            Object claim = jwt.getClaim("negocio_id");
            if (claim instanceof Number n && n.longValue() > 0) return n.longValue();
            if (claim instanceof String s && s.matches("\\d{1,18}") && Long.parseLong(s) > 0) return Long.parseLong(s);
        }
        return porDefecto;
    }
}
