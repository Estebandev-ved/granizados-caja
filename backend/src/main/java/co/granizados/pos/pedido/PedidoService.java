package co.granizados.pos.pedido;

import co.granizados.pos.ajustes.AjustesService;
import co.granizados.pos.comun.NoEncontradoException;
import co.granizados.pos.inventario.InventarioService;
import co.granizados.pos.inventario.TipoMovimiento;
import co.granizados.pos.plata.LugarPlata;
import co.granizados.pos.plata.PlataService;
import co.granizados.pos.producto.Producto;
import co.granizados.pos.producto.ProductoRepository;
import co.granizados.pos.venta.VentaRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Pedido al proveedor.
 *   Sugerido: solo se pide lo que se está vendiendo. Un sabor sin ventas en el historial no se pide, ni
 *             siquiera para llegar al stock mínimo.
 *             ritmo    = promedio de la ventana (DIAS_HISTORIAL) y de los últimos DIAS_RECIENTES, este con doble peso
 *                        (lo que se vendió esta semana manda sobre lo de hace dos)
 *             objetivo = max(ceil(ritmo × DIAS_COBERTURA), stock mínimo)
 *             pedir    = max(0, objetivo − stock)
 *   Enviado:  queda registrado con su estado para saber si ya llegó.
 */
@Service
public class PedidoService {

    /** `pedir` es lo que se recomienda; `ideal` es lo que pediría sin límite de plata. */
    public record Item(Long productoId, String sabor, int pedir, double promedioDia, long costo, int ideal) {
    }

    public record Linea(Long productoId, String sabor, int cantidad) {
    }

    /** `presupuesto` y `disponible` vienen null si no se pasó plata; `recortado` = la plata no alcanzó para lo ideal. */
    public record PedidoSugerido(List<Item> items, int total, long costoTotal, String mensaje, String link,
                                 boolean tieneProveedor, String resumen,
                                 Long presupuesto, Long disponible, boolean recortado, int dias) {
    }

    /** Lo que costaría pedir para `dias` días de venta. `alcanza`: cabe en la plata libre menos la reserva. */
    public record Opcion(int dias, int unidades, long costo, boolean alcanza) {
    }

    /** `libre` es null si todavía no has contado tu plata. `recomendado` es null si no hace falta pedir o no alcanza. */
    public record Recomendacion(Long libre, Long disponible, List<Opcion> opciones, Integer recomendado, String motivo) {
    }

    public record NuevoItem(@NotNull Long productoId, @Min(1) @Max(1000) int cantidad) {
    }

    public record Armar(@NotEmpty @Size(max = 50) List<@Valid NuevoItem> items) {
    }

    public record PedidoCreado(long id, String estado, int totalUnidades, long costoTotal, String mensaje, String link,
                               boolean tieneProveedor) {
    }

    public record ItemPedidoDto(Long productoId, String sabor, int pedida, int recibida) {
    }

    /**
     * `bono` = descuento del proveedor en pesos (ej. $50.000 de bono en un pedido de $290.000).
     * `pagado` = lo que de verdad se le pagó (bruto − bono); null si el pedido todavía no llegó.
     */
    public record PedidoDto(long id, String estado, Instant creadoEn, Instant recibidoEn,
                            int totalUnidades, long costoTotal, long bono, Long pagado,
                            List<ItemPedidoDto> items) {
    }

    public record ItemRecibido(@NotNull Long productoId, @Min(0) @Max(1000) int cantidad) {
    }

    /**
     * pagoLugar (opcional): de dónde salió la plata para pagarle al proveedor. Sin él se asume Nequi.
     * bono (opcional): descuento que hizo el proveedor en pesos. Null o 0 = sin descuento.
     */
    public record Recepcion(@NotBlank @Size(max = 64) String clientUid,
                            @NotEmpty @Size(max = 50) List<@Valid ItemRecibido> items,
                            LugarPlata pagoLugar,
                            @Min(0) @Max(100_000_000) Long bono) {
        public Recepcion(String clientUid, List<ItemRecibido> items) {
            this(clientUid, items, null, null);
        }
        public Recepcion(String clientUid, List<ItemRecibido> items, LugarPlata pagoLugar) {
            this(clientUid, items, pagoLugar, null);
        }
    }

    /** Ajuste del bono sobre un pedido ya recibido (acabas de acordarte del descuento). */
    public record AjusteBono(@Min(0) @Max(100_000_000) long bono) {
    }

    public enum EstadoRecepcion { REGISTRADA, REPETIDA }

    /** Lo que el celular ve en el banner: hay un pedido en camino. Trae los items para poder recibirlo sin señal. */
    public record PedidoEnCamino(Long id, int totalUnidades, List<ItemPedidoDto> items) {
    }

    /** De la plata que le pasas, este porcentaje se queda en caja y no se gasta en el pedido. */
    static final int RESERVA_PORCENTAJE = 20;

    /** Frecuencias de compra que se comparan en la recomendación. */
    static final int[] OPCIONES_DIAS = {4, 7, 10, 14};

    /** Tope de días de inventario que se puede pedir desde la pantalla. */
    static final int MAX_DIAS_COBERTURA = 30;

    /** Días que cuentan como "esta semana" y pesan doble en el ritmo de venta. */
    static final int DIAS_RECIENTES = 7;

    private static final long DIA_MS = Duration.ofDays(1).toMillis();

    private final ProductoRepository productos;
    private final VentaRepository ventas;
    private final AjustesService ajustes;
    private final PedidoProveedorRepository pedidos;
    private final InventarioService inventario;
    private final Clock clock;
    private final PlataService plata;

    public PedidoService(ProductoRepository productos, VentaRepository ventas, AjustesService ajustes,
                         PedidoProveedorRepository pedidos, InventarioService inventario, Clock clock,
                         PlataService plata) {
        this.plata = plata;
        this.productos = productos;
        this.ventas = ventas;
        this.ajustes = ajustes;
        this.pedidos = pedidos;
        this.inventario = inventario;
        this.clock = clock;
    }

    // ------------------------------------------------------------------ sugerido

    @Transactional(readOnly = true)
    public PedidoSugerido sugerido() {
        return sugerido(null, null);
    }

    public PedidoSugerido sugerido(Long presupuesto) {
        return sugerido(presupuesto, null);
    }

    /**
     * Con `presupuesto` (pesos que tienes para el pedido) reparte solo lo que alcanza dejando la reserva.
     * Sin él devuelve lo ideal, como siempre.
     */
    @Transactional(readOnly = true)
    public PedidoSugerido sugerido(Long presupuesto, Integer diasPedidos) {
        if (presupuesto != null && presupuesto < 0) throw new IllegalArgumentException("La plata no puede ser negativa");
        Map<String, String> cfg = ajustes.mapa();
        int diasHistorial = AjustesService.entero(cfg, AjustesService.DIAS_HISTORIAL, 14);
        // Los días que pides en pantalla mandan sobre los de Ajustes, solo para este cálculo
        int diasCobertura = diasPedidos != null && diasPedidos >= 1 && diasPedidos <= MAX_DIAS_COBERTURA
                ? diasPedidos : AjustesService.entero(cfg, AjustesService.DIAS_COBERTURA, 4);

        Instant ahora = clock.instant();
        Instant desde = ahora.minus(Duration.ofDays(diasHistorial));
        Map<Long, Long> vendidas = ventas.unidadesPorProductoDesde(desde).stream()
                .collect(Collectors.toMap(VentaRepository.UnidadesPorProducto::getProductoId,
                        VentaRepository.UnidadesPorProducto::getUnidades));
        // Si llevas menos días vendiendo que la ventana, divide por los días reales
        Instant primera = ventas.primeraDesde(desde).orElse(ahora);
        long diasMs = ahora.toEpochMilli() - primera.toEpochMilli();
        long dias = Math.max(1, Math.min(diasHistorial, (diasMs + DIA_MS - 1) / DIA_MS));

        // Lo vendido esta semana, con los días reales que lleva (máx. DIAS_RECIENTES)
        Instant desdeReciente = ahora.minus(Duration.ofDays(DIAS_RECIENTES));
        Map<Long, Long> recientes = ventas.unidadesPorProductoDesde(desdeReciente).stream()
                .collect(Collectors.toMap(VentaRepository.UnidadesPorProducto::getProductoId,
                        VentaRepository.UnidadesPorProducto::getUnidades));
        long diasRecientes = Math.max(1, Math.min(dias, DIAS_RECIENTES));

        List<Item> ideales = new ArrayList<>();
        List<Item> todos = new ArrayList<>();
        Map<Long, Producto> porId = new LinkedHashMap<>();
        for (Producto p : productos.findByActivoTrueOrderByOrdenAscIdAsc()) {
            if (p.isSinInventario()) continue; // se prepara al momento: no se le pide al proveedor por unidades
            Item i = item(p, vendidas.getOrDefault(p.getId(), 0L), dias,
                    recientes.getOrDefault(p.getId(), 0L), diasRecientes, diasCobertura);
            todos.add(i);
            if (i.ideal() > 0) {
                ideales.add(i);
                porId.put(p.getId(), p);
            }
        }

        Long disponible = null;
        List<Item> items = ideales;
        if (presupuesto != null) {
            disponible = presupuesto * (100 - RESERVA_PORCENTAJE) / 100;
            items = repartir(ideales, porId, disponible);
        }
        boolean recortado = items.stream().anyMatch(i -> i.pedir() < i.ideal());
        // Salen todos los sabores activos (también los que hoy no hace falta pedir) para poder subirlos a mano
        Map<Long, Item> sugeridos = items.stream().collect(Collectors.toMap(Item::productoId, i -> i));
        List<Item> mostrar = new ArrayList<>();
        for (Item i : todos) mostrar.add(sugeridos.getOrDefault(i.productoId(), i));
        mostrar.sort(Comparator.comparingInt(Item::pedir).reversed());

        List<Item> pedidos = mostrar.stream().filter(i -> i.pedir() > 0).toList();
        int total = pedidos.stream().mapToInt(Item::pedir).sum();
        long costoTotal = pedidos.stream().mapToLong(i -> (long) i.pedir() * i.costo()).sum();
        String lineas = pedidos.stream().map(i -> "• " + i.pedir() + " " + i.sabor()).collect(Collectors.joining("\n"));
        String mensaje = mensaje(pedidos.isEmpty() ? List.of()
                : pedidos.stream().map(i -> new Linea(i.productoId(), i.sabor(), i.pedir())).toList());
        String resumen = pedidos.isEmpty() ? "Todo con stock suficiente." : "Pedido sugerido:\n" + lineas;
        return new PedidoSugerido(mostrar, total, costoTotal, mensaje, link(mensaje), hayProveedor(), resumen,
                presupuesto, disponible, recortado, diasCobertura);
    }

    /**
     * Va dando una unidad a la vez hasta que se acaba la plata.
     * Primero al que está agotado (venta perdida), después al que tiene menos días de venta cubiertos.
     * Nunca pasa de lo ideal de cada sabor. Si a un sabor no le alcanza, lo intenta con los más baratos.
     */
    private static List<Item> repartir(List<Item> ideales, Map<Long, Producto> porId, long disponible) {
        Map<Long, Integer> dado = new LinkedHashMap<>();
        for (Item i : ideales) dado.put(i.productoId(), 0);
        long restante = disponible;

        while (true) {
            Item mejor = null;
            int tierMejor = 0;
            double cobMejor = 0;
            for (Item i : ideales) {
                int ya = dado.get(i.productoId());
                if (ya >= i.ideal() || i.costo() > restante) continue;
                Producto p = porId.get(i.productoId());
                int tenido = p.getStock() + ya;
                int tier = tenido == 0 ? 0 : 1;
                double cob = i.promedioDia() > 0 ? tenido / i.promedioDia() : 1e9;
                boolean gana = mejor == null || tier < tierMejor
                        || (tier == tierMejor && (cob < cobMejor
                        || (cob == cobMejor && i.promedioDia() > mejor.promedioDia())));
                if (gana) {
                    mejor = i;
                    tierMejor = tier;
                    cobMejor = cob;
                }
            }
            if (mejor == null) break;
            dado.merge(mejor.productoId(), 1, Integer::sum);
            restante -= mejor.costo();
        }

        List<Item> resultado = new ArrayList<>();
        for (Item i : ideales) {
            resultado.add(new Item(i.productoId(), i.sabor(), dado.get(i.productoId()), i.promedioDia(), i.costo(), i.ideal()));
        }
        return resultado;
    }

    /**
     * Compara comprar para 4, 7, 10 o 14 días con la plata libre (sin lo apartado en metas y sin la reserva).
     * Regla: una semana es lo ideal (menos viajes y no dejas mucha plata parada en inventario). Si no alcanza,
     * el pedido más largo que sí alcance; si ni el de 4 días alcanza, se pide lo que quepa.
     */
    @Transactional(readOnly = true)
    public Recomendacion recomendacion() {
        PlataService.Saldo saldo = plata.saldo();
        // Lo apartado «para pedidos» sí cuenta: esa plata es justo para comprar
        Long libre = saldo.contadoEn() == null ? null : saldo.paraComprar();
        Long disponible = libre == null ? null : Math.max(0, libre) * (100 - RESERVA_PORCENTAJE) / 100;

        List<Opcion> opciones = new ArrayList<>();
        for (int d : OPCIONES_DIAS) {
            PedidoSugerido p = sugerido(null, d);
            opciones.add(new Opcion(d, p.total(), p.costoTotal(), disponible == null || p.costoTotal() <= disponible));
        }
        Opcion semana = opciones.get(1);
        Opcion corta = opciones.get(0);

        if (semana.unidades() == 0) {
            return new Recomendacion(libre, disponible, opciones, null,
                    "Con lo que tienes en inventario no hace falta pedir para una semana.");
        }
        if (disponible == null) {
            return new Recomendacion(null, null, opciones, 7,
                    "Una semana es un buen ritmo: menos viajes y no dejas mucha plata parada. "
                            + "Cuenta tu plata en Hoy para saber si te alcanza.");
        }
        if (semana.alcanza()) {
            boolean mas = opciones.get(3).alcanza();
            return new Recomendacion(libre, disponible, opciones, 7,
                    "Te alcanza para una semana (" + pesos(semana.costo()) + ") y te sobran " + pesos(disponible - semana.costo())
                            + " de lo que puedes gastar. " + (mas
                            ? "También te alcanza para 14 días, pero dejarías más plata parada en inventario."
                            : "Más días de una vez ya te dejaría corto de plata."));
        }
        if (corta.alcanza()) {
            return new Recomendacion(libre, disponible, opciones, 4,
                    "Una semana cuesta " + pesos(semana.costo()) + " y puedes gastar " + pesos(disponible)
                            + ". Compra para 4 días (" + pesos(corta.costo()) + ") y repite en unos días.");
        }
        return new Recomendacion(libre, disponible, opciones, null,
                "Ni para 4 días alcanza (" + pesos(corta.costo()) + " y puedes gastar " + pesos(disponible)
                        + "). Arma el pedido con tu plata y prioriza lo que más vendes.");
    }

    private static String pesos(long n) {
        return "$" + java.text.NumberFormat.getIntegerInstance(java.util.Locale.of("es", "CO")).format(n);
    }

    /**
     * Cuentas con enteros, sin errores de redondeo de double.
     * ritmo/día = (2 × recientes/diasRec + vendidas/dias) / 3; se pide ceil(ritmo × cobertura) menos el stock.
     * Si no se vendió nada en la ventana no se pide: el stock mínimo solo aplica a lo que sí se vende.
     */
    private static Item item(Producto p, long vendidas, long dias, long recientes, long diasRec, int cobertura) {
        if (vendidas <= 0) return new Item(p.getId(), p.nombre(), 0, 0, p.getCosto(), 0);
        long porVentas = (cobertura * (2 * recientes * dias + vendidas * diasRec) + 3 * diasRec * dias - 1)
                / (3 * diasRec * dias);
        long objetivo = Math.max(porVentas, p.getStockMinimo());
        int pedir = (int) Math.max(0, objetivo - p.getStock());
        double promedio = Math.round((2.0 * recientes / diasRec + (double) vendidas / dias) / 3 * 10) / 10.0;
        return new Item(p.getId(), p.nombre(), pedir, promedio, p.getCosto(), pedir);
    }

    // ------------------------------------------------------------------ texto de WhatsApp

    /** El mensaje vale igual para el sugerido y para el pedido que ya se armó: una sola fuente. */
    @Transactional(readOnly = true)
    public String mensaje(List<Linea> lineas) {
        int total = lineas.stream().mapToInt(Linea::cantidad).sum();
        String texto = lineas.stream().map(l -> "• " + l.cantidad() + " " + l.sabor()).collect(Collectors.joining("\n"));
        String nombre = ajustes.mapa().getOrDefault(AjustesService.NOMBRE, "").trim();
        return ("Hola! Te hago el pedido de esta semana 🙌\n\n" + texto + "\n\nTotal: " + total
                + " unidades.\nGracias!" + (nombre.isEmpty() ? "" : " — " + nombre));
    }

    @Transactional(readOnly = true)
    public String link(String mensaje) {
        String telefono = ajustes.mapa().getOrDefault(AjustesService.PROVEEDOR_WHATSAPP, "").replaceAll("\\D", "");
        if (telefono.isEmpty()) return "";
        return "https://wa.me/" + telefono + "?text=" + URLEncoder.encode(mensaje, StandardCharsets.UTF_8)
                .replace("+", "%20");
    }

    private boolean hayProveedor() {
        return !link("").isEmpty();
    }

    // ------------------------------------------------------------------ pedidos con estado

    /** Crea el pedido con las cantidades que el usuario editó y devuelve el link de WhatsApp. */
    @Transactional
    public PedidoCreado crear(List<NuevoItem> items) {
        if (items.isEmpty()) throw new IllegalArgumentException("El pedido necesita al menos un producto");

        List<Linea> lineas = new ArrayList<>();
        Map<Long, Producto> porId = new LinkedHashMap<>();
        for (NuevoItem n : items) {
            Producto p = productos.findById(n.productoId())
                    .orElseThrow(() -> new NoEncontradoException("Producto no encontrado: " + n.productoId()));
            if (porId.putIfAbsent(p.getId(), p) != null) {
                throw new IllegalArgumentException("El producto " + p.nombre() + " está dos veces en el pedido");
            }
            lineas.add(new Linea(p.getId(), p.nombre(), n.cantidad()));
        }

        int total = lineas.stream().mapToInt(Linea::cantidad).sum();
        long costoTotal = lineas.stream().mapToLong(l -> l.cantidad() * porId.get(l.productoId()).getCosto()).sum();
        PedidoProveedor pedido = new PedidoProveedor(EstadoPedido.ENVIADO, total, clock.instant());
        for (Linea l : lineas) {
            pedido.agregarItem(new PedidoItem(porId.get(l.productoId()), l.cantidad()));
        }
        pedidos.saveAndFlush(pedido);

        String mensaje = mensaje(lineas);
        return new PedidoCreado(pedido.getId(), pedido.getEstado().name(), total, costoTotal, mensaje, link(mensaje),
                hayProveedor());
    }

    /** El que está en camino, si hay uno. Es lo que muestra el banner. */
    @Transactional(readOnly = true)
    public PedidoEnCamino enCamino() {
        return pedidos.findFirstByEstadoOrderByCreadoEnDescIdDesc(EstadoPedido.ENVIADO)
                .map(p -> new PedidoEnCamino(p.getId(), p.getTotalUnidades(), dto(p).items()))
                .orElse(null);
    }

    @Transactional(readOnly = true)
    public List<PedidoDto> listar(EstadoPedido estado) {
        List<PedidoProveedor> lista = estado == null ? pedidos.historial() : pedidos.porEstado(estado);
        return lista.stream().map(PedidoService::dto).toList();
    }

    /** Pedidos del periodo, para los reportes. */
    @Transactional(readOnly = true)
    public List<PedidoDto> listarEntre(Instant desde, Instant hasta) {
        return pedidos.entre(desde, hasta).stream().map(PedidoService::dto).toList();
    }

    private static PedidoDto dto(PedidoProveedor p) {
        List<ItemPedidoDto> items = p.getItems().stream()
                .map(i -> new ItemPedidoDto(i.getProducto().getId(), i.getProducto().nombre(),
                        i.getCantidadPedida(), i.getCantidadRecibida()))
                .toList();
        long costoTotal = p.getItems().stream()
                .mapToLong(i -> (long) i.getCantidadPedida() * i.getProducto().getCosto()).sum();
        // Pagado solo tiene sentido una vez el pedido llegó: antes todavía no se le paga nada
        Long pagado = p.getEstado() == EstadoPedido.RECIBIDO
                ? Math.max(0, bruto(p) - p.getBono())
                : null;
        return new PedidoDto(p.getId(), p.getEstado().name(), p.getCreadoEn(), p.getRecibidoEn(),
                p.getTotalUnidades(), costoTotal, p.getBono(), pagado, items);
    }

    /** Lo que le toca al proveedor por este pedido antes de aplicar el bono: lo que llegó, al costo de cada sabor. */
    private static long bruto(PedidoProveedor p) {
        return p.getItems().stream()
                .mapToLong(it -> (long) it.getCantidadRecibida() * it.getProducto().getCosto()).sum();
    }

    /**
     * "Llegó el pedido": anota lo que llegó y suma el stock, todo en una transacción.
     * Si el pedido ya estaba recibido no toca nada y responde REPETIDA (el celular puede reintentar sin miedo).
     */
    @Transactional
    public EstadoRecepcion recibir(Long pedidoId, Recepcion r) {
        PedidoProveedor pedido = pedidos.findParaActualizar(pedidoId)
                .orElseThrow(() -> new NoEncontradoException("Pedido no encontrado: " + pedidoId));
        if (pedido.getEstado() == EstadoPedido.RECIBIDO) return EstadoRecepcion.REPETIDA;
        if (pedido.getEstado() == EstadoPedido.CANCELADO) {
            throw new IllegalArgumentException("Ese pedido estaba cancelado, arma uno nuevo");
        }

        Map<Long, Integer> llegadas = new LinkedHashMap<>();
        for (ItemRecibido i : r.items()) llegadas.merge(i.productoId(), i.cantidad(), Integer::sum);

        pedido.setEstado(EstadoPedido.RECIBIDO);
        pedido.setRecibidoEn(clock.instant());
        pedido.setRecibidoUid(r.clientUid());
        for (PedidoItem it : pedido.getItems()) {
            it.setCantidadRecibida(llegadas.getOrDefault(it.getProducto().getId(), 0));
        }
        // El bono no puede pasar de lo que te costaría el pedido (si el proveedor te lo regala entero, el pago queda en 0)
        long brutoPedido = pedido.getItems().stream()
                .mapToLong(it -> (long) it.getCantidadRecibida() * it.getProducto().getCosto()).sum();
        long bono = r.bono() == null ? 0 : Math.max(0, Math.min(r.bono(), brutoPedido));
        pedido.setBono(bono);

        // Se guarda primero: inventario.sumarStock limpia la sesión y el pedido quedaría suelto
        pedidos.saveAndFlush(pedido);
        long aPagar = brutoPedido - bono;

        for (ItemRecibido i : r.items()) {
            if (i.cantidad() <= 0) continue;
            inventario.registrar(new InventarioService.NuevoMovimiento(
                    r.clientUid() + "-" + i.productoId(), i.productoId(), TipoMovimiento.ENTRADA,
                    i.cantidad(), null, null, pedidoId));
        }
        plata.registrarPagoPedido(pedidoId, aPagar, r.pagoLugar());
        return EstadoRecepcion.REGISTRADA;
    }

    /**
     * Cambiar el bono de un pedido ya recibido (ej. te acordaste del descuento después de anotarlo).
     * Reajusta lo que se le pagó al proveedor: Mi plata lo ve en el próximo saldo.
     */
    @Transactional
    public PedidoDto ajustarBono(Long pedidoId, long bono) {
        PedidoProveedor pedido = pedidos.findParaActualizar(pedidoId)
                .orElseThrow(() -> new NoEncontradoException("Pedido no encontrado: " + pedidoId));
        if (pedido.getEstado() != EstadoPedido.RECIBIDO) {
            throw new IllegalArgumentException("Solo puedes cambiar el bono de un pedido que ya llegó");
        }
        long brutoPedido = pedido.getItems().stream()
                .mapToLong(it -> (long) it.getCantidadRecibida() * it.getProducto().getCosto()).sum();
        long limpio = Math.max(0, Math.min(bono, brutoPedido));
        pedido.setBono(limpio);
        pedidos.saveAndFlush(pedido);
        plata.ajustarPagoPedido(pedidoId, brutoPedido - limpio);
        return dto(pedido);
    }

    @Transactional
    public EstadoPedido cancelar(Long pedidoId) {
        PedidoProveedor pedido = pedidos.findParaActualizar(pedidoId)
                .orElseThrow(() -> new NoEncontradoException("Pedido no encontrado: " + pedidoId));
        if (pedido.getEstado() == EstadoPedido.RECIBIDO) {
            throw new IllegalArgumentException("Ese pedido ya llegó, no se puede cancelar");
        }
        if (pedido.getEstado() == EstadoPedido.CANCELADO) return EstadoPedido.CANCELADO;
        pedido.setEstado(EstadoPedido.CANCELADO);
        pedidos.saveAndFlush(pedido);
        return EstadoPedido.CANCELADO;
    }
}
