package co.granizados.pos.ajustes;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** El logo del negocio. Lo ven el dueño y sus trabajadores; solo el dueño lo cambia (RolFiltro). */
@RestController
@RequestMapping("/api/logo")
public class LogoController {

    public record Imagen(@NotBlank @Size(max = 280_000) String imagen) {
    }

    public record Actual(String imagen) {
    }

    private final LogoService logos;

    public LogoController(LogoService logos) {
        this.logos = logos;
    }

    @GetMapping
    public Actual ver() {
        return new Actual(logos.leer());
    }

    @PutMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void guardar(@Valid @RequestBody Imagen nueva) {
        logos.guardar(nueva.imagen().trim());
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void quitar() {
        logos.quitar();
    }
}
