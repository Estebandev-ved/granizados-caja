package co.granizados.pos.equipo;

import co.granizados.pos.comun.AppProperties;
import co.granizados.pos.comun.NoEncontradoException;
import co.granizados.pos.negocio.TenantContext;
import co.granizados.pos.seguridad.Invitaciones;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** El enlace personal con el que un trabajador entra a su negocio sin escribir nada (ver {@link Invitaciones}). */
@Service
public class InvitacionService {

    private final VendedorRepository vendedores;
    private final Invitaciones invitaciones;
    private final AppProperties props;

    public InvitacionService(VendedorRepository vendedores, Invitaciones invitaciones, AppProperties props) {
        this.vendedores = vendedores;
        this.invitaciones = invitaciones;
        this.props = props;
    }

    /** El dueño pide el enlace de uno de sus trabajadores (el negocio sale del token, nunca de lo que mande el celular). */
    @Transactional(readOnly = true)
    public Invitaciones.Enlace crear(Long vendedorId) {
        Vendedor v = vendedores.findById(vendedorId)
                .orElseThrow(() -> new NoEncontradoException("Trabajador no encontrado: " + vendedorId));
        if (!v.isActivo()) throw new NoEncontradoException("Ese trabajador está desactivado");
        Long negocio = TenantContext.actual();
        return invitaciones.crear(negocio != null ? negocio : props.negocioId(), v);
    }

    /** El trabajador al que abre ese enlace, si sigue siendo el mismo. El que llama pone el negocio en {@link TenantContext}. */
    @Transactional(readOnly = true)
    public Optional<Vendedor> canjear(Invitaciones.Datos datos) {
        return vendedores.findById(datos.vendedorId()).filter(v -> invitaciones.sigueValiendo(datos, v));
    }
}
