package co.granizados.pos.seguridad;

import co.granizados.pos.comun.AppProperties;
import co.granizados.pos.equipo.Vendedor;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Component;

/**
 * El enlace personal de un trabajador: el dueño se lo manda y el trabajador, con solo tocarlo, queda adentro de SU negocio.
 *
 * No es un JWT (cinco partes, no tres) y lleva su propio prefijo en la firma, así que no sirve como sesión de la API.
 * Dice a qué negocio y a qué trabajador abre; vale dos días; y deja de servir si desactivan al trabajador o le cambian el PIN
 * (la huella del PIN va dentro de lo firmado). No se guarda nada: se comprueba con la firma.
 */
@Component
public class Invitaciones {

    public static final Duration VIGENCIA = Duration.ofDays(2);

    public record Enlace(String codigo, Instant vigenteHasta) {
    }

    /** Lo que dice un código ya con la firma y la vigencia comprobadas. Falta confirmar que el trabajador sigue igual. */
    public record Datos(long negocioId, long vendedorId, String huella) {
    }

    private final AppProperties props;
    private final Clock clock;

    public Invitaciones(AppProperties props, Clock clock) {
        this.props = props;
        this.clock = clock;
    }

    public Enlace crear(long negocioId, Vendedor v) {
        Instant hasta = clock.instant().plus(VIGENCIA);
        String huella = huella(v);
        String base = negocioId + "." + v.getId() + "." + hasta.getEpochSecond() + "." + huella;
        return new Enlace(base + "." + firmar(base), hasta);
    }

    public Optional<Datos> leer(String codigo) {
        if (codigo == null || codigo.length() > 200) return Optional.empty();
        String[] partes = codigo.split("\\.");
        if (partes.length != 5) return Optional.empty();
        try {
            String base = partes[0] + "." + partes[1] + "." + partes[2] + "." + partes[3];
            // Comparación en tiempo constante
            if (!MessageDigest.isEqual(firmar(base).getBytes(StandardCharsets.UTF_8), partes[4].getBytes(StandardCharsets.UTF_8))) {
                return Optional.empty();
            }
            if (clock.instant().getEpochSecond() > Long.parseLong(partes[2])) return Optional.empty();
            return Optional.of(new Datos(Long.parseLong(partes[0]), Long.parseLong(partes[1]), partes[3]));
        } catch (RuntimeException e) {
            return Optional.empty();
        }
    }

    /** El enlace sigue valiendo solo si el trabajador es el mismo: activo y con el mismo PIN. */
    public boolean sigueValiendo(Datos datos, Vendedor v) {
        return v.isActivo() && v.getId().equals(datos.vendedorId())
                && MessageDigest.isEqual(huella(v).getBytes(StandardCharsets.UTF_8), datos.huella().getBytes(StandardCharsets.UTF_8));
    }

    private String huella(Vendedor v) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256").digest(v.getPinHash().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(h, 0, 6);
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private String firmar(String base) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(props.jwtSecret().getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] firma = mac.doFinal(("invitacion|" + base).getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(firma);
        } catch (java.security.GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
