package co.granizados.pos.seguridad;

import co.granizados.pos.comun.AppProperties;
import co.granizados.pos.negocio.TenantContext;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Lo que el dueño maneja de la seguridad de su caja (un trabajador no llega acá: RolFiltro). */
@RestController
@RequestMapping("/api/seguridad")
public class SeguridadController {

    public record CerrarSesiones(boolean equipo) {
    }

    private final Sesiones sesiones;
    private final AppProperties props;

    public SeguridadController(Sesiones sesiones, AppProperties props) {
        this.sesiones = sesiones;
        this.props = props;
    }

    /** El código que escribe un trabajador, junto con su PIN, para entrar al negocio. */
    @GetMapping("/codigo")
    public Map<String, Long> codigo() {
        Long negocio = TenantContext.actual();
        return Map.of("codigo", negocio != null ? negocio : props.negocioId());
    }

    /** Saca de todos los celulares (también el de quien lo pide, que tendrá que volver a entrar). */
    @PostMapping("/cerrar-sesiones")
    public Map<String, Boolean> cerrar(@RequestBody CerrarSesiones pedido) {
        Long negocio = TenantContext.actual();
        sesiones.cerrar(negocio != null ? negocio : props.negocioId(), pedido.equipo());
        return Map.of("ok", true);
    }
}
