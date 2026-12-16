package co.granizados.pos;

import co.granizados.pos.negocio.TenantContext;
import co.granizados.pos.notificacion.Notificador;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/**
 * Base de las pruebas: arranca la app completa con H2 (modo PostgreSQL) y las migraciones reales de Flyway.
 * Antes de cada prueba deja la base limpia: todos los sabores con stock 10 y mínimo 3.
 */
@SpringBootTest
@ActiveProfiles("test")
@Import(PruebaConfig.class)
public abstract class PruebaIntegracion {

    @Autowired
    protected JdbcTemplate jdbc;

    @Autowired
    protected RelojPrueba reloj;

    @MockitoBean
    protected Notificador notificador;

    @AfterEach
    void volverAlNegocioPrincipal() {
        TenantContext.limpiar();
    }

    @Autowired
    private co.granizados.pos.seguridad.Sesiones sesiones;

    @Autowired
    private co.granizados.pos.seguridad.IntentosLogin intentosLogin;

    @BeforeEach
    void limpiarBase() {
        TenantContext.limpiar();
        sesiones.olvidarTodo();
        intentosLogin.olvidarTodo();
        jdbc.update("delete from config where clave like 'SESIONES_DESDE%'");
        reloj.poner("2026-09-25T15:00-05:00");
        jdbc.update("delete from sugerencia");
        jdbc.update("delete from deuda");
        jdbc.update("delete from venta_borrada");
        jdbc.update("delete from alerta_sos");
        jdbc.update("delete from salida_calle");
        jdbc.update("delete from lugar_venta");
        jdbc.update("delete from retiro");
        jdbc.update("delete from venta");
        jdbc.update("delete from entrada_inventario");
        jdbc.update("delete from pedido_item");
        jdbc.update("delete from pedido_proveedor");
        jdbc.update("delete from gasto");
        jdbc.update("delete from arqueo");
        jdbc.update("delete from aporte_meta");
        jdbc.update("delete from meta_plata");
        jdbc.update("delete from traslado");
        jdbc.update("delete from ingreso");
        jdbc.update("delete from conteo_plata");
        jdbc.update("delete from pago_proveedor");
        jdbc.update("delete from passkey");
        jdbc.update("delete from aceptacion_terminos");
        jdbc.update("delete from comprobante");
        jdbc.update("delete from logo");
        jdbc.update("delete from producto_foto");
        jdbc.update("update producto set foto = null");
        jdbc.update("delete from prestamo_vendedor");
        jdbc.update("delete from meta_vendedor");
        jdbc.update("delete from nota_vendedor");
        jdbc.update("delete from conteo_carga");
        jdbc.update("delete from pago_vendedor");
        jdbc.update("delete from base_vendedor");
        jdbc.update("delete from entrega_vendedor");
        jdbc.update("delete from carga_vendedor");
        jdbc.update("delete from vendedor");
        jdbc.update("delete from producto where orden > 11 or negocio_id <> 1");
        jdbc.update("delete from config where negocio_id <> 1");
        jdbc.update("update producto set stock = 10, stock_minimo = 3, activo = true, precio = 6000, costo = 0");
        jdbc.update("update config set valor = '573001234567' where clave = 'PROVEEDOR_WHATSAPP'");
        jdbc.update("update config set valor = '4' where clave = 'DIAS_COBERTURA'");
        jdbc.update("update config set valor = '14' where clave = 'DIAS_HISTORIAL'");
        jdbc.update("update config set valor = '0' where clave = 'META_DIARIA'");
        jdbc.update("update config set valor = '0' where clave in ('META_EQUIPO', 'PREMIO_EQUIPO')");
        jdbc.update("update config set valor = '0' where clave like 'COMISION_%'");
        jdbc.update("update config set valor = '0' where clave like 'CALLE_%' and clave not in ('CALLE_MINIMO_PASAJE', 'CALLE_BUENO', 'CALLE_REGULAR')");
        jdbc.update("update config set valor = '12' where clave = 'CALLE_MINIMO_PASAJE'");
        jdbc.update("update config set valor = '25' where clave = 'CALLE_BUENO'");
        jdbc.update("update config set valor = '15' where clave = 'CALLE_REGULAR'");
        jdbc.update("update config set valor = '' where clave = 'PREMIOS_ESCALONES'");
        jdbc.update("update config set valor = '' where clave = 'PROMO'");
        jdbc.update("update config set valor = '0' where clave = 'PREMIO_REBAJA_PROMO'");
        jdbc.update("update config set valor = '1' where clave = 'GRANIZADOS_GRATIS'");
        jdbc.update("update config set valor = '0' where clave = 'CAJA_BASE'");
        jdbc.update("update config set valor = '0' where clave = 'COSTO_EMPAQUE'");
        jdbc.update("update config set valor = '0' where clave = 'BONOS_AUTO'");
        jdbc.update("update config set valor = '40' where clave = 'BONOS_PARTE'");
        jdbc.update("update config set valor = 'NINGUNO' where clave = 'IMPUESTO_TIPO'");
        jdbc.update("update config set valor = '0' where clave = 'IMPUESTO_TARIFA'");
        jdbc.update("update producto set tarifa_impuesto = null");
        jdbc.update("update producto set sin_inventario = false");
        jdbc.update("update config set valor = '' where clave = 'PERFIL'");
    }

    protected long idDe(String sabor) {
        return jdbc.queryForObject("select id from producto where sabor = ?", Long.class, sabor);
    }

    protected int stockDe(String sabor) {
        return jdbc.queryForObject("select stock from producto where sabor = ?", Integer.class, sabor);
    }

    protected void ponerStock(String sabor, int stock) {
        jdbc.update("update producto set stock = ? where sabor = ?", stock, sabor);
    }

    protected int contar(String tabla) {
        return jdbc.queryForObject("select count(*) from " + tabla, Integer.class);
    }
}
