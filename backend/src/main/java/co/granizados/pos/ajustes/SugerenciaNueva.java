package co.granizados.pos.ajustes;

/** Un negocio mandó una idea: le llega por el Notificador a quien lleva la plataforma. */
public record SugerenciaNueva(Long negocioId, String negocio, String texto) {
}
