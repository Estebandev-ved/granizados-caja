package co.granizados.pos.producto;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.TenantId;

/** La foto de un producto, ya recortada y comprimida en el celular. Máximo una por producto. */
@Entity
@Table(name = "producto_foto")
public class ProductoFoto {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long productoId;

    /** image/jpeg, image/png o image/webp. */
    private String tipo;

    private byte[] imagen;

    @TenantId
    @Column(name = "negocio_id", updatable = false)
    private Long negocioId;

    protected ProductoFoto() {
    }

    public ProductoFoto(Long productoId) {
        this.productoId = productoId;
    }

    public void cambiar(String tipo, byte[] imagen) {
        this.tipo = tipo;
        this.imagen = imagen;
    }

    public String getTipo() { return tipo; }
    public byte[] getImagen() { return imagen; }
}
