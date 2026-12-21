package co.granizados.pos.mesa;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Lo que dejó cada mesa en un periodo. Solo el dueño (RolFiltro le cierra todo lo demás al trabajador). */
@RestController
@RequestMapping("/api/mesas")
public class MesaController {

    private final MesaService servicio;

    public MesaController(MesaService servicio) {
        this.servicio = servicio;
    }

    @GetMapping
    public MesaService.Resumen resumen(@RequestParam String desde, @RequestParam String hasta) {
        try {
            return servicio.resumen(LocalDate.parse(desde), LocalDate.parse(hasta));
        } catch (IllegalArgumentException | DateTimeParseException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Fechas inválidas", e);
        }
    }
}
