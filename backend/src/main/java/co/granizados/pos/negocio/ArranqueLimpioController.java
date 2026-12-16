package co.granizados.pos.negocio;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Solo el dueño: {@code RolFiltro} no deja pasar a un trabajador. */
@RestController
@RequestMapping("/api/arranque")
public class ArranqueLimpioController {

    public record Confirmacion(String confirmacion) {
    }

    private final ArranqueLimpioService servicio;

    public ArranqueLimpioController(ArranqueLimpioService servicio) {
        this.servicio = servicio;
    }

    @GetMapping
    public ArranqueLimpioService.Situacion situacion() {
        return servicio.situacion();
    }

    @PostMapping
    public ArranqueLimpioService.Situacion arrancar(@RequestBody Confirmacion c) {
        return servicio.arrancar(c.confirmacion());
    }
}
