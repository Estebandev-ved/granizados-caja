package co.granizados.pos.ajustes;

import co.granizados.pos.negocio.TenantContext;
import java.time.Clock;
import java.time.ZoneId;
import java.util.List;
import java.util.regex.Pattern;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Las ideas de cada negocio: quedan guardadas (él las ve) y le llegan por aviso a quien lleva la plataforma. */
@Service
public class SugerenciaService {

    static final int MAX_POR_DIA = 10;
    private static final ZoneId BOGOTA = ZoneId.of("America/Bogota");
    private static final Pattern NOMBRE = Pattern.compile("\"nombre\"\\s*:\\s*\"([^\"]{1,60})\"");

    public record Idea(Long id, String texto, java.time.Instant creadaEn) {
    }

    private final SugerenciaRepository ideas;
    private final AjustesService ajustes;
    private final ApplicationEventPublisher eventos;
    private final Clock clock;

    public SugerenciaService(SugerenciaRepository ideas, AjustesService ajustes, ApplicationEventPublisher eventos, Clock clock) {
        this.ideas = ideas;
        this.ajustes = ajustes;
        this.eventos = eventos;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<Idea> mias() {
        return ideas.findTop30ByOrderByCreadaEnDescIdDesc().stream()
                .map(s -> new Idea(s.getId(), s.getTexto(), s.getCreadaEn())).toList();
    }

    @Transactional
    public Idea enviar(String texto) {
        String limpio = texto == null ? "" : texto.replaceAll("\\s+", " ").trim();
        if (limpio.length() < 3) throw new IllegalArgumentException("Cuéntanos un poquito más");
        if (limpio.length() > 500) throw new IllegalArgumentException("Es muy largo: máximo 500 letras");
        var hoy = clock.instant().atZone(BOGOTA).toLocalDate().atStartOfDay(BOGOTA).toInstant();
        if (ideas.countByCreadaEnGreaterThanEqual(hoy) >= MAX_POR_DIA) {
            throw new IllegalArgumentException("Hoy ya mandaste varias ideas, ¡gracias! Sigue mañana");
        }
        Sugerencia s = ideas.save(new Sugerencia(limpio, clock.instant()));
        String perfil = ajustes.mapa().get("PERFIL");
        var m = perfil == null ? null : NOMBRE.matcher(perfil);
        String negocio = m != null && m.find() ? m.group(1) : "Negocio " + TenantContext.actual();
        eventos.publishEvent(new SugerenciaNueva(TenantContext.actual(), negocio, limpio));
        return new Idea(s.getId(), s.getTexto(), s.getCreadaEn());
    }
}
