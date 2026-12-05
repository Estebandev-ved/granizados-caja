package co.granizados.pos.seguridad;

import co.granizados.pos.comun.AppProperties;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Cómo se puede entrar a esta caja. Es público y no trae nada secreto: la dirección de la API de Antigravity,
 * si el dueño todavía puede usar PIN y para qué negocio sirve el Face ID.
 */
@RestController
public class AccesoController {

    public record Acceso(String antigravity, boolean pinDueno, long negocioFaceId) {
    }

    private final AppProperties props;

    public AccesoController(AppProperties props) {
        this.props = props;
    }

    @GetMapping("/api/acceso")
    public Acceso acceso() {
        AppProperties.Antigravity a = props.antigravity();
        boolean conCuenta = a != null && a.entraConCuenta();
        return new Acceso(conCuenta ? a.apiUrl().replaceAll("/+$", "") : "",
                a == null || a.pinDelDuenoActivo(), props.negocioId());
    }
}
