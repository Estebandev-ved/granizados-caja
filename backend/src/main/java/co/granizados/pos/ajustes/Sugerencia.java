package co.granizados.pos.ajustes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import org.hibernate.annotations.TenantId;

/** Una idea que el dueño le manda a Antigravity (o un «me sirve» de lo que viene en camino). */
@Entity
@Table(name = "sugerencia")
public class Sugerencia {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String texto;

    private Instant creadaEn;

    @TenantId
    @Column(name = "negocio_id", updatable = false)
    private Long negocioId;

    protected Sugerencia() {
    }

    public Sugerencia(String texto, Instant creadaEn) {
        this.texto = texto;
        this.creadaEn = creadaEn;
    }

    public Long getId() { return id; }
    public String getTexto() { return texto; }
    public Instant getCreadaEn() { return creadaEn; }
}
