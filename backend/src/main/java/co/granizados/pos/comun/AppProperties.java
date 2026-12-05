package co.granizados.pos.comun;

import java.time.ZoneId;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Configuración propia de la app (sección {@code app:} del application.yml). */
@ConfigurationProperties("app")
public record AppProperties(String zona, String pin, String jwtSecret, int tokenDias, long negocioId,
                            Antigravity antigravity, Telegram telegram, Whatsapp whatsapp, Tareas tareas,
                            Webauthn webauthn) {

    public ZoneId zoneId() {
        return ZoneId.of(zona);
    }

    /**
     * Acceso con la cuenta de Antigravity: ese token viene firmado con este secreto (distinto de jwtSecret).
     * Vacío = apagado, solo se entra con PIN o Face ID.
     * apiUrl es la API de Antigravity: con ella, la pantalla de entrada pide correo y contraseña de esa cuenta.
     * pinDueno = false apaga el PIN del dueño (los PIN de los trabajadores siguen igual).
     */
    public record Antigravity(String jwtSecret, String apiUrl, Boolean pinDueno) {
        public boolean activo() {
            return jwtSecret != null && !jwtSecret.isBlank();
        }

        public boolean entraConCuenta() {
            return activo() && apiUrl != null && !apiUrl.isBlank();
        }

        /** El PIN del dueño solo se puede apagar si ya hay otra forma de entrar: así nadie se queda por fuera. */
        public boolean pinDelDuenoActivo() {
            return !entraConCuenta() || !Boolean.FALSE.equals(pinDueno);
        }
    }

    public record Telegram(String token, String chatId) {
        public boolean configurado() {
            return token != null && !token.isBlank() && chatId != null && !chatId.isBlank();
        }
    }

    /** WhatsApp Cloud API de Meta (bot de recordatorios). Vacío = apagado y la app solo abre WhatsApp con el texto listo. */
    public record Whatsapp(String token, String phoneId, String plantilla, String idioma) {
        public boolean configurado() {
            return token != null && !token.isBlank() && phoneId != null && !phoneId.isBlank()
                    && plantilla != null && !plantilla.isBlank();
        }
    }

    public record Tareas(boolean habilitadas, String cierreDiario, String pedidoSemanal) {
    }

    /**
     * Face ID (passkeys). rpId es el dominio de la app, sin https ni puerto (ej: dopamina.up.railway.app).
     * El iPhone solo acepta Face ID si la página se abrió desde uno de los orígenes permitidos.
     */
    public record Webauthn(String rpId, String nombre, List<String> origenes) {
    }
}
