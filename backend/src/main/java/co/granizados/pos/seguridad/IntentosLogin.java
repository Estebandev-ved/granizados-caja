package co.granizados.pos.seguridad;

import jakarta.servlet.http.HttpServletRequest;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Freno contra adivinar un PIN. Se cuenta por celular (la dirección de donde llega la petición): 5 fallos y ese
 * celular queda 5 minutos sin poder intentar, así uno que se equivoca o un curioso no deja a los demás afuera.
 * Además, un trabajador que entra con el código de un negocio ajeno tiene su propio tope por negocio (30 fallos,
 * 15 minutos): frena a quien reparte los intentos entre muchos celulares sin trancar a un negocio por unos errores.
 */
@Component
public class IntentosLogin {

    static final int MAX_FALLOS = 5;
    static final Duration BLOQUEO = Duration.ofMinutes(5);
    static final int MAX_FALLOS_NEGOCIO = 30;
    static final Duration BLOQUEO_NEGOCIO = Duration.ofMinutes(15);
    private static final int MAX_CLAVES = 10_000;

    /** Los fallos que van contados, hasta cuándo valen y, si ya pasó el tope, hasta cuándo está bloqueado. */
    private record Cuenta(int fallos, Instant ventana, Instant bloqueadoHasta) {
    }

    private final Clock clock;
    private final Map<String, Cuenta> cuentas = new HashMap<>();

    public IntentosLogin(Clock clock) {
        this.clock = clock;
    }

    /**
     * De dónde llega la petición. Detrás del proxy de Railway vale la última dirección de X-Forwarded-For (la que
     * puso el proxy); las anteriores las puede escribir cualquiera.
     */
    public static String ipDe(HttpServletRequest request) {
        String reenviada = request.getHeader("X-Forwarded-For");
        if (reenviada != null && !reenviada.isBlank()) {
            String[] partes = reenviada.split(",");
            return partes[partes.length - 1].trim();
        }
        return request.getRemoteAddr();
    }

    public synchronized boolean bloqueado(String ip, Long negocio) {
        return bloqueada("ip:" + ip) || (negocio != null && bloqueada("neg:" + negocio));
    }

    public synchronized void fallo(String ip, Long negocio) {
        contar("ip:" + ip, MAX_FALLOS, BLOQUEO);
        if (negocio != null) contar("neg:" + negocio, MAX_FALLOS_NEGOCIO, BLOQUEO_NEGOCIO);
        if (cuentas.size() > MAX_CLAVES) limpiar();
    }

    /** Acertó: se le perdonan los fallos a ese celular. El tope del negocio sigue corriendo. */
    public synchronized void exito(String ip) {
        cuentas.remove("ip:" + ip);
    }

    /** Solo para pruebas: olvida todos los fallos. */
    public synchronized void olvidarTodo() {
        cuentas.clear();
    }

    private boolean bloqueada(String clave) {
        Cuenta c = cuentas.get(clave);
        return c != null && clock.instant().isBefore(c.bloqueadoHasta());
    }

    private void contar(String clave, int tope, Duration bloqueo) {
        Instant ahora = clock.instant();
        Cuenta c = cuentas.get(clave);
        boolean vigente = c != null && ahora.isBefore(c.ventana());
        int fallos = vigente ? c.fallos() + 1 : 1;
        Instant ventana = vigente ? c.ventana() : ahora.plus(bloqueo);
        if (fallos >= tope) {
            cuentas.put(clave, new Cuenta(0, ahora.plus(bloqueo), ahora.plus(bloqueo)));
        } else {
            cuentas.put(clave, new Cuenta(fallos, ventana, vigente ? c.bloqueadoHasta() : Instant.EPOCH));
        }
    }

    private void limpiar() {
        Instant ahora = clock.instant();
        cuentas.values().removeIf(c -> ahora.isAfter(c.ventana()) && ahora.isAfter(c.bloqueadoHasta()));
    }
}
