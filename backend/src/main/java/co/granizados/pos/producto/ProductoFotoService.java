package co.granizados.pos.producto;

import co.granizados.pos.comun.NoEncontradoException;
import java.time.Clock;
import java.util.Base64;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Guardar y leer la foto de un producto. El celular la manda pequeña (320 px) como data URL. */
@Service
public class ProductoFotoService {

    /** Sin SVG: puede traer código adentro. */
    private static final Set<String> TIPOS = Set.of("image/jpeg", "image/png", "image/webp");
    private static final int MAX_BYTES = 200_000;

    private final ProductoRepository productos;
    private final ProductoFotoRepository fotos;
    private final Clock clock;

    public ProductoFotoService(ProductoRepository productos, ProductoFotoRepository fotos, Clock clock) {
        this.productos = productos;
        this.fotos = fotos;
        this.clock = clock;
    }

    /** La foto como data URL, o null si el producto no tiene. */
    @Transactional(readOnly = true)
    public String leer(Long productoId) {
        return fotos.findByProductoId(productoId)
                .map(f -> "data:" + f.getTipo() + ";base64," + Base64.getEncoder().encodeToString(f.getImagen()))
                .orElse(null);
    }

    @Transactional
    public void guardar(Long productoId, String texto) {
        // findById pasa por el filtro de negocio: nadie le pone foto al producto de otro
        Producto p = producto(productoId);
        int coma = texto.indexOf(',');
        if (!texto.startsWith("data:") || coma < 0 || !texto.substring(0, coma).endsWith(";base64")) {
            throw new IllegalArgumentException("La foto llegó dañada");
        }
        String tipo = texto.substring(5, coma - ";base64".length());
        if (!TIPOS.contains(tipo)) throw new IllegalArgumentException("Tiene que ser una foto (PNG o JPG)");
        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(texto.substring(coma + 1));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("La foto llegó dañada");
        }
        if (bytes.length == 0 || bytes.length > MAX_BYTES) throw new IllegalArgumentException("La foto es muy pesada");
        ProductoFoto foto = fotos.findByProductoId(productoId).orElseGet(() -> new ProductoFoto(productoId));
        foto.cambiar(tipo, bytes);
        fotos.save(foto);
        p.setFoto(clock.millis());
    }

    @Transactional
    public void quitar(Long productoId) {
        producto(productoId).setFoto(null);
        fotos.findByProductoId(productoId).ifPresent(fotos::delete);
    }

    private Producto producto(Long id) {
        return productos.findById(id).orElseThrow(() -> new NoEncontradoException("Producto no encontrado: " + id));
    }
}
