package co.granizados.pos.seguridad;

import co.granizados.pos.ajustes.AjustesService;
import co.granizados.pos.ajustes.ConfigParam;
import co.granizados.pos.ajustes.ConfigParamRepository;
import java.time.Clock;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;

/**
 * «Cerrar sesión en todos los celulares». Cada negocio guarda desde cuándo valen sus sesiones: un token emitido antes
 * de esa hora ya no sirve. Sirve cuando se pierde un celular. Hay un corte para el dueño y otro para el equipo, así
 * se puede sacar al dueño de un celular perdido sin tumbarle la sesión a los trabajadores.
 * Se lee de la base una vez por negocio y se recuerda en memoria; solo se escribe cuando alguien lo usa.
 */
@Service
public class Sesiones {

    static final String DUENO = "SESIONES_DESDE";
    static final String EQUIPO = "SESIONES_DESDE_EQUIPO";
    private static final String NOTA = "Interno: desde cuándo valen las sesiones (segundos). Lo mueve Seguridad → Cerrar sesiones";

    private record Cortes(long dueno, long equipo) {
    }

    private final ConfigParamRepository repo;
    private final AjustesService ajustes;
    private final Clock clock;
    private final Map<Long, Cortes> recordados = new ConcurrentHashMap<>();

    public Sesiones(ConfigParamRepository repo, AjustesService ajustes, Clock clock) {
        this.repo = repo;
        this.ajustes = ajustes;
        this.clock = clock;
    }

    /** ¿Este token sigue valiendo para ese negocio? Hay que llamarlo con el negocio ya puesto. */
    public boolean vigente(long negocioId, Jwt jwt) {
        if (jwt.getIssuedAt() == null) return true;
        Cortes c = recordados.computeIfAbsent(negocioId, id -> leer());
        long corte = "vendedor".equals(jwt.getClaimAsString("rol")) ? c.equipo() : c.dueno();
        return jwt.getIssuedAt().getEpochSecond() >= corte;
    }

    /** Cierra las sesiones de ya para atrás. El token nuevo que se emita después sí sirve. */
    public void cerrar(long negocioId, boolean incluirEquipo) {
        long corte = clock.instant().getEpochSecond() + 1;
        ajustes.ponerInterno(DUENO, String.valueOf(corte), NOTA);
        Cortes antes = recordados.computeIfAbsent(negocioId, id -> leer());
        long equipo = antes.equipo();
        if (incluirEquipo) {
            ajustes.ponerInterno(EQUIPO, String.valueOf(corte), NOTA);
            equipo = corte;
        }
        recordados.put(negocioId, new Cortes(corte, equipo));
    }

    private Cortes leer() {
        return new Cortes(valor(DUENO), valor(EQUIPO));
    }

    private long valor(String clave) {
        try {
            return repo.findByClave(clave).map(ConfigParam::getValor).map(String::trim).map(Long::parseLong).orElse(0L);
        } catch (NumberFormatException e) {
            return 0L;
        }
    }

    /** Solo para pruebas: olvida lo recordado. */
    public void olvidarTodo() {
        recordados.clear();
    }
}
