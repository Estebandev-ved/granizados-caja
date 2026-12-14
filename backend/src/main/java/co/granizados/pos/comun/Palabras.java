package co.granizados.pos.comun;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * El «granizado» y el «sabor» de los textos del servidor, en la palabra del negocio. Los rubros de granizados (y los
 * negocios de antes, sin perfil) quedan igual; los de servicios leen «servicio» y los demás «producto», como en la
 * app (`conPalabra` en perfil.ts).
 */
public final class Palabras {

    private static final Pattern RUBRO = Pattern.compile("\"rubro\"\\s*:\\s*\"(\\w+)\"");
    private static final Pattern PALABRA = Pattern.compile("\\b(granizado|sabor)(es|s)?\\b", Pattern.CASE_INSENSITIVE);

    private Palabras() {
    }

    /** ¿El negocio vende granizados? Sin perfil guardado, sí: así se veían antes. */
    public static boolean deGranizados(String perfil) {
        if (perfil == null || perfil.isBlank()) return true;
        Matcher m = RUBRO.matcher(perfil);
        return !m.find() || m.group(1).equals("granizados");
    }

    /** ¿Vende servicios (uñas, peluquería)? Allí no se carga ni se cuenta nada. */
    public static boolean deServicios(String perfil) {
        if (perfil == null) return false;
        Matcher m = RUBRO.matcher(perfil);
        return m.find() && m.group(1).equals("belleza");
    }

    /** No pasar por aquí lo que escribe el dueño (nombres de productos, del negocio…). */
    public static String neutral(String perfil, String texto) {
        if (deGranizados(perfil)) return texto;
        String una = deServicios(perfil) ? "servicio" : "producto";
        return PALABRA.matcher(texto).replaceAll(r -> {
            String nueva = r.group(2) == null ? una : una + "s";
            return Character.isUpperCase(r.group().charAt(0)) ? Character.toUpperCase(nueva.charAt(0)) + nueva.substring(1) : nueva;
        });
    }
}
