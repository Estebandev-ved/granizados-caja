package co.granizados.pos.ajustes;

import java.time.Clock;
import java.util.Base64;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Guardar y leer el logo del negocio. El celular lo manda pequeño (256 px) como data URL. */
@Service
public class LogoService {

    /** Sin SVG: puede traer código adentro. */
    private static final Set<String> TIPOS = Set.of("image/jpeg", "image/png", "image/webp");
    private static final int MAX_BYTES = 200_000;

    private final LogoRepository logos;
    private final Clock clock;

    public LogoService(LogoRepository logos, Clock clock) {
        this.logos = logos;
        this.clock = clock;
    }

    /** El logo como data URL, o null si el negocio no ha puesto uno. */
    @Transactional(readOnly = true)
    public String leer() {
        return logos.findAll().stream().findFirst()
                .map(l -> "data:" + l.getTipo() + ";base64," + Base64.getEncoder().encodeToString(l.getImagen()))
                .orElse(null);
    }

    @Transactional
    public void guardar(String texto) {
        int coma = texto.indexOf(',');
        if (!texto.startsWith("data:") || coma < 0 || !texto.substring(0, coma).endsWith(";base64")) {
            throw new IllegalArgumentException("El logo llegó dañado");
        }
        String tipo = texto.substring(5, coma - ";base64".length());
        if (!TIPOS.contains(tipo)) throw new IllegalArgumentException("El logo tiene que ser una foto (PNG o JPG)");
        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(texto.substring(coma + 1));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("El logo llegó dañado");
        }
        if (bytes.length == 0 || bytes.length > MAX_BYTES) throw new IllegalArgumentException("El logo es muy pesado");
        logos.findAll().stream().findFirst().ifPresentOrElse(
                l -> l.cambiar(tipo, bytes, clock.instant()),
                () -> logos.save(new Logo(tipo, bytes, clock.instant())));
    }

    @Transactional
    public void quitar() {
        logos.deleteAll(logos.findAll());
    }
}
