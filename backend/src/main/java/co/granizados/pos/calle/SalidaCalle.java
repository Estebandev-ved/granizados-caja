package co.granizados.pos.calle;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import org.hibernate.annotations.TenantId;

/**
 * Una salida a vender a un lugar. Las unidades y la plata no se guardan acá: salen de las ventas que llevan el
 * `clientUid` de la salida, así nunca se desajustan.
 */
@Entity
@Table(name = "salida_calle")
public class SalidaCalle {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String clientUid;

    private Long lugarId;

    /** Quién salió: el id del trabajador, o null si fue el dueño. */
    private Long vendedorId;

    private Instant inicio;

    private Instant fin;

    private Double latIni;

    private Double lngIni;

    /** Lo que gastó en pasajes, en pesos. */
    private long pasaje;

    /** El dueño la mandó a probar el lugar: el pasaje se le devuelve completo. */
    private boolean prueba;

    /** El pasaje a devolver entra a la liquidación del trabajador (las salidas de antes de V44 se devolvieron a mano). */
    private boolean pasajeEnPago = true;

    private String incidentes;

    private String nota;

    @TenantId
    @Column(name = "negocio_id", updatable = false)
    private Long negocioId;

    protected SalidaCalle() {
    }

    public SalidaCalle(String clientUid, Long lugarId, Long vendedorId, Instant inicio, Double latIni, Double lngIni,
                       boolean prueba) {
        this.clientUid = clientUid;
        this.lugarId = lugarId;
        this.vendedorId = vendedorId;
        this.inicio = inicio;
        this.latIni = latIni;
        this.lngIni = lngIni;
        this.prueba = prueba;
    }

    public void terminar(Instant fin, long pasaje, String incidentes, String nota) {
        this.fin = fin;
        this.pasaje = pasaje;
        this.incidentes = incidentes;
        this.nota = nota;
    }

    public boolean estaAbierta() {
        return fin == null;
    }

    public Long getId() { return id; }
    public String getClientUid() { return clientUid; }
    public Long getLugarId() { return lugarId; }
    public Long getVendedorId() { return vendedorId; }
    public Instant getInicio() { return inicio; }
    public Instant getFin() { return fin; }
    public Double getLatIni() { return latIni; }
    public Double getLngIni() { return lngIni; }
    public long getPasaje() { return pasaje; }
    public boolean isPrueba() { return prueba; }
    public boolean isPasajeEnPago() { return pasajeEnPago; }

    /** El dueño ya le dio ese pasaje en la mano: deja de contar en lo que se le paga (no se paga dos veces). */
    public void pasajeDadoAMano() {
        this.pasajeEnPago = false;
    }

    /**
     * Lo que se le devuelve de pasaje: solo a un trabajador, con la salida ya cerrada, si fue de prueba o si vendió
     * menos del mínimo. El del dueño es suyo.
     */
    public long pasajeADevolver(int unidades, int minimoPasaje, long pasajeDueno) {
        if (vendedorId == null || fin == null) return 0;
        if (prueba) return pasaje;
        // El dueño pone una parte fija del pasaje (ej. la ida) en cada salida, venda lo que venda; el resto es del trabajador
        if (pasajeDueno > 0) return Math.min(pasaje, pasajeDueno);
        return unidades < minimoPasaje ? pasaje : 0;
    }
    public String getIncidentes() { return incidentes; }
    public String getNota() { return nota; }
}
