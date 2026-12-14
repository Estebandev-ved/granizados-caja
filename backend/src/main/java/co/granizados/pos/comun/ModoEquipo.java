package co.granizados.pos.comun;

import java.util.regex.Pattern;

/**
 * Cómo trabaja el equipo del negocio, según su perfil (ajuste PERFIL): con comisión (cada quien saca su carga y gana
 * por lo que vende) o de caja (`"comision":false`): reciben la plata en el local, venden del inventario de la casa y
 * no hay comisiones, premios, carga ni descuentos. Sin perfil, con comisión: así funcionaban los negocios de antes.
 */
public final class ModoEquipo {

    private static final Pattern SIN_COMISION = Pattern.compile("\"comision\"\\s*:\\s*false");

    private ModoEquipo() {
    }

    public static boolean deCaja(String perfil) {
        return perfil != null && SIN_COMISION.matcher(perfil).find();
    }
}
