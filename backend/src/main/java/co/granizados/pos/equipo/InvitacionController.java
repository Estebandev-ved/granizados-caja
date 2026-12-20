package co.granizados.pos.equipo;

import co.granizados.pos.seguridad.Invitaciones;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Solo el dueño (un trabajador no llega acá: ver RolFiltro). */
@RestController
@RequestMapping("/api/equipo")
public class InvitacionController {

    private final InvitacionService servicio;

    public InvitacionController(InvitacionService servicio) {
        this.servicio = servicio;
    }

    @PostMapping("/{id}/invitacion")
    public Invitaciones.Enlace invitar(@PathVariable Long id) {
        return servicio.crear(id);
    }
}
