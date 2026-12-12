package co.granizados.pos.seguridad;

import co.granizados.pos.comun.ApiErrores;
import co.granizados.pos.comun.AppProperties;
import co.granizados.pos.equipo.EquipoService;
import co.granizados.pos.equipo.Vendedor;
import co.granizados.pos.negocio.TenantContext;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    /** `negocio` es el código del negocio de un trabajador; sin él se entra al negocio principal. */
    public record Login(@NotBlank String pin, Long negocio) {
    }

    public record Token(String token) {
    }

    private final AppProperties props;
    private final TokenService tokens;
    private final IntentosLogin intentos;
    private final EquipoService equipo;

    public AuthController(AppProperties props, TokenService tokens, IntentosLogin intentos, EquipoService equipo) {
        this.props = props;
        this.tokens = tokens;
        this.intentos = intentos;
        this.equipo = equipo;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody Login login, HttpServletRequest request) {
        long porDefecto = props.negocioId();
        // Con código de otro negocio solo se entra como trabajador de ese negocio; sin código, al negocio principal
        Long negocio = login.negocio() != null && login.negocio() > 0 && login.negocio() != porDefecto ? login.negocio() : null;
        String ip = IntentosLogin.ipDe(request);
        if (intentos.bloqueado(ip, negocio)) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(new ApiErrores.Error("Muchos intentos. Espera unos minutos."));
        }
        // Comparación en tiempo constante para no filtrar el PIN por tiempos de respuesta
        boolean pinDueno = negocio == null && (props.antigravity() == null || props.antigravity().pinDelDuenoActivo());
        boolean ok = pinDueno && MessageDigest.isEqual(
                login.pin().getBytes(StandardCharsets.UTF_8), props.pin().getBytes(StandardCharsets.UTF_8));
        if (!ok) {
            // Si no es el del dueño, puede ser el de un trabajador
            Optional<Vendedor> vendedor = trabajadorDe(login.pin(), negocio);
            if (vendedor.isPresent()) {
                intentos.exito(ip);
                String token = tokens.emitirVendedor(vendedor.get().getId(), vendedor.get().getNombre(), negocio != null ? negocio : porDefecto);
                return ResponseEntity.ok(new Token(token));
            }
            intentos.fallo(ip, negocio);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(new ApiErrores.Error("PIN incorrecto"));
        }
        intentos.exito(ip);
        return ResponseEntity.ok(new Token(tokens.emitir()));
    }

    /** El trabajador con ese PIN en ese negocio. El negocio solo sirve para buscarlo: el token lo toma de donde lo encontró. */
    private Optional<Vendedor> trabajadorDe(String pin, Long negocio) {
        if (negocio == null) return equipo.entrar(pin);
        TenantContext.poner(negocio);
        try {
            return equipo.entrar(pin);
        } finally {
            TenantContext.limpiar();
        }
    }
}
