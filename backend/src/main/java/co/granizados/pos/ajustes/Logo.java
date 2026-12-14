package co.granizados.pos.ajustes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import org.hibernate.annotations.TenantId;

/** El logo del emprendimiento, ya comprimido en el celular. Uno por negocio. */
@Entity
@Table(name = "logo")
public class Logo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** image/jpeg, image/png o image/webp. */
    private String tipo;

    private byte[] imagen;

    private Instant actualizadoEn;

    @TenantId
    @Column(name = "negocio_id", updatable = false)
    private Long negocioId;

    protected Logo() {
    }

    public Logo(String tipo, byte[] imagen, Instant cuando) {
        cambiar(tipo, imagen, cuando);
    }

    public void cambiar(String tipo, byte[] imagen, Instant cuando) {
        this.tipo = tipo;
        this.imagen = imagen;
        this.actualizadoEn = cuando;
    }

    public String getTipo() { return tipo; }
    public byte[] getImagen() { return imagen; }
}
