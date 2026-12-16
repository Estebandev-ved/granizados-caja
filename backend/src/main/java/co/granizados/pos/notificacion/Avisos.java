package co.granizados.pos.notificacion;

import co.granizados.pos.comun.AppProperties;
import co.granizados.pos.equipo.AvisoEquipo;
import co.granizados.pos.reporte.CierreMesService;
import co.granizados.pos.reporte.RespaldoService;
import java.time.YearMonth;
import co.granizados.pos.venta.StockBajo;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Cuándo se manda cada aviso.
 * El de stock bajo sale después de confirmar la venta y en otro hilo: Telegram lento no demora la venta.
 */
@Component
public class Avisos {

    private static final Logger log = LoggerFactory.getLogger(Avisos.class);

    private final Reportes reportes;
    private final Notificador notificador;
    private final long negocioPrincipal;

    public Avisos(Reportes reportes, Notificador notificador, AppProperties props) {
        this.reportes = reportes;
        this.notificador = notificador;
        this.negocioPrincipal = props.negocioId();
    }

    @Async
    @TransactionalEventListener
    public void alBajarStock(StockBajo evento) {
        // El Telegram es del dueño del negocio principal: los demás negocios no le mandan avisos
        if (evento.negocioId() != null && evento.negocioId() != negocioPrincipal) return;
        try {
            enviar(reportes.stockBajo(evento));
        } catch (Exception e) {
            log.warn("No se pudo armar el aviso de stock bajo", e);
        }
    }

    @Async
    @TransactionalEventListener
    public void alPasarAlgoConElEquipo(AvisoEquipo evento) {
        if (evento.negocioId() != null && evento.negocioId() != negocioPrincipal) return;
        notificador.enviar(evento.asunto(), evento.texto());
    }

    /** Las ideas de TODOS los negocios le llegan a quien lleva la plataforma (el Telegram del negocio principal). */
    @Async
    @TransactionalEventListener
    public void alLlegarUnaIdea(co.granizados.pos.ajustes.SugerenciaNueva evento) {
        notificador.enviar("💡 Idea de " + evento.negocio(), evento.texto());
    }

    void enviar(Reportes.Aviso aviso) {
        notificador.enviar(aviso.asunto(), aviso.texto());
    }

    /** Tareas por horario (hora Bogotá). En Railway el servidor no se duerme, así que corren solas. */
    @Component
    @ConditionalOnProperty(name = "app.tareas.habilitadas", havingValue = "true")
    static class Programadas {

        private final Reportes reportes;
        private final Avisos avisos;
        private final CierreMesService cierres;
        private final RespaldoService respaldo;
        private final Notificador notificador;

        Programadas(Reportes reportes, Avisos avisos, CierreMesService cierres, RespaldoService respaldo,
                    Notificador notificador) {
            this.reportes = reportes;
            this.avisos = avisos;
            this.cierres = cierres;
            this.respaldo = respaldo;
            this.notificador = notificador;
        }

        /** El día 1 de cada mes: cómo cerró el mes anterior y la copia de seguridad de todo. */
        @Scheduled(cron = "${app.tareas.cierre-mensual}", zone = "${app.zona}")
        void cierreMensual() {
            try {
                YearMonth anterior = YearMonth.from(cierres.hoy()).minusMonths(1);
                var cierre = cierres.cierre(anterior.toString());
                notificador.enviarArchivo("📅 Cierre de " + cierre.nombre().toLowerCase(java.util.Locale.ROOT),
                        cierres.textoCierre(cierre), "copia-" + cierres.hoy() + ".zip", respaldo.zip());
            } catch (Exception e) {
                log.warn("No se pudo armar el cierre del mes", e);
            }
        }

        @Scheduled(cron = "${app.tareas.cierre-diario}", zone = "${app.zona}")
        void cierreDiario() {
            reportes.cierreDelDia().ifPresent(avisos::enviar);
        }

        @Scheduled(cron = "${app.tareas.resumen-semanal}", zone = "${app.zona}")
        void resumenSemanal() {
            reportes.resumenSemanal().ifPresent(avisos::enviar);
        }

        @Scheduled(cron = "${app.tareas.pedido-semanal}", zone = "${app.zona}")
        void pedidoSemanal() {
            avisos.enviar(reportes.pedidoSemanal());
        }
    }
}
