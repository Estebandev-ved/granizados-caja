package co.granizados.pos.reporte;

import co.granizados.pos.ajustes.AjustesService;
import co.granizados.pos.comun.Palabras;
import java.nio.charset.StandardCharsets;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Reportes del negocio: totales, cortes y el CSV para exportar. Todo con fechas de Bogotá. */
@RestController
@RequestMapping("/api/reportes")
public class ReporteController {

    private final ReporteService servicio;
    private final CierreMesService cierres;
    private final RespaldoService respaldo;
    private final CuentasService cuentas;
    private final AjustesService ajustes;

    public ReporteController(ReporteService servicio, CierreMesService cierres, RespaldoService respaldo,
                             CuentasService cuentas, AjustesService ajustes) {
        this.ajustes = ajustes;
        this.cuentas = cuentas;
        this.servicio = servicio;
        this.cierres = cierres;
        this.respaldo = respaldo;
    }

    /** El cierre de un mes (2026-11; sin `mes`, el que va en curso): la ganancia real, con el equipo restado. */
    @GetMapping("/mes")
    public CierreMesService.CierreMes mes(@RequestParam(required = false) String mes) {
        try {
            return cierres.cierre(mes);
        } catch (IllegalArgumentException | java.time.format.DateTimeParseException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage(), e);
        }
    }

    /** Copia de todo: un .zip con un CSV por tabla, para guardarla donde quieras. */
    @GetMapping("/respaldo.zip")
    public ResponseEntity<byte[]> respaldo() {
        String nombre = "copia-" + cierres.hoy() + ".zip";
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/zip"))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(nombre).build().toString())
                .body(respaldo.zip());
    }

    @GetMapping
    public ReporteService.Reporte reporte(@RequestParam String desde, @RequestParam String hasta) {
        return conLimpio(() -> servicio.reporte(desde, hasta));
    }

    /** El CSV de las ventas, con `;` y BOM: se abre en Excel sin que se rompa en acentos. */
    @GetMapping("/ventas.csv")
    public ResponseEntity<byte[]> csv(@RequestParam String desde, @RequestParam String hasta) {
        String texto = conEncabezado(conLimpio(() -> servicio.csv(desde, hasta)));
        byte[] cuerpo = ("﻿" + texto).getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename("ventas-" + desde + "_" + hasta + ".csv").build().toString())
                .body(cuerpo);
    }

    /** Las cuentas semana por semana (ventas, costos, equipo, gastos, pedidos y lo que se pagó el dueño). */
    @GetMapping("/cuentas.csv")
    public ResponseEntity<byte[]> cuentas(@RequestParam String desde, @RequestParam String hasta) {
        String texto = conEncabezado(conLimpio(() -> cuentas.csv(desde, hasta)));
        byte[] cuerpo = ("﻿" + texto).getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename("cuentas-" + desde + "_" + hasta + ".csv").build().toString())
                .body(cuerpo);
    }

    /** Los títulos de las columnas en la palabra del negocio (la línea 2; la 1 es `sep=;`). Los datos no se tocan. */
    private String conEncabezado(String csv) {
        String[] partes = csv.split("\n", 3);
        if (partes.length < 2) return csv;
        partes[1] = Palabras.neutral(ajustes.mapa().get("PERFIL"), partes[1]);
        return String.join("\n", partes);
    }

    /** Fechas mal puestas no son error 500: el celular solo descarta si es 4xx. */
    private <T> T conLimpio(java.util.function.Supplier<T> accion) {
        try {
            return accion.get();
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Fechas inválidas: " + e.getMessage(), e);
        }
    }
}
