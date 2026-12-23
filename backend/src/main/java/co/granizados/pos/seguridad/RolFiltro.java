package co.granizados.pos.seguridad;

import co.granizados.pos.equipo.EquipoService;
import co.granizados.pos.equipo.Sesion;
import co.granizados.pos.negocio.NegocioFiltro;
import co.granizados.pos.negocio.PlanDelNegocio;
import co.granizados.pos.negocio.TenantContext;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Un trabajador solo puede ver su turno (/api/estado) y vender o deshacer lo suyo. Todo lo demás (costos, reportes,
 * Mi plata, ajustes, equipo…) es del dueño. Va después de NegocioFiltro, así ya se sabe de qué negocio es.
 * Si el dueño desactiva al trabajador, su token deja de servir en la siguiente petición.
 * Con el plan del negocio vencido el equipo, igual que el dueño, solo puede mirar; la alerta de emergencia
 * (/api/calle/sos) es la excepción y funciona siempre.
 */
public class RolFiltro extends OncePerRequestFilter {

    private final EquipoService equipo;
    private final PlanDelNegocio plan;

    public RolFiltro(EquipoService equipo, PlanDelNegocio plan) {
        this.equipo = equipo;
        this.plan = plan;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Long vendedor = Sesion.vendedorId();
        if (vendedor == null) {
            chain.doFilter(request, response);
            return;
        }
        if (!equipo.estaActivo(vendedor)) {
            responder(response, 401, "Tu acceso fue desactivado");
            return;
        }
        if (!permitido(request.getMethod(), request.getRequestURI())) {
            responder(response, 403, "Eso solo lo puede hacer el dueño");
            return;
        }
        // El token del trabajador no dice si el negocio está al día: se le pregunta a Antigravity
        if (NegocioFiltro.escribe(request) && !request.getRequestURI().equals("/api/calle/sos")
                && plan.vencido(TenantContext.actual())) {
            response.setStatus(402);
            response.setContentType("application/json;charset=UTF-8");
            response.getWriter().write("{\"error\":\"El plan del negocio venció. Avísale al dueño para que lo renueve y puedas volver a registrar.\",\"codigo\":\"SUSCRIPCION_VENCIDA\"}");
            return;
        }
        chain.doFilter(request, response);
    }

    static boolean permitido(String metodo, String ruta) {
        if (metodo.equals("OPTIONS")) return true;
        if (ruta.equals("/api/estado")) return metodo.equals("GET");
        // El logo del negocio sale arriba en su app; cambiarlo es del dueño
        if (ruta.equals("/api/logo")) return metodo.equals("GET");
        // Igual las fotos de los productos: las ve para reconocerlos al vender
        if (ruta.matches("/api/productos/\\d+/foto")) return metodo.equals("GET");
        if (ruta.equals("/api/mi-turno/cierre") || ruta.equals("/api/mi-turno/terminos/aceptar")
                || ruta.equals("/api/mi-turno/pago") || ruta.equals("/api/mi-turno/meta")) return metodo.equals("POST");
        if (ruta.equals("/api/mi-turno/entregas")) return metodo.equals("GET") || metodo.equals("POST");
        if (ruta.equals("/api/mi-turno/terminos") || ruta.equals("/api/mi-turno/pagos")
                || ruta.equals("/api/mi-turno/base") || ruta.equals("/api/mi-turno/prestamos")
                || ruta.equals("/api/mi-turno/proyeccion")) return metodo.equals("GET");
        // La foto del comprobante de una venta: la sube y la ve (el servicio revisa que la venta sea suya)
        if (ruta.equals("/api/comprobantes")) return metodo.equals("POST");
        if (ruta.startsWith("/api/comprobantes/")) return metodo.equals("GET");
        if (ruta.matches("/api/mi-turno/pagos/\\d+/responder")) return metodo.equals("POST");
        // Plan de la calle: empezar y terminar su salida, ver los lugares y el botón de alerta. El mapa con ganancias es del dueño
        // Las notas que le deja el dueño: las ve y las marca como leídas (el servicio revisa que sean suyas)
        if (ruta.equals("/api/mi-turno/notas")) return metodo.equals("GET");
        if (ruta.matches("/api/mi-turno/notas/\\d+/leida")) return metodo.equals("POST");
        if (ruta.equals("/api/calle/lugares")) return metodo.equals("GET");
        if (ruta.equals("/api/calle/salidas") || ruta.equals("/api/calle/sos")
                || ruta.matches("/api/calle/salidas/[^/]+/terminar")) return metodo.equals("POST");
        if (ruta.equals("/api/ventas") || ruta.equals("/api/ventas/lote")) return metodo.equals("POST");
        // Deshacer una venta: DELETE /api/ventas/{uid} (el servicio revisa que sea suya)
        return ruta.startsWith("/api/ventas/") && !ruta.equals("/api/ventas/importar") && metodo.equals("DELETE");
    }

    private static void responder(HttpServletResponse response, int estado, String mensaje) throws IOException {
        response.setStatus(estado);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\"error\":\"" + mensaje + "\"}");
    }
}
