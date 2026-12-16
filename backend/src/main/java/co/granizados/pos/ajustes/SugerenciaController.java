package co.granizados.pos.ajustes;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Ideas y «me sirve» del dueño. El trabajador no entra (RolFiltro lo deja fuera). */
@RestController
@RequestMapping("/api/sugerencias")
public class SugerenciaController {

    public record Nueva(@NotBlank @Size(max = 600) String texto) {
    }

    private final SugerenciaService sugerencias;

    public SugerenciaController(SugerenciaService sugerencias) {
        this.sugerencias = sugerencias;
    }

    @GetMapping
    public List<SugerenciaService.Idea> mias() {
        return sugerencias.mias();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SugerenciaService.Idea enviar(@Valid @RequestBody Nueva nueva) {
        return sugerencias.enviar(nueva.texto());
    }
}
