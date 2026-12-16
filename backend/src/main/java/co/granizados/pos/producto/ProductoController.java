package co.granizados.pos.producto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/productos")
public class ProductoController {

    private final ProductoService servicio;

    private final ProductoFotoService fotos;

    public ProductoController(ProductoService servicio, ProductoFotoService fotos) {
        this.servicio = servicio;
        this.fotos = fotos;
    }

    public record Foto(@NotBlank @Size(max = 280_000) String imagen) {
    }

    public record FotoActual(String imagen) {
    }

    /** La ven el dueño y sus trabajadores; solo el dueño la cambia (RolFiltro). */
    @GetMapping("/{id}/foto")
    public FotoActual foto(@PathVariable Long id) {
        return new FotoActual(fotos.leer(id));
    }

    @PutMapping("/{id}/foto")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void ponerFoto(@PathVariable Long id, @Valid @RequestBody Foto nueva) {
        fotos.guardar(id, nueva.imagen().trim());
    }

    @DeleteMapping("/{id}/foto")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void quitarFoto(@PathVariable Long id) {
        fotos.quitar(id);
    }

    @GetMapping
    public List<ProductoDto> todos() {
        return servicio.todos();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ProductoDto crear(@Valid @RequestBody ProductoService.DatosProducto datos) {
        return servicio.crear(datos);
    }

    @PutMapping("/{id}")
    public ProductoDto editar(@PathVariable Long id, @Valid @RequestBody ProductoService.DatosProducto datos) {
        return servicio.editar(id, datos);
    }

    @DeleteMapping("/{id}")
    public ProductoService.ResultadoEliminar eliminar(@PathVariable Long id) {
        return servicio.eliminar(id);
    }
}
