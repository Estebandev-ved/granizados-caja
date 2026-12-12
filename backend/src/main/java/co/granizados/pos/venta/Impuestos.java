package co.granizados.pos.venta;

import java.util.Map;

/**
 * Impuestos de la venta (IVA o impuesto al consumo). Los precios de la caja ya incluyen el impuesto, así que aquí solo se
 * calcula cuánto de lo cobrado es impuesto. No factura nada: eso lo hace el sistema de facturación del negocio.
 */
public final class Impuestos {

    public static final String TIPO = "IMPUESTO_TIPO";
    public static final String TARIFA = "IMPUESTO_TARIFA";
    public static final int MAX_TARIFA = 30;

    private Impuestos() {
    }

    /** Tarifa en % que lleva un producto: 0 si el negocio no cobra impuestos (ahí se ignora la del producto). */
    public static int tarifaDe(Map<String, String> config, Integer delProducto) {
        String tipo = config.getOrDefault(TIPO, "NINGUNO").trim();
        if (!tipo.equals("IVA") && !tipo.equals("CONSUMO")) return 0;
        int tarifa = delProducto != null ? delProducto : leer(config.get(TARIFA));
        return Math.max(0, Math.min(MAX_TARIFA, tarifa));
    }

    /** Del total cobrado de una línea (impuesto incluido), cuánto es impuesto por unidad, en pesos enteros. */
    public static long porUnidad(long total, int cantidad, int tarifa) {
        if (total <= 0 || cantidad <= 0 || tarifa <= 0) return 0;
        // Si todas valen lo mismo se calcula sobre una (como saldría en el tiquete); con promo se reparte el total
        if (total % cantidad == 0) return impuestoDe(total / cantidad, tarifa);
        return (impuestoDe(total, tarifa) + cantidad / 2) / cantidad;
    }

    /** De un valor con impuesto incluido, cuánto es impuesto (redondeado al peso). */
    private static long impuestoDe(long conImpuesto, int tarifa) {
        long base = (conImpuesto * 100 + (100 + tarifa) / 2) / (100 + tarifa);
        return conImpuesto - base;
    }

    private static int leer(String texto) {
        try {
            return texto == null ? 0 : Integer.parseInt(texto.trim());
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}
