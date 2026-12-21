package co.granizados.pos.ajustes;

import co.granizados.pos.comun.NoEncontradoException;
import co.granizados.pos.equipo.Escalones;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AjustesService {

    public static final String PROVEEDOR_WHATSAPP = "PROVEEDOR_WHATSAPP";
    public static final String DIAS_COBERTURA = "DIAS_COBERTURA";
    public static final String DIAS_HISTORIAL = "DIAS_HISTORIAL";
    public static final String META_DIARIA = "META_DIARIA";
    public static final String NOMBRE = "NOMBRE";

    /** Los que lleva la app por dentro (no son ajustes del dueño): no salen en la lista ni se editan desde la API. */
    public static final java.util.Set<String> INTERNAS = java.util.Set.of("SESIONES_DESDE", "SESIONES_DESDE_EQUIPO");

    public record ParamDto(String clave, String valor, String nota) {
    }

    private final ConfigParamRepository repo;

    public AjustesService(ConfigParamRepository repo) {
        this.repo = repo;
    }

    @Transactional(readOnly = true)
    public List<ParamDto> todos() {
        return repo.findAll(Sort.by("clave")).stream()
                .filter(p -> !INTERNAS.contains(p.getClave()))
                .map(p -> new ParamDto(p.getClave(), p.getValor(), p.getNota())).toList();
    }

    @Transactional(readOnly = true)
    public Map<String, String> mapa() {
        return repo.findAll().stream().collect(Collectors.toMap(ConfigParam::getClave, ConfigParam::getValor));
    }

    @Transactional
    public ParamDto actualizar(String clave, String valor) {
        if (INTERNAS.contains(clave)) throw new NoEncontradoException("No existe el ajuste " + clave);
        ConfigParam p = repo.findByClave(clave).orElseThrow(() -> new NoEncontradoException("No existe el ajuste " + clave));
        p.setValor(validar(clave, valor == null ? "" : valor.trim()));
        return new ParamDto(p.getClave(), p.getValor(), p.getNota());
    }

    /** Guarda un valor interno de la app, creándolo si todavía no existe (solo cuando alguien lo usa de verdad). */
    @Transactional
    public void ponerInterno(String clave, String valor, String nota) {
        if (!INTERNAS.contains(clave)) throw new IllegalArgumentException("No es un valor interno: " + clave);
        ConfigParam p = repo.findByClave(clave).orElse(null);
        if (p == null) repo.save(new ConfigParam(clave, valor, nota));
        else p.setValor(valor);
    }

    public static int entero(Map<String, String> cfg, String clave, int porDefecto) {
        try {
            int n = Integer.parseInt(cfg.getOrDefault(clave, "").trim());
            return n > 0 ? n : porDefecto;
        } catch (NumberFormatException e) {
            return porDefecto;
        }
    }

    private static String validar(String clave, String valor) {
        switch (clave) {
            case PROVEEDOR_WHATSAPP -> {
                String digitos = valor.replaceAll("\\D", "");
                if (!digitos.isEmpty() && (digitos.length() < 10 || digitos.length() > 15)) {
                    throw new IllegalArgumentException("El WhatsApp debe ir con indicativo, ej: 573001234567");
                }
                return digitos;
            }
            case DIAS_COBERTURA, DIAS_HISTORIAL -> {
                if (!valor.matches("\\d{1,3}") || Integer.parseInt(valor) < 1) {
                    throw new IllegalArgumentException(clave + " debe ser un número de días mayor a 0");
                }
                return valor;
            }
            case "PREMIOS_ESCALONES" -> {
                return Escalones.validar(valor.replace(" ", ""));
            }
            case "META_EQUIPO", "PREMIO_EQUIPO", "GRANIZADOS_GRATIS", "PREMIO_REBAJA_PROMO", "COMISION_NORMAL", "COMISION_CREMOSO", "COMISION_GRANDE", "COMISION_CERVEZA", "COMISION_PROMO", "CAJA_BASE" -> {
                if (!valor.matches("\\d{1,7}")) {
                    throw new IllegalArgumentException(clave + " es un número sin decimales ni letras. 0 la apaga");
                }
                return valor;
            }
            case "BONOS_AUTO" -> {
                if (!valor.equals("0") && !valor.equals("1")) throw new IllegalArgumentException("BONOS_AUTO es 0 (a mano) o 1 (automáticos)");
                return valor;
            }
            case "BONOS_PARTE" -> {
                if (!valor.matches("\\d{1,2}") || Integer.parseInt(valor) < 10 || Integer.parseInt(valor) > 45) {
                    throw new IllegalArgumentException("La parte del trabajador va de 10 % a 45 %: a ti siempre te queda el 55 % o más");
                }
                return valor;
            }
            case "IMPUESTO_TIPO" -> {
                if (!valor.equals("NINGUNO") && !valor.equals("IVA") && !valor.equals("CONSUMO")) {
                    throw new IllegalArgumentException("El impuesto es NINGUNO, IVA o CONSUMO");
                }
                return valor;
            }
            case "IMPUESTO_TARIFA" -> {
                if (!valor.matches("\\d{1,2}") || Integer.parseInt(valor) > 30) {
                    throw new IllegalArgumentException("El impuesto es un porcentaje entero de 0 a 30");
                }
                return valor;
            }
            case "CALLE_ACTIVO" -> {
                if (!valor.equals("0") && !valor.equals("1")) throw new IllegalArgumentException("CALLE_ACTIVO es 0 (apagado) o 1 (prendido)");
                return valor;
            }
            case "CALLE_PRECIO_NORMAL", "CALLE_PRECIO_CREMOSO", "CALLE_PRECIO_GRANDE", "CALLE_PRECIO_CERVEZA",
                 "CALLE_COM_NORMAL", "CALLE_COM_CREMOSO", "CALLE_COM_GRANDE", "CALLE_COM_CERVEZA", "CALLE_COM_COMBO",
                 "CALLE_PASAJE", "CALLE_PASAJE_DUENO", "CALLE_MINIMO_PASAJE", "CALLE_BUENO", "CALLE_REGULAR" -> {
                if (!valor.matches("\\d{1,7}")) {
                    throw new IllegalArgumentException(clave + " es un número sin decimales ni letras. 0 usa el de siempre");
                }
                return valor;
            }
            case "PERFIL" -> {
                // El perfil del negocio (JSON): con las mesas y los medios de pago ya no cabe en 500
                if (valor.length() > 1500) throw new IllegalArgumentException("El perfil es muy largo: quita algún nombre");
                return valor;
            }
            case "PROMO" -> {
                // La lista de promos (hasta 8, en JSON) que arma Ajustes → Promoción
                if (valor.length() > 2000) throw new IllegalArgumentException("Son demasiadas promociones");
                return valor;
            }
            case META_DIARIA -> {
                if (!valor.matches("\\d{1,10}")) {
                    throw new IllegalArgumentException("La meta es un monto en pesos, sin decimales ni letras. 0 la apaga");
                }
                return valor;
            }
            default -> {
                if (valor.length() > 500) throw new IllegalArgumentException("Muy largo");
                return valor;
            }
        }
    }
}
