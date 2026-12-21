package co.granizados.pos.venta;

import co.granizados.pos.calle.CalleConfig;
import co.granizados.pos.comun.AppProperties;
import co.granizados.pos.comun.NoEncontradoException;
import co.granizados.pos.comun.Pesos;
import co.granizados.pos.equipo.AvisoEquipo;
import co.granizados.pos.equipo.EquipoService;
import co.granizados.pos.equipo.Vendedor;
import co.granizados.pos.equipo.VendedorRepository;
import co.granizados.pos.equipo.Sesion;
import co.granizados.pos.fiado.Deuda;
import co.granizados.pos.fiado.DeudaRepository;
import co.granizados.pos.negocio.TenantContext;
import co.granizados.pos.ajustes.AjustesService;
import co.granizados.pos.producto.Producto;
import co.granizados.pos.producto.ProductoRepository;
import co.granizados.pos.producto.TipoProducto;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class VentaService {

    public record NuevaVenta(
            @NotBlank @Size(max = 64) String clientUid,
            @NotNull Long productoId,
            @NotNull MetodoPago metodo,
            @Min(1) @Max(99) int cantidad,
            Instant creadaEn,
            @Min(0) Long total,
            /** Solo para FIADO: quién debe y su celular (opcional, para recordarle por WhatsApp). */
            @Size(max = 60) String cliente,
            @Size(max = 20) String telefono,
            /** Solo para MIXTO: cuánto de lo cobrado se pagó en efectivo (el resto fue por Nequi). */
            @Min(0) Long efectivo,
            /** Si se vendió en una salida a la calle: su uid. Con el plan de la calle prendido, cobra el precio y la comisión de la calle. */
            @Size(max = 64) String salidaUid,
            /** Solo NEQUI: otro medio de pago (Daviplata, tarjeta…); la plata entra igual a la cuenta del negocio. */
            @Size(max = 20) String medio,
            /** Si el negocio atiende en mesas: en cuál se vendió (las ventas de una misma cuenta comparten mesa y hora). */
            @Size(max = 20) String mesa) {

        public NuevaVenta(String clientUid, Long productoId, MetodoPago metodo, int cantidad, Instant creadaEn, Long total,
                          String cliente, String telefono, Long efectivo, String salidaUid, String medio) {
            this(clientUid, productoId, metodo, cantidad, creadaEn, total, cliente, telefono, efectivo, salidaUid, medio, null);
        }

        public NuevaVenta(String clientUid, Long productoId, MetodoPago metodo, int cantidad, Instant creadaEn, Long total,
                          String cliente, String telefono, Long efectivo, String salidaUid) {
            this(clientUid, productoId, metodo, cantidad, creadaEn, total, cliente, telefono, efectivo, salidaUid, null, null);
        }

        public NuevaVenta(String clientUid, Long productoId, MetodoPago metodo, int cantidad, Instant creadaEn, Long total,
                          String cliente, String telefono, Long efectivo) {
            this(clientUid, productoId, metodo, cantidad, creadaEn, total, cliente, telefono, efectivo, null);
        }

        public NuevaVenta(String clientUid, Long productoId, MetodoPago metodo, int cantidad, Instant creadaEn, Long total,
                          String cliente, String telefono) {
            this(clientUid, productoId, metodo, cantidad, creadaEn, total, cliente, telefono, null, null);
        }

        public NuevaVenta(String clientUid, Long productoId, MetodoPago metodo, int cantidad, Instant creadaEn, Long total) {
            this(clientUid, productoId, metodo, cantidad, creadaEn, total, null, null, null);
        }

        public NuevaVenta(String clientUid, Long productoId, MetodoPago metodo, int cantidad) {
            this(clientUid, productoId, metodo, cantidad, null, null);
        }

        public NuevaVenta(String clientUid, Long productoId, MetodoPago metodo, int cantidad, Instant creadaEn) {
            this(clientUid, productoId, metodo, cantidad, creadaEn, null);
        }
    }

    /** Cuánto atrás se acepta la hora que manda el celular (ventas que se hicieron sin señal). */
    static final Duration MAX_ATRASO = Duration.ofDays(3);

    public enum Resultado { REGISTRADA, REPETIDA }

    /** Un sabor del CSV que no encaja con ningún producto (fila humana 1-based, con encabezado). */
    public record ErrorImportacion(int fila, String motivo) {
    }

    public record ImportarResultado(int importadas, int repetidas, List<ErrorImportacion> errores) {
    }

    /** Sabores que en el histórico venían con un nombre distinto al del catálogo actual. */
    private static final Map<String, String> ALIAS_SABOR = Map.of("crema de wisky", "crema de whisky");

    private final VentaRepository ventas;
    private final DeudaRepository deudas;
    private final ProductoRepository productos;
    private final ApplicationEventPublisher eventos;
    private final EquipoService equipo;
    private final VentaBorradaRepository borradas;
    private final VendedorRepository vendedores;
    private final AjustesService ajustes;
    private final Clock clock;
    private final ZoneId zona;

    public VentaService(VentaRepository ventas, DeudaRepository deudas, ProductoRepository productos,
                        ApplicationEventPublisher eventos, Clock clock, AppProperties props, EquipoService equipo,
                        VentaBorradaRepository borradas, VendedorRepository vendedores, AjustesService ajustes) {
        this.ajustes = ajustes;
        this.borradas = borradas;
        this.vendedores = vendedores;
        this.ventas = ventas;
        this.deudas = deudas;
        this.productos = productos;
        this.eventos = eventos;
        this.equipo = equipo;
        this.clock = clock;
        this.zona = props.zoneId();
    }

    /**
     * Registra la venta y descuenta el stock en la misma transacción.
     * Si el clientUid ya existe no hace nada: el celular puede reintentar sin miedo a duplicar.
     */
    @Transactional
    public Resultado registrar(NuevaVenta v) {
        if (ventas.existsByClientUid(v.clientUid())) return Resultado.REPETIDA;

        Producto p = productos.findById(v.productoId())
                .orElseThrow(() -> new NoEncontradoException("Producto no encontrado: " + v.productoId()));
        String nombre = p.nombre();
        int minimo = p.getStockMinimo();

        // En una salida a la calle con el plan prendido: precio y comisión de la calle (si el dueño los puso)
        boolean conSalida = v.salidaUid() != null && !v.salidaUid().isBlank();
        CalleConfig calle = conSalida ? equipo.calle() : null;
        boolean enCalle = calle != null && calle.activo();
        long precioLista = enCalle ? calle.precio(p.getTipo(), p.getPrecio()) : p.getPrecio();
        long normal = precioLista * v.cantidad();
        boolean regalo = v.metodo() == MetodoPago.REGALO;
        // El trabajador se lo toma él: no entra plata, y lo que pase de los gratis del día se le descuenta de su pago
        boolean consumo = v.metodo() == MetodoPago.CONSUMO;
        // promo: solo puede bajar el precio; un regalo no cobra nada
        long cobrado = regalo || consumo ? 0 : v.total() == null ? normal : Math.min(v.total(), normal);
        Instant cuando = cuando(v.creadaEn());
        Venta venta = consumo
                ? new Venta(v.clientUid(), p, v.cantidad(), v.metodo(), cuando).consumo() // conserva el precio de lista
                : new Venta(v.clientUid(), p, v.cantidad(), v.metodo(), cuando, cobrado);
        if (v.metodo() == MetodoPago.MIXTO) {
            // Con varios sabores en un combo el efectivo se reparte por línea: una puede quedar toda en un solo método
            if (v.efectivo() == null || v.efectivo() > cobrado) {
                throw new IllegalArgumentException("En el pago mixto el efectivo no puede ser más que lo cobrado");
            }
            venta.mixto(v.efectivo());
        }
        // Una venta en promoción (se cobró menos que precio × cantidad) paga la tarifa de promo y baja los premios del día
        boolean enPromo = !regalo && !consumo && venta.getTotal() < normal;
        venta.enPromo(enPromo);
        // Logo y pitillo no los cobra el proveedor, pero sí cuestan: entran al costo de cada granizado (no a la cerveza)
        Map<String, String> cfg = ajustes.mapa();
        if (p.getTipo() != TipoProducto.CERVEZA) {
            venta.conCostoExtra(AjustesService.entero(cfg, "COSTO_EMPAQUE", 0));
        }
        // IVA o consumo: va incluido en el precio; se saca de lo cobrado para que no cuente como ganancia
        venta.conImpuesto(Impuestos.porUnidad(venta.getTotal(), v.cantidad(), Impuestos.tarifaDe(cfg, p.getTarifaImpuesto())));
        Long vendedor = Sesion.vendedorId();
        if (v.metodo() == MetodoPago.FALTANTE) throw new IllegalArgumentException("Los faltantes se anotan en Equipo");
        if (consumo && vendedor == null) {
            throw new IllegalArgumentException("Eso lo anota el trabajador desde su celular. Si es tuyo, usa Regalo");
        }
        if (consumo && equipo.deCaja()) {
            throw new IllegalArgumentException("En tu negocio eso no aplica: pídele al dueño que lo anote como regalo");
        }
        if (vendedor != null) {
            if (v.metodo() == MetodoPago.FIADO) throw new IllegalArgumentException("Los trabajadores no pueden fiar");
            if (regalo) throw new IllegalArgumentException("Los trabajadores no pueden regalar");
            venta.porVendedor(vendedor);
            if (equipo.deCaja()) {
                venta.conComision(0L); // cajero: no gana por venta, ni con el porcentaje
            } else if (!consumo) {
                venta.conComision(enCalle ? equipo.comisionEnCalle(calle, p.getTipo(), enPromo)
                        : equipo.comisionPorGranizado(p.getTipo(), enPromo));
            }
        }
        if (conSalida) venta.enSalida(v.salidaUid().trim());
        // Otro medio de pago (Daviplata, tarjeta…): se anota como Nequi y solo cambia el nombre que se ve en los reportes
        if (v.metodo() == MetodoPago.NEQUI && v.medio() != null && !v.medio().isBlank()) {
            venta.conMedio(v.medio().trim().replaceAll("\\s+", " "));
        }
        // Mesa donde se vendió (si el negocio atiende en mesas): sin tildes raras ni espacios de más, para que no se parta en dos
        if (v.mesa() != null && !v.mesa().isBlank()) {
            venta.enMesa(v.mesa().trim().replaceAll("\\s+", " "));
        }
        ventas.saveAndFlush(venta);
        if (v.metodo() == MetodoPago.FIADO) {
            if (v.cliente() == null || v.cliente().isBlank()) throw new IllegalArgumentException("Falta el nombre de quien debe");
            String nombreCliente = v.cliente().trim();
            String tel = v.telefono() == null ? "" : v.telefono().replaceAll("\\D", "");
            // Si no lo escribieron, se usa el que ya se guardó para ese mismo nombre
            if (tel.isEmpty()) {
                tel = deudas.findFirstByClienteIgnoreCaseAndTelefonoIsNotNullOrderByIdDesc(nombreCliente)
                        .map(Deuda::getTelefono).orElse("");
            }
            deudas.save(new Deuda(v.clientUid(), nombreCliente, tel.isEmpty() ? null : tel, cobrado,
                    v.cantidad() + " " + nombre, cuando));
        }
        // Lo que se prepara al momento no se cuenta: ni baja el inventario ni avisa que queda poco
        if (!p.isSinInventario()) {
            productos.sumarStock(p.getId(), -v.cantidad());
            int despues = productos.stockActual(p.getId()).orElseThrow();
            int antes = despues + v.cantidad();
            if (antes > minimo && despues <= minimo) {
                eventos.publishEvent(new StockBajo(TenantContext.actual(), p.getId(), nombre, despues, minimo));
            }
        }
        if (consumo) equipo.anotarConsumo(vendedor, venta, nombre);
        if (vendedor != null) equipo.revisarPocos(vendedor, p.getId(), nombre, v.cantidad());
        return Resultado.REGISTRADA;
    }

    /**
     * Hora de la venta: la del celular si es creíble (la venta pudo quedar en cola sin señal),
     * si no la del servidor. Así el cierre del día cuenta cada venta en el día en que se hizo.
     */
    private Instant cuando(Instant delCelular) {
        Instant ahora = clock.instant();
        if (delCelular == null || delCelular.isAfter(ahora.plus(Duration.ofMinutes(5)))
                || delCelular.isBefore(ahora.minus(MAX_ATRASO))) {
            return ahora;
        }
        return delCelular;
    }

    /** Borra una venta puntual y devuelve las unidades al stock. */
    @Transactional
    public void deshacer(String clientUid) {
        Venta v = ventas.findByClientUid(clientUid)
                .orElseThrow(() -> new NoEncontradoException("Venta no encontrada: " + clientUid));
        // Un trabajador solo puede deshacer lo suyo
        Long vendedor = Sesion.vendedorId();
        if (vendedor != null && !vendedor.equals(v.getVendedorId())) {
            throw new NoEncontradoException("Venta no encontrada: " + clientUid);
        }
        if (vendedor != null && v.esFaltante()) throw new IllegalArgumentException("Eso lo anotó el dueño: habla con él");
        deudas.findByVentaUid(clientUid).ifPresent(d -> {
            if (d.estaPagada()) throw new IllegalArgumentException("Ese fiado ya se cobró, no se puede deshacer");
            deudas.delete(d);
        });
        Long productoId = v.getProducto().getId();
        boolean contado = !v.getProducto().isSinInventario();
        int cantidad = v.getCantidad();
        boolean eraConsumo = v.esConsumo();
        Long quien = v.getVendedorId();
        LocalDate dia = v.getCreadaEn().atZone(zona).toLocalDate();
        // Queda constancia de lo borrado: una venta cobrada y después borrada no desaparece sin dejar huella
        Instant ahora = clock.instant();
        borradas.save(new VentaBorrada(v, vendedor, ahora));
        if (vendedor != null) avisarBorrada(v, vendedor, ahora);
        ventas.delete(v);
        ventas.flush();
        if (contado) productos.sumarStock(productoId, cantidad);
        // Si borró el que le salía gratis, el siguiente que se tomó ese día pasa a ser el gratis
        if (eraConsumo && quien != null) equipo.recalcularConsumos(quien, dia);
    }

    /** Una venta borrada como la ve el dueño. `deQuien` y `borro` dicen "Tú" cuando fue el dueño. */
    public record Borrada(String ventaUid, String deQuien, String borro, boolean borroTrabajador, String sabor, int cantidad,
                          long total, String metodo, Instant vendidaEn, Instant borradaEn) {
    }

    /** Las ventas borradas entre dos días de Bogotá (ambos incluidos), lo más nuevo primero. */
    @Transactional(readOnly = true)
    public List<Borrada> borradas(LocalDate desde, LocalDate hasta) {
        if (hasta.isBefore(desde)) throw new IllegalArgumentException("El rango está al revés");
        Map<Long, String> nombres = new HashMap<>();
        for (Vendedor x : vendedores.findAll()) nombres.put(x.getId(), x.getNombre());
        return borradas.findByBorradaEnGreaterThanEqualAndBorradaEnLessThanOrderByBorradaEnDescIdDesc(
                        desde.atStartOfDay(zona).toInstant(), hasta.plusDays(1).atStartOfDay(zona).toInstant()).stream()
                .map(b -> new Borrada(b.getVentaUid(),
                        b.getVendedorId() == null ? "Tú" : nombres.getOrDefault(b.getVendedorId(), "Trabajador"),
                        b.getBorroVendedorId() == null ? "Tú" : nombres.getOrDefault(b.getBorroVendedorId(), "Trabajador"),
                        b.getBorroVendedorId() != null, b.getSabor(), b.getCantidad(), b.getTotal(), b.getMetodo(),
                        b.getVendidaEn(), b.getBorradaEn()))
                .toList();
    }

    /** Cuando un trabajador borra una venta, el dueño se entera por Telegram (con cuántas lleva borradas hoy). */
    private void avisarBorrada(Venta v, Long vendedor, Instant ahora) {
        String quien = vendedores.findById(vendedor).map(Vendedor::getNombre).orElse("Un trabajador");
        Instant inicioDia = LocalDate.ofInstant(ahora, zona).atStartOfDay(zona).toInstant();
        long hoy = borradas.countByBorroVendedorIdAndBorradaEnGreaterThanEqual(vendedor, inicioDia);
        var hora = java.time.format.DateTimeFormatter.ofPattern("h:mm a", java.util.Locale.US);
        String metodo = switch (v.getMetodo()) {
            case EFECTIVO -> "en efectivo";
            case NEQUI -> "por Nequi";
            case MIXTO -> "mitad efectivo y mitad Nequi";
            case CONSUMO -> "(se la había tomado él)";
            default -> v.getMetodo().name().toLowerCase(java.util.Locale.ROOT);
        };
        String texto = quien + " borró " + v.getCantidad() + " " + v.getProducto().nombre() + " de " + Pesos.formato(v.getTotal())
                + " " + metodo + ".\nLa había anotado a las " + hora.format(v.getCreadaEn().atZone(zona))
                + " y la borró a las " + hora.format(ahora.atZone(zona)) + "."
                + (hoy > 1 ? "\nYa van " + hoy + " ventas borradas hoy." : "")
                + "\nSi no te cuadra, pregúntale. Lo ves en Reportes → Ventas borradas.";
        eventos.publishEvent(new AvisoEquipo(TenantContext.actual(), "🗑️ Borraron una venta", texto));
    }

    /**
     * Importa ventas históricas de un CSV (fecha;sabor;cantidad;precioUnitario[;metodo], separadas por ';',
     * con encabezado). No toca el stock: son ventas que ya pasaron en el sistema anterior.
     * El costo se congela con el costo actual del producto, porque el histórico no lo traía por venta.
     * Cada fila es idempotente: un mismo CSV se puede volver a subir sin duplicar.
     */
    @Transactional
    public ImportarResultado importarCsv(String csv) {
        Map<String, Producto> porSabor = new HashMap<>();
        for (Producto p : productos.findAll()) porSabor.put(normalizar(p.getSabor()), p);

        String[] lineas = csv.split("\r?\n");
        int importadas = 0, repetidas = 0;
        List<ErrorImportacion> errores = new ArrayList<>();

        for (int i = 1; i < lineas.length; i++) {
            String linea = lineas[i].trim();
            int fila = i + 1;
            if (linea.isEmpty()) continue;

            String[] col = linea.split(";", -1);
            if (col.length < 4) {
                errores.add(new ErrorImportacion(fila, "Faltan columnas: se esperan al menos fecha;producto;cantidad;precioUnitario"));
                continue;
            }
            try {
                LocalDate fecha = LocalDate.parse(col[0].trim());
                String saborTexto = col[1].trim();
                int cantidad = Integer.parseInt(col[2].trim());
                long precioUnitario = Long.parseLong(col[3].trim());
                MetodoPago metodo = col.length > 4 && !col[4].isBlank()
                        ? MetodoPago.valueOf(col[4].trim().toUpperCase())
                        : MetodoPago.EFECTIVO;

                String clave = normalizar(saborTexto);
                clave = ALIAS_SABOR.getOrDefault(clave, clave);
                Producto p = porSabor.get(clave);
                if (p == null) {
                    errores.add(new ErrorImportacion(fila, "Producto no encontrado en el catálogo: " + saborTexto));
                    continue;
                }

                String clientUid = "import-" + UUID.nameUUIDFromBytes(linea.getBytes(StandardCharsets.UTF_8));
                if (ventas.existsByClientUid(clientUid)) {
                    repetidas++;
                    continue;
                }

                Instant creadaEn = fecha.atTime(12, 0).atZone(zona).toInstant();
                ventas.save(new Venta(clientUid, p, cantidad, precioUnitario, p.getCosto(), metodo, creadaEn));
                importadas++;
            } catch (Exception e) {
                errores.add(new ErrorImportacion(fila, "Fila inválida: " + e.getMessage()));
            }
        }
        return new ImportarResultado(importadas, repetidas, errores);
    }

    /** Sin tildes, en minúsculas y sin espacios de sobra, para que "Four loko" case el con "Four Loko". */
    private String normalizar(String s) {
        String sinAcentos = Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return sinAcentos.toLowerCase().trim().replaceAll("\\s+", " ");
    }
}
