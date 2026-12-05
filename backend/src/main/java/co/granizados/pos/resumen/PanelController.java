package co.granizados.pos.resumen;

import co.granizados.pos.comun.AppProperties;
import co.granizados.pos.negocio.TenantContext;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Resumen de solo lectura para el panel de escritorio (PhoneBox): cómo van el día y el mes del negocio por defecto, sin
 * costos, ganancia, clientes ni trabajadores. No usa el PIN ni da un token: se entra con su propia llave {@code PANEL_KEY}
 * en el encabezado {@code X-Panel-Key}, que no sirve para nada más. Sin llave configurada (o de menos de 32
 * caracteres) queda apagado y responde 404.
 */
@RestController
@RequestMapping("/api/panel")
public class PanelController {

    static final int LARGO_MINIMO = 32;

    public record Resumen(LocalDate dia, long total, int unidades, long meta, int racha, long mesTotal, int mesUnidades) {
    }

    private final EstadoService estado;
    private final long negocioPorDefecto;
    private final byte[] llave;

    public PanelController(EstadoService estado, AppProperties props, @Value("${app.panel-key:}") String llave) {
        this.estado = estado;
        this.negocioPorDefecto = props.negocioId();
        this.llave = llave.strip().getBytes(StandardCharsets.UTF_8);
    }

    @GetMapping("/resumen")
    public ResponseEntity<Resumen> resumen(@RequestHeader(name = "X-Panel-Key", defaultValue = "") String enviada) {
        if (llave.length < LARGO_MINIMO) return ResponseEntity.notFound().build();
        if (!MessageDigest.isEqual(llave, enviada.getBytes(StandardCharsets.UTF_8))) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        // La llave es del negocio por defecto: junto con el token de otro negocio no muestra nada
        Long negocio = TenantContext.actual();
        if (negocio != null && negocio != negocioPorDefecto) return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        EstadoService.Estado e = estado.estado();
        EstadoService.Mes mes = estado.mesQueVa();
        return ResponseEntity.ok(new Resumen(e.dia(), e.hoy().total(), e.hoy().unidades(), e.meta().valor(), e.meta().racha(),
                mes.total(), mes.unidades()));
    }
}
