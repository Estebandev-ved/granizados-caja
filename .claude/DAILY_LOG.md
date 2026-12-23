# Daily Log · Dopamina Cocktails (caja)

Bitácora de trabajo día a día. La idea: cada vez que Claude Code trabaja en este repo,
1. marca lo que se terminó de la lista de **Hoy**,
2. lo que quedó sin hacer pasa al bloque de **Hoy** del día siguiente (arriba del todo, antes de sacar tareas nuevas del backlog),
3. agrega una entrada nueva en **Cambios** con lo que se entregó ese día,
4. si "Hoy" queda corto, saca 2-4 tareas nuevas del **Backlog** (roadmap de `CLAUDE.md`) para completar el día.

No es una automatización de cron (correr sola de madrugada) — es la convención que sigue cualquier sesión de Claude Code que abra este repo. Si algún día quieres que corra sola sin que nadie abra una sesión, eso necesita un *scheduled task* aparte (se puede armar con la skill `schedule`, pero implica que el agente haga cambios sin supervisión en vivo — pregúntame cuando lo quieras y lo armamos).

---

## Hoy — 2026-09-28

- [x] Esteban cambia `WEBAUTHN_RP_ID` a `dopaminaeventos.shop` en Railway (sin `www`) y confirma que Face ID activa en el iPhone. **Confirmado: funciona.**
- [ ] Probar en el iPhone real el botón "Instalar en la pantalla de inicio" (Safari 16) y el flujo de Chrome/Android con `beforeinstallprompt`.
- [ ] Empezar Roadmap #1: dejar listo el módulo `whatsapp` en el backend (cliente HTTP a WhatsApp Cloud API, config por variables de entorno, sin mandar nada todavía). **Bloqueado**: falta saber qué expone el módulo de WhatsApp de Antigravity (credenciales, endpoints, si hay SDK/librería propia) — Esteban tiene que pasar esos datos o acceso.
- [ ] Revisar qué expone el módulo de WhatsApp de Antigravity para reutilizar (plantillas, envío, credenciales) en vez de duplicar código.
- [x] `CLAUDE.md` y `README.md` quedaron desactualizados: dicen "un solo servicio en Railway" pero el frontend ya vive en Vercel (`dopaminaeventos.shop`) separado del backend en Railway. Actualizar la sección de Deploy.

## Backlog (del roadmap de `CLAUDE.md`, en orden)

1. **Pedido al proveedor por WhatsApp Cloud API**
   - Definir la plantilla del mensaje de pedido y mandarla a aprobar en Meta Business.
   - Endpoint `POST /api/pedidos/{id}/enviar-whatsapp`: arma el mensaje con `PedidoService.mensaje(items)` y lo manda por la Cloud API.
   - Botón en el sheet "Armar pedido" (`Hoy.tsx`): Esteban revisa las cantidades y confirma antes de que salga el mensaje (nunca se manda solo).
   - Guardar el estado del envío (enviado / falló) para poder reintentar a mano.
2. **Canal de difusión / IG**: publicar "hoy estoy en X, quedan N de Smirnoff" desde el inventario.
3. **Preventa**: link de pedido con pago anticipado por Nequi y vista "Pedidos por entregar".
4. **Predicción**: ajustar el pedido por día de la semana y clima, con 4+ semanas de datos.
5. **Hardware (motocarguero)**: ESP32 + HX711 por compartimiento, GPS publicando ubicación.

### Ideas sueltas para cuando falte tarea del día
- Botón "Compartir" en Reportes para mandar el resumen del día por WhatsApp directo (hoy solo exporta CSV).
- Atajo en Ajustes para copiar el link de instalación (útil si Esteban le pasa el celular a alguien más).
- Revisar si el ícono `maskable-icon-512x512.png` se ve bien recortado en Android (forma circular).
- Modo oscuro real del sistema vs el morado fijo actual — ver si vale la pena o si el morado es parte de la marca y se queda igual siempre.

---

## Cambios

### 2026-12-23 · con el plan vencido el equipo tampoco registra
- El trabajador entra con un token de la caja, que no dice si el plan está al día: seguía vendiendo aunque el dueño ya no pudiera. Ahora, antes de registrar algo suyo, la caja pregunta a Antigravity (`GET /caja/estado-negocio`, `PlanDelNegocio`), guarda la respuesta 5 minutos y con el plan vencido responde 402, como al dueño. Si Antigravity no contesta se deja vender (y se vuelve a preguntar al minuto). La alerta de emergencia (`/api/calle/sos`) funciona siempre.
- Necesita `ANTIGRAVITY_API_URL` y `CAJA_JWT_SECRET` en el servidor de la caja (sin ellas queda apagado).
- Probado: 385 pruebas del servidor.
- Aviso al trabajador: si el servidor no deja subir lo que vendió (402), ve «El plan del negocio venció. Avísale al dueño…» hasta que se suba (`useCaja.planVencido`, `AvisoSuscripcion equipoBloqueado`).
- Probado de punta a punta en local con un Antigravity de mentira (venta rechazada, aviso, pago, subida): 279 pruebas de la app.
- La foto del comprobante ya no se pierde con el plan vencido (al dueño también le pasaba): espera sin caducar y sube al renovar; las fotos en espera también se reintentan al abrir la app. 283 pruebas de la app.

### 2026-12-20 · caja por mesas (opcional)
- Quien lo prende (Ajustes → Perfil del negocio, o la bienvenida) lleva una cuenta por mesa en Vender, y en Reportes ve qué mesa deja más, el ticket por cuenta y lo que más se pide. `venta.mesa` (V55), `GET /api/mesas`, `Perfil.mesas`. Guía de uso en `docs/MESAS.md`.
- Probado: 371 pruebas del servidor, 271 de la app, tipos y lint limpios, y en pantalla de celular con una base en memoria aparte. Al arrancar el preview, la base local de Postgres recibió la migración V55 (columna `mesa` vacía, sin más cambios).
- Pendiente: las cuentas abiertas solo viven en el celular que las tomó (compartirlas pide guardarlas en el servidor); fiado/regalo dentro de mesas; columna `mesa` en `ventas.csv`.

### 2026-12-20 · el trabajador entra con un enlace y cada celular queda en su negocio
- Un PIN sin código se buscaba en el negocio principal: un trabajador de otro negocio podía caer en él. Ahora el celular recuerda su negocio (`recordarNegocio`) y el dueño le manda a cada trabajador un enlace personal (`/#acceso=…`, firmado, 2 días). Probado: 363 pruebas del servidor, 263 de la app, y en pantalla con el mismo PIN en dos negocios.
- Pendiente: cuando los celulares de Dopamina también tengan su negocio guardado, se puede dejar de aceptar PIN sin código para trabajadores.

### 2026-12-16 · entrar con Google y «¿Estás seguro?» (publicado)
- Arrancar en limpio pide una segunda confirmación; el «No» queda donde estaba el botón anterior.
- Entrar con Google en la caja y en el panel (repo Bot NOMA: rutas, migración, botón y «Enlazar cuenta con Google»). Apagado hasta poner `GOOGLE_CLIENT_ID`.
- Probado: 281 pruebas de Antigravity, 255 de la app, pantallas con un Antigravity de mentira. No probado con Google de verdad ni con la base MySQL real.

### 2026-12-16 · listo para el primer local físico (publicado)
- Corregido: avisos que prometían Telegram a negocios que no lo tienen, frases de hora y día más movidos, «granizados» en el cierre del mes, proyección del mes para quien arrancó a mitad de mes y el recibo que salía con un solo producto.
- Nuevo: fotos de productos (V54), «Arrancar en limpio», «Nequi y otras cuentas» cuando hay otros medios, recibo también desde Mi día.
- Probado en pantalla con base en memoria: foto, venta de varios, recibo, cierre de caja, arrancar en limpio y vista de celular. No probado: impresora real ni cámara de un celular.

### 2026-12-16 · gasto en la barra y calle solo en el negocio principal (publicado)
- «Gasto» quedó en la barra de abajo (se quitó el recibo del encabezado).
- El plan de la calle (salida, alerta, ajuste y mapa) solo lo tiene el negocio principal; en los demás `Estado.calle` es null y `/api/calle/**` da 403. Sin migración.
- Falta que Esteban confirme que al entrar con su cuenta el código del negocio es el 1 (Ajustes → Seguridad).
- 348 pruebas del servidor y 248 del cliente pasan; probado en pantalla con H2 en memoria.

### 2026-12-16 · anotar cualquier movimiento (sin publicar)
- El botón del recibo abre una sola hoja: Gasto, Entró, Pasé y Me pagué con el mismo teclado, y «Ver mis movimientos». Mi plata usa los mismos paneles. Sin migración ni cambios en el servidor.
- 248 pruebas del cliente pasan; probado en pantalla con H2 en memoria.

### 2026-12-15 · novedades y sugerencias (sin publicar)
- Hoja «Qué hay de nuevo» al actualizar, historial en Ajustes, «Me sirve» y caja para contar ideas; llegan por Telegram. Migración V52 (tabla nueva).
- Íconos SVG en vez de emojis en lo nuevo. Anotar gasto rehecho al estilo app de movimientos (`HojaGasto`: monto con teclado, categorías con dibujo, origen en selector, repetir gastos de antes; botón del recibo en el encabezado).
- Colores propios por negocio (`paleta.ts`): color principal + fondo suave, con paletas listas.
- **Medios de pago** (V53, `venta.medio`): Nequi lleva su logo y Efectivo un billete; el dueño agrega Daviplata, Bancolombia, tarjeta… (`medios.ts`, hasta 6, en el JSON del perfil, también desde Ajustes → Medios de pago). Entran como Nequi (la plata va a la cuenta) con su nombre en la venta.
- **Pedido al proveedor a la medida** (`compra.ts`, `PedidoPersonal`): se puede apagar, y la encuesta (cómo compra y cada cuánto) cambia el botón de Hoy, los días que cubre, el final (WhatsApp o lista copiada) y el consejo.
- **Mi plata explicada**: total en palabras, un renglón por lugar (Caja, Casa, Nequi) con qué es cada uno, «de esa plata…» y «¿Qué significa cada cosa?».
- **Recibo para imprimir** (`recibo.ts`, `ReciboImpreso`, Ajustes → Recibo): `window.print()` con `@media print` de 72 mm; dice que no es factura electrónica.
- Arreglo: el panel de la derecha ya no se corta en pantallas anchas (`#root:has(.bandeja)`).
- Pendiente (para proponer): fotos de productos (migración + subida como el logo).
- 347 pruebas del servidor y 248 del cliente pasan; probado en pantalla con H2 en memoria (celular y computador, claro y oscuro).

### 2026-12-14 · caja en computador para cafetería
- Producto estrella en Hoy, vueltas también en «Varios a la vez», bandeja al lado en computador, PIN con teclado.
- Probado en H2 en memoria a 1280×800 y 375×812. Sin migraciones ni cambios en el servidor.

### 2026-12-14 · logo, más colores y promos por producto
- Logo del emprendimiento (V51, tabla nueva), 12 colores, promos escogiendo productos, y en negocios de local no sale la alerta.
- Probado en H2 en memoria como dueño y como cajero de cafetería. La base local no se tocó.

### 2026-12-14 (salones de uñas y sacar costos)
- **Rubro «Uñas y belleza»** (servicios): sin stock, sin carga, sin pedido ni consumos; el equipo gana porcentaje, sin reto ni bonos automáticos, y sus términos no hablan de mercancía.
- **«Compra de materiales»**: gasto que sale de Mi plata sin bajar la ganancia (ya se descuenta con el costo de cada venta).
- **Sacar mis costos**: encuesta guiada (¿sabes sacarlos? → lección → materiales, tiempo, gastos del mes → resultado y precio mínimo). Sale tras la bienvenida, en Primeros pasos, Ajustes y el producto.
- **Arreglado:** la bienvenida con las preguntas no le salía a quien entraba con PIN o con cuenta (usaba la misma marca que el recorrido de la entrada).
- Probado como salón en base de memoria a 375×812; backend 333 y vitest 205 en verde. Sin migraciones nuevas. Publicado el mismo día.

### 2026-12-13 (lo esencial para la cafetería)
- **Productos que se preparan al momento** (`producto.sin_inventario`, V50): no se cuentan, no salen «Agotado», no avisan stock bajo ni entran al pedido ni a la carga. Casilla en el producto y en la bienvenida (café y comida ya vienen marcados).
- **Cajeros sin comisión** (`Perfil.comision = false`): reciben la plata, ven el inventario de la casa (solo lectura, en Mi día) y entregan el efectivo al cerrar; sin comisiones, premios, metas, carga, términos ni consumos. La bienvenida lo pregunta y se cambia en Ajustes → Perfil. Los negocios de antes siguen con comisión.
- De paso: ya no sale el aviso «le quedan pocos» por un sabor que el trabajador no lleva cargado.
- Probado como cafetería en base de memoria; backend 330 y vitest en verde. Publicado el 14 (corrió V50: solo agrega una columna).
- **Pendiente antes del sábado:** cómo borrar las ventas de prueba de la cafetería; saber si cobran al pedir o al final (mesas/cuentas abiertas no hay). Sellos de fidelidad: después de la apertura.

### 2026-12-12 (la caja de cada negocio: crochet)
- **Rubros nuevos** «Tejidos y artesanías» y «Tienda y ropa»: productos de ejemplo, ícono propio y sin preguntar Normal/Cremoso/Grande. «Agregar producto» habla del negocio y ya no trae precio de granizado.
- **Sin «granizado» ni «sabor»** en negocios de otra cosa: empaque, promo, importar ventas, comisiones, carga, términos, paz y salvo y CSV (`comun/Palabras`).
- **Arreglos**: hojas cortadas en el celular, «Mostrar en la caja» desacomodado y nombres con apóstrofo dañados (el apóstrofo salía como «â…»).
- Se juntaron los 3 commits de `origin/main` (Ajustes nuevo). Probado como negocio de crochet en base de memoria; backend 326 y vitest 194 en verde. Sin migraciones nuevas. **Publicado** (commit `509c316` en `main`; Vercel y Railway en verde).
- La clave del Postgres local salió de `application-local.yml` (repo público): ahora va en `backend/clave-local.yml`, ignorado por git. Sigue en el historial: conviene cambiarla.

### 2026-12-07 (seguridad de la caja)
- **Intentos de PIN por celular**: 5 fallos desde una misma IP = 5 min de espera, más un tope por negocio (30 fallos = 15 min). Un tercero ya no puede dejar al dueño sin entrar. Face ID usa lo mismo.
- **Trabajadores de otros negocios**: el login acepta el código del negocio (se ve en Ajustes → Seguridad y en Equipo) y el teclado del PIN tiene «Tengo un código de negocio».
- **Cerrar sesión en todos los celulares** (Ajustes → Seguridad, con opción de incluir al equipo): llaves internas `SESIONES_DESDE*` en `config`, escondidas de Ajustes, que se crean solo al usarlo. Sin migración ni cambios en los datos que ya hay.
- Pruebas: `SeguridadTest` (13). Pendiente para otros clientes: avisos de Telegram por negocio (hoy solo el principal), bloqueo automático de la app, propina y más métodos de pago.

### 2026-12-06 (la caja no habla de nadie)
- **Solo se nombra a Antigravity**: se quitó «Energy Cocktails» de pantalla y del servidor (Telegram y Movimientos dicen «el proveedor»); el nombre del proveedor es opcional dentro del perfil (`Perfil.proveedor`, sin migración ni filas nuevas) y sin nombre dice «tu proveedor».
- **Palabra del rubro en todas las pantallas**: `conPalabra`/`usePalabras` cambian los «granizado» y «sabor» fijos (Vender, Hoy, Reportes, Inventario, Ajustes, Ayuda, cierre del mes, promos, equipo, premios, Mi día, guía del trabajador). En granizados todo queda igual; lo que escribe el dueño no se toca. La guía del trabajador ya no usa sabores de ejemplo de Dopamina.
- No se tocó ninguna base de datos ni se agregó migración. Pendiente: V48 y V49 (de hoy) se aplican solos la primera vez que corra la app contra Postgres; bajar antes el `respaldo.zip`.

### 2026-12-06 (impuestos y bienvenida)
- **Impuestos incluidos en el precio (V49)**: ajustes `IMPUESTO_TIPO` (NINGUNO/IVA/CONSUMO) e `IMPUESTO_TARIFA`, tarifa propia por producto (`producto.tarifa_impuesto`) y `venta.impuesto_unitario`, que también se suma a `costo_unitario` para que la ganancia lo descuente sola. Reportes trae `impuesto` (y la columna en `ventas.csv`); Ajustes → Impuestos y un selector en cada producto. Los negocios de antes quedan sin impuesto. La ley revisada y sus fuentes están en `docs/IMPUESTOS.md`. **La caja no factura**. Backend 308 y vitest 180 en verde (`ImpuestosTest`, `impuestos.test.ts`); `PruebaIntegracion` ahora resetea los ajustes de impuesto. Sin verlo en el navegador: no se arrancó la app para no tocar el Postgres de Esteban, y V48 y V49 solo se aplican ahí cuando él corra la app.
- **Bienvenida que arma la caja**: ahora también pregunta dónde vende (local, calle o los dos; con «local» Ajustes esconde el plan de la calle) y qué impuesto lleva, con una sugerencia según el rubro. Pendiente: verlo con una base vacía aparte; el aviso de venta en cola sin señal todavía no resta el impuesto.

### 2026-12-06
- **Productos para cualquier negocio, no solo granizados (V48)**: pensando en ofrecer la caja a otros negocios (primer caso: una cafetería con sede). El `tipo` (enum) se quedó porque manda en comisiones, promos y calle; lo que cambió: `producto.categoria` libre y opcional (Ajustes → productos; con categorías, Vender e Inventario agrupan por ellas y lo demás va a «Otros»), nombres propios para los 4 tipos (Ajustes → Perfil del negocio, `Perfil.etiquetas`), y la palabra «sabor»/«producto» según el rubro en Inventario y Ajustes. La bienvenida de café y comida ya trae categorías de ejemplo. Backend 302 y vitest 169 en verde (`ProductoCategoriaTest`, `categorias.test.ts`). **No visto en el navegador**: el servidor de pruebas se conectó al Postgres local de Esteban (`granizados`, ahí aplicó V48: solo una columna vacía) y se paró sin tocar datos. Pendiente: verlo con una base vacía aparte; la carga del trabajador, equipo y reportes siguen diciendo «sabor». Sin IVA ni factura electrónica: la caja es control interno, no reemplaza la facturación DIAN.

### 2026-12-04
- **El resumen del panel trae también el mes**: `mesTotal` y `mesUnidades` (`EstadoService.mesQueVa`, desde el día 1; unidades como en el cierre del mes, sin regalos, consumos ni faltantes). Cubierto en `PanelTest`.
- **Resumen de solo lectura para el panel de escritorio** (rama `panel/resumen-phonebox`): `GET /api/panel/resumen` (`PanelController`) devuelve solo `dia`, `total`, `unidades`, `meta` y `racha` del negocio por defecto. No usa PIN: llave propia `PANEL_KEY` (mínimo 32 caracteres) en el encabezado `X-Panel-Key`; sin ella responde 404. Cubierto en `PanelTest` y `PanelApagadoTest`. Queda apagado hasta poner `PANEL_KEY` en Railway.

### 2026-12-02
- **El pasaje que pone el dueño (V47) y rentabilidad con logo y pitillo**: Esteban pone la ida ($3.800) y el trabajador la vuelta. Nuevo ajuste `CALLE_PASAJE_DUENO` (Ajustes → Plan de ventas en la calle → Pasajes; 0 = apagado): con él, cada salida cerrada devuelve `min(lo que gastó, esa parte)` venda lo que venda (salida de prueba sigue devolviendo todo) y `CALLE_MINIMO_PASAJE` deja de aplicar, así desaparece el salto de los 12 granizados. Backend: `SalidaCalle.pasajeADevolver(unidades, minimo, pasajeDueno)`, `CalleConfig.pasajeDueno`, `EquipoService.pasajesEntre`; frontend: `calle.ts` (`pasajeADevolver`), `SalidaCalle.tsx`, `MiDia.tsx`, `PlanCalle.tsx`. No viene prendido: hay que poner 3.800 en Ajustes. Si le das la plata en la mano, anótala en Equipo → «Le presté plata» (sale de Mi plata y se descuenta en el próximo pago, donde la app le suma los $3.800 del pasaje: queda en cero). «¿Me sale rentable?» (Promoción), el margen de Productos y el de Plan de la calle ahora restan `COSTO_EMPAQUE`. `CalleTest` (+2) y `calle.test.ts`/`promo.test.ts` (+2); backend 294 y vitest 160 en verde; visto en el navegador.
- **Cuentas por semana y quién vendió, en los CSV**: el CSV de ventas ahora trae `vendedor` (Yo o el trabajador), `comision` (lo que ganó por esa venta; consumos y faltantes 0), `en_promo` y `en_calle`. Nuevo `GET /api/reportes/cuentas.csv?desde&hasta` (`CuentasService`, solo dueño, máx. 400 días) con una fila por semana (lunes a domingo) y una de TOTAL: días con venta, granizados, ventas, costo (producto + logo + pitillo), mermas, gastos sin equipo, de ellos transporte, lo que ganó el equipo, ingresos extra, ganancia real, pagos al equipo, pedidos pagados al proveedor y «Me pagué». Botón «Descargar cuentas por semana» en Reportes y ayuda actualizada. `CuentasTest` (4); backend 292 y vitest 158 en verde; visto en el navegador (200 OK). Nació de que, para decirle a Esteban a dónde se iba la plata, faltaba ver quién vendió, los pagos al equipo, los pedidos y lo que se pagó.
- **Logo y pitillo en el costo (V46)**: el costo del producto (`producto.costo`: $2.200 refrescante, $3.400 cremoso) es lo que se le paga a Energy Cocktails y con él se arma el pedido; el logo ($135) y el pitillo ($80) no estaban en la ganancia. Nuevo ajuste `COSTO_EMPAQUE` (negocio 1 = 215, editable en Ajustes → Sabores y precios) que `VentaService.registrar` suma a `venta.costo_unitario` de cada venta nueva de granizado (no cerveza, no faltantes). La migración también le suma 215 a las ventas de antes del negocio 1 (sin faltantes ni cerveza) para que reportes y cierre del mes cuadren; la ganancia histórica baja ~$199.000 (925 granizados al 1-dic). `CostoEmpaqueTest` (3); backend 288 y vitest 158 en verde. Pendiente: el celular, mientras una venta está en cola, todavía estima el costo sin el empaque (se corrige solo al refrescar).
- **Cuentas con Esteban (no es código)**: costo real $2.415 refrescante y $3.615 cremoso (producto + logo + pitillo); comisión $1.800 / $2.300; pasaje del trabajador $7.800 por salida (equilibrio: 5 granizados; `CALLE_MINIMO_PASAJE` está en 12 y hay un salto: con 11 gana $19.800 y con 12 gana $13.800); pasaje de traer el pedido $15.000 por viaje (se anota como gasto Transporte).

### 2026-12-01
- **Pasajes ya dados a mano**: Esteban ya le había dado los pasajes en la mano y la app se los sumaba otra vez ($20.900 en vez de $13.100). En «Ya le pagué» sale «Van $X de pasajes… ¿Ya se los diste en la mano?» con un botón que los quita de lo que se le paga. `CalleTest` (+1).

### 2026-11-26
- **Contar lo que devolvió el trabajador**: en Equipo → el trabajador → «Contar lo que devolvió» el dueño cuenta sabor por sabor lo que le entrega al terminar el día (o la carga de ayer, si se la entregó al otro día). La app lo compara con lo que le debería quedar y lo que falte se le descuenta solo como faltante al precio de venta; contar otra vez no cobra dos veces. Queda constancia de cada conteo (migración V45, `conteo_carga`), el panel dice «Falta contar» y el Telegram del cierre del día recuerda contar. Nació de que a Esteban le faltaron 2 Coco Loco y no supo qué hacer. `ConteoCargaTest` (5) y aislamiento; probado en el navegador con un trabajador de prueba en la base local («Prueba conteo», quedó desactivado).

### 2026-11-25
- **Pasajes de la calle en el pago del trabajador**: el pasaje que se le devuelve (vendió menos de `CALLE_MINIMO_PASAJE` en la salida, o salida de prueba) ya no se devuelve a mano: entra a «Por pagarle» en Equipo, al «Ya le pagué» (queda en `pago_vendedor.pasajes` y en el paz y salvo), al cierre del día (se resta de lo que entrega) y al historial del equipo. Migración V44: las salidas de antes quedan con `pasaje_en_pago = false` para no pagarlas dos veces (Reportes → Lugares de la calle dice «devolverle … a mano»). 2 pruebas nuevas en `CalleTest`. Ojo, pendiente: una salida «de prueba» solo la puede marcar el dueño al empezarla él mismo, así que hoy nunca le aplica a un trabajador (falta que el dueño pueda marcar como prueba la salida de un trabajador).
- **Notas al trabajador**: en Equipo → cada trabajador → «Notas» el dueño le escribe (o a todo el equipo) y ve si ya la leyó. El trabajador ve un puntico en Mi día y una línea en Vender; en Mi día toca «Listo, la leí ✓». Migración V43, `NotaService`, `NotasTest` (3) y aislamiento. Backend 276 pruebas y 158 de vitest en verde; probado de punta a punta en el navegador (dueño escribe → trabajador ve punto y línea → la marca leída → dueño ve la hora). Sin subir a producción: Esteban pidió ver las pruebas antes.
- **Términos: «Importante leer: tus bonos»**: con bonos automáticos, los términos del trabajo traen arriba (después de «Antes de empezar») un apartado resaltado en dorado que explica los bonos y responde tres preguntas (¿por qué no hay bono desde el primero?, ¿y si vendo poquito?, ¿me suben el día normal?). La pantalla pone las preguntas en negrilla. El trabajador tiene que aceptar los términos otra vez.
- **¿Con promo o sin promo?**: al cobrar una compra que arma combo sale «🔥 Con promo $X / Sin promo $Y» (viene en con promo; un toque lo cambia) para que lo anotado cuadre con lo que de verdad pagó el cliente. Ventas de hoy y Mi día marcan «🔥 promo» (`VentaReciente.enPromo`). 265 pruebas del backend y 157 de vitest en verde; visto en el navegador.
- **Promos de la carta, todos los días**: 2 refrescantes $13.000 · 3 refrescantes $19.000 · 2 cremosos $18.000 · 1 cremoso + 1 refrescante $15.500 · 4 refrescantes + 1 cremoso $35.000, prendidas todos los días para negocio 1 (migración V41, `config.valor` a 2.000). Combos mixtos (`partes`), hasta 8 promos, y Vender cobra la **combinación más barata** con todas las que corren (`planear`); también en las salidas a la calle. Ajustes → Promoción edita combos mixtos («Cuántos de cada uno»). Ojo: con todas prendidas, 4 + 1 sale a $34.500 (3 x $19.000 + 1 + 1), así que el combo de $35.000 nunca se usa. Pendiente con Esteban: confirmar que en Inventario los refrescantes están a $7.000 y los cremosos a $10.000 (o esos precios en la calle) y si `PREMIO_REBAJA_PROMO` debe aplicar todos los días ahora que siempre hay promo.

### 2026-11-25
- **Bonos automáticos** (el trabajador decía que los bonos eran muy poquita plata): la app arma sola la escalera de premios de cada trabajador con su día normal (mediana de 4 semanas) y le da 40 % de lo que deja cada granizado de más (45 % en el tramo alto, nunca más: a Esteban le queda el 55 % o más). Con los números de Dopamina (día normal 22, $2.831 por granizado): 25 → $3.000, 29 → $7.500, 33 → $13.000, 39 → $20.500, 44 → $27.000. Prendidos por defecto (V42); «A mano» vuelve a los escalones de antes. Pantalla en Ajustes → Equipo con la escalera de cada trabajador. Backend completo y 158 de vitest en verde; visto en el navegador. Sin subir a producción.

### 2026-11-23
- **Bolsillos y base de la caja** (Mi plata): una meta ahora puede quedar en Caja, Casa o Nequi y marcarse «para el próximo pedido»; esa plata apartada **sí cuenta** para el presupuesto del pedido (antes el pedido la descontaba como si fuera ahorro). Nueva «Base de la caja» (ej. $70.000 o $100.000 para vueltos): no cuenta como plata libre y Mi plata dice cuánto sobra para guardar o cuánto falta. Migración V40, ajuste `CAJA_BASE`, `Saldo.paraComprar`. 3 pruebas nuevas; backend completo y 152 de vitest en verde; visto en el navegador. Sin subir a producción todavía.

### 2026-11-20
- **Pantalla del premio gordo**: el último escalón de premios es ahora un trofeo dorado en la barra de Vender (sin altura extra); tocarlo abre una hoja con el monto, la barra y cuánto falta, y al ganarlo sale una pantalla completa con rayos, trofeo y confeti dorado, una vez al día. `PremioGordo.tsx`, `premioGordo()`, `Confeti` con colores y cantidad. Verificado en el navegador en tema claro y oscuro; 152 de vitest en verde. Sin subir a producción todavía.
- **Reto por pasos**: el trabajador dijo que los bonos quedaban muy altos de alcanzar. El premio de la meta es el mismo (misma cuenta del 35 %), pero ya no es todo o nada: empieza a sumar desde el 80 % de su día normal (`PISO_RETO`, `meta_vendedor.desde`, migración V39) y va subiendo en pasos iguales (a $500) hasta quedar completo en la meta. Ej.: base 16, meta 21, premio $4.500 → desde 13; con 20 lleva $4.000. Costo para el dueño: en un día normal paga ~la mitad del premio (se sube `PISO_RETO` si se quiere menos). Pendiente: los escalones fijos (`PREMIOS_ESCALONES`) y sus sugeridos siguen igual. Términos con texto nuevo (hay que aceptar otra vez).

### 2026-11-18
- **Reto personal (premio tipo DiDi)**: la meta propia del trabajador ahora paga. Su base sale de sus propias ventas (mediana de sus últimos días; si es nuevo, la del equipo) y se lleva el 35 % de lo que cada granizado de más le deja al negocio. El premio se congela al escoger la meta, se paga solo si la cumple, y si la sube lo ya ganado no se pierde. Gana el mayor entre reto y escalón (no se suman). Migración V38, `EquipoService.retoDe`, `MetaDelDia` explica «un día normal tuyo son ~N». Términos con línea nueva (hay que aceptar otra vez). 4 pruebas nuevas; 260 de backend y 151 de vitest en verde.

### 2026-11-17
- **Plan de ventas en la calle** (migración `V37__plan_calle.sql`, módulo `calle`): botón en Ajustes → «Plan de ventas en la calle» que prende los precios y comisiones de la calle (refrescante $7.000 / cremoso $9.000, comisión $1.800 / $2.300, combo $1.500, grande configurable; en 0 = el de siempre) y el pasaje ($7.800, se devuelve si vende menos de 12). En Vender aparece «Empezar salida» (lugar + GPS), las ventas de la salida cobran el precio de la calle y al terminar se anotan pasajes e incidentes. Cada lugar sale bueno / regular / malo por granizados en 4 horas (25 / 15) y se ve en un mapa en Reportes → «Lugares de la calle» (Leaflet, nueva dependencia `leaflet`).
- **Botón de alerta** para el trabajador (hurto, policía, necesito ayuda): Telegram al dueño con quién, dónde y link al mapa; queda constancia en `alerta_sos` y sale en el mapa.
- Pruebas: backend 256 (`CalleTest`, 11 casos, y un caso nuevo en `AislamientoTest`), frontend 150 (`calle.test.ts`). Probado en el navegador a 375×812 con el servidor simulado (no se escribió nada en la base local; solo corrió la migración V37 en el Postgres local).
- **Falta:** el pasaje a devolver todavía no entra solo a la liquidación del trabajador (se ve en Reportes y se le paga a mano); la guía y los términos del trabajador no mencionan las tarifas de la calle; probar el GPS y el mapa en el iPhone real (Safari 16).

### 2026-11-12 (2)
- **Guía para el trabajador nuevo:** la primera vez que entra (después de términos y de escoger cada cuánto le pagan) Sofía le hace una venta de práctica guiada —toca un sabor, toca cómo pagaron, nada se anota— y le cuenta lo que gana, los premios, «Me lo tomo yo» y «Terminé mi día». Se puede saltar y repetir en Mi día → «Ver cómo se usa la app». Los trabajadores que ya venían usando la app también la ven una vez.
- **Cuánto se va a hacer:** en Mi día, tarjeta «Cuánto te vas a hacer» (hoy según cómo va y cómo viene vendiendo; a la semana, la quincena y el mes; su mejor día; lo que le deben). El dueño ve «Cuánto se hace» en el panel de cada trabajador en Equipo. `GET /api/mi-turno/proyeccion` y `GET /api/equipo/proyeccion`, sin migración.
- **Vender del trabajador más despejado:** la barra de premios y la pregunta de la meta ocupaban media pantalla (el primer sabor salía a 639 px de 812); ahora son compactas y se ven tres filas de sabores (primer sabor a 422 px). En Mi día se quitó la frase repetida del encabezado.
- Pruebas: backend 244, frontend 138 (`proyeccion.test.ts`). Probado en la app local a 375×812 con un trabajador de prueba (quedó desactivado: «Prueba guia»).
- **Por revisar en el iPhone:** cómo se ve la guía y la barra compacta en el celular de verdad (las capturas del panel de vista previa salían recortadas, se verificó midiendo la página).

### 2026-11-12
- **Bono / descuento del proveedor en los pedidos.** Al recibir un pedido ("Llegó") aparece el campo "¿Te hizo descuento o bono? (opcional)": se le paga al proveedor `bruto − bono` (Mi plata resta solo eso del lugar escogido) y el bono queda guardado en el pedido. También se puede ajustar después con `POST /api/pedidos/{id}/bono` (por si se olvidó anotarlo). En Cierre del mes aparece una línea `💚 Te ahorraste $X en bonos del proveedor este mes`, y el resumen mensual de Telegram también lo lista. Si el bono cubre todo el pedido, no se registra pago. Migración `V36__pedido_bono.sql` + `pedido_proveedor.bono BIGINT NOT NULL DEFAULT 0`. Pruebas nuevas en `PedidoSeguimientoTest` (4 casos) y `cola.test.ts`. No hay todavía una pantalla de historial de pedidos; el endpoint queda listo para cuando se arme.

### 2026-11-11 (cierre, 2)
- **De quién es cada venta:** en Hoy → Ventas de hoy cada venta dice «Tú» o el nombre del trabajador, con filtro Todas · Mías · cada trabajador (y cuántos vendió). En Mi plata → Movimientos las ventas ya no se juntan: van por persona («Ventas en efectivo de Jacobo · 14 u.»). Sin migración.
- Pruebas: backend 236 (`QuienVendioTest`), frontend 123 (`quien.test.ts`). Probado en la app local con un trabajador de prueba (se borró al terminar).

### 2026-11-11 (cierre)
- **Cierre del mes (Reportes, arriba):** la ganancia real del mes con lo del equipo restado (comisiones + premios − consumos − faltantes; si lo anotado como gasto «Trabajadores» es más, se toma eso y no se cuenta dos veces). Estado de resultados (vendiste, producto, gastos, equipo, mermas, otros ingresos, ganancia real, te pagaste, le quedó al negocio), comparación con el mes anterior, proyección del mes en curso, consejos y meses anteriores con ‹ ›. `GET /api/reportes/mes`, `CierreMesService`.
- **Punto de equilibrio** (granizados al día que cubren los gastos, contra los que se venden) y **lo que deja cada sabor** ya pagada la comisión, dentro del cierre.
- **«Me pagué» en Mi plata (migración V35, tabla `retiro`):** lo que el dueño saca para él. Resta del lugar escogido, no toca la ganancia, sale en Movimientos (se borra con dos toques) y en el cierre del mes.
- **Rastro de ventas borradas (V35, `venta_borrada`):** toda venta deshecha queda anotada (qué, de quién, quién la borró, cuándo). Si la borra un trabajador, Telegram al dueño con cuántas lleva hoy. Reportes → Ventas borradas (sale aunque el periodo quede vacío).
- **Copia de seguridad:** botón en Reportes que baja un .zip con un CSV por tabla (sin PIN, Face ID ni fotos) y el día 1 de cada mes a las 8am llega por Telegram con el cierre del mes anterior (`app.tareas.cierre-mensual`, `RespaldoService`, `Notificador.enviarArchivo`).
- Pruebas: backend 234 (`CierreMesTest` y aislamiento), frontend 121 (`cierre.test.ts`). Probado en la app local contra PostgreSQL: migración V35, «Me pagué», cierre, venta borrada y copia.
- **Por revisar en producción:** que el envío del .zip por Telegram funcione con el bot real (el día 1 de diciembre o probando el endpoint).

### 2026-11-11 (noche)
- **Equipo con estilo de empresa** (Ajustes → Equipo): indicadores en una franja (activos, vendido hoy, por pagar), personal como tabla con monto y estado a la derecha, etiquetas rectas, y el panel de cada trabajador con ficha, cuadrícula de indicadores (vendido, carga, meta, base) y secciones plegables con su resumen (préstamos, entregas, base, carga, faltantes, ventas, datos). Pagos y premios abajo, también plegables. Solo cambia esa pantalla (`.equipo-vista`, `Plegable.tsx`).
- **El trabajador sabe cuánto gana:** en Vender, «Con esta venta ganas $X» (con la tarifa de promo cuando aplica) y en Mi día «Lo que ganas por granizado», con aviso de que en promo cada uno deja menos y los premios bajan.
- **Premios inteligentes (Ajustes → Equipo):** con las ventas de las últimas 4 semanas la app calcula cuánto vende un trabajador en un día normal y cuánto te deja cada granizado. A cada premio le dice si paga un día normal, si te hace perder, si se lleva casi todo lo extra o si les sirve a los dos. Sugiere premios donde él se lleva el 35 % de lo que vende de más («Usar estos» y luego Guardar).
- **Meta del día del trabajador (migración V34):** al entrar a Vender le pregunta cuántos se siente capaz de vender, con lo que ganaría en cada opción; al cumplirla, «¿Vas por más?». La cuenta nunca vuelve a cero. El dueño ve la meta en Equipo.
- Pruebas: backend 224, frontend 116. Probado en la app local con un trabajador de prueba (y el análisis con números de ejemplo, porque la base local casi no tiene ventas del equipo).
- **Pendiente:** con los premios de hoy (12:$2.500, 15:$4.000, 20:$8.000…) y un día normal de unos 16, los de 12 y 15 pagan sin que venda más. Revisarlo en Ajustes → Equipo con las ventas reales antes de subirle los bonos.

### 2026-11-11 (tarde)
- **Varias promos a la vez:** «3 refrescantes x $16.000» y «2 cremosos x $14.000» pueden correr juntas (hasta 3), cada una con su nombre, sus tipos y sus días. En una misma compra cada una arma sus combos.
- **¿Me sale rentable?:** al crear o editar una promo, la app calcula por combo lo que cobras, lo que te cuesta el producto, lo que le pagas al trabajador y lo que te queda, y dice si te sale rentable, si deja muy poquito o si pierdes. Sugiere a cuánto cobrarla para que quede el 20 % y avisa a qué productos el combo no les hace descuento (ej. Crema de whisky cremoso está en $6.000, así que 2 x $14.000 no le aplica).
- **Seguimiento de gastos (migración V33):** en Hoy, «Gastos del mes» con lo gastado por categoría y un tope para cada una. Avisa lo que se pasó y lo que va en 80 %, con cuánto queda por día; al anotar un gasto dice cuánto llevas en esa categoría.
- Pruebas: backend 217, frontend 110. Probado en la app local (las dos promos quedaron guardadas en la base local).

### 2026-11-11
- **«Ya le pagué» resta de Mi plata** (migración V32), solo los pagos de hoy en adelante: el efectivo sale de la caja o de la casa (se escoge al pagar) y lo de Nequi, de Nequi. Aparece en Movimientos. No toca la ganancia.
- **Préstamos al trabajador:** Equipo → «Le presté plata» (cuánto, de dónde y para qué). Sale de Mi plata y se le descuenta solo en el próximo pago (sale en el paz y salvo); él lo ve en Mi día.
- **Faltantes:** si las cuentas no dan y no hay explicación, Equipo → «Le faltaron granizados»: se le descuentan al **precio de venta** (no al costo). Los términos ahora lo dicen (cuadrar, revisar juntos, descuento al precio de venta), más préstamos y foto del comprobante; los trabajadores tienen que aceptarlos otra vez.
- **Foto del comprobante:** en Vender, «📷 Nequi con foto del comprobante» abre la cámara y anota la venta con la foto. También se agrega o se ve tocando la venta en Mi día o Hoy (📎). Sin señal espera en el celular. Se borran solas a los 30 días (traen el nombre del cliente).
- **Varios a la vez:** botón en Vender para cuando llega mucha gente: un toque por cada granizado y se cobra todo junto (efectivo, Nequi o parte y parte), con la promo bien repartida.
- **Historial del equipo en Reportes:** por trabajador, vendido, días, comisión, premios, lo que se tomó, faltantes, pagos y préstamos, día por día.
- Pruebas: backend 214, frontend 102. Probado en la app local (venta rápida con promo y pago mixto, faltante, préstamo, foto) y luego se borraron los datos de prueba.
- **Falta probar en el iPhone real:** que la cámara abra con «Nequi con foto» en Safari 16 y que la foto se vea bien.

### 2026-11-09 (tarde)
- **«Me lo tomo yo»** (migración V31, método `CONSUMO`): el trabajador toca el sabor en Vender y luego «Me lo tomo yo». El del día sale gratis (`GRANIZADOS_GRATIS`) y del siguiente en adelante se le descuenta al precio de venta de lo que se le paga: lo ve en Mi día (los que se tomó, cuánto se descuenta, «me tomé» en la carga) y al cerrar el día; el dueño lo ve en Equipo («Por pagarle» ya viene con el descuento, o «Te debe» si se tomó más de lo que ganó), en «Ya le pagué», en el paz y salvo, en Ventas de hoy y por Telegram. No cuenta como venta ni para premios, no entra plata y baja la carga y el inventario. Se borra como cualquier venta (si borra el gratis, el siguiente pasa a ser el gratis).
- Pruebas: backend 199, frontend 100. Probado en la app local con un trabajador de prueba (quedó desactivado en la base local: «Prueba consumo»).
- **Por decidir:** hoy se cobra al precio de venta (lo que ya dicen los términos). Si Esteban quiere precio especial para el equipo (al costo, o un precio fijo), es un ajuste nuevo.

### 2026-11-09
- **Pago al trabajador en dos partes** (migración V29): en «Ya le pagué» ahora se escoge todo en efectivo, todo por Nequi o **parte y parte** (cuánto en efectivo, el resto Nequi) y queda un solo pago que el trabajador confirma y firma. Si le das menos de lo que le toca, la app pregunta por lo que falta: «Se los pago después» lo deja pendiente y sigue saliendo en «Por pagarle» (antes las cuentas arrancaban de cero sin avisar bien) o «No se los debo».
- **Gastos** (migración V30): más categorías (Insumos, Trabajadores, Arriendo, Servicios, Publicidad), «＋ Otra categoría» para escribir la propia (queda como chip para la próxima) y pregunta obligatoria «¿De dónde salió la plata?» (caja, Nequi o casa); Mi plata descuenta del lugar correcto y Mis gastos lo muestra.
- **Gastos de otros días:** al anotar un gasto se escoge «¿Cuándo fue?» (hoy, ayer u otro día, hasta 90 días atrás) y en Reportes → Mis gastos cada gasto tiene «Cambiar fecha» para pasarlo al día en que de verdad fue; así no le baja la ganancia al día en que se escribió.
- Pruebas: backend 191, frontend 98. Probado en local contra PostgreSQL (las dos migraciones corrieron bien).
- **Pendiente de decidir:** los pagos al equipo siguen sin restar de Mi plata ni de la ganancia (son solo constancia). Si Esteban quiere, que «Ya le pagué» anote solo el gasto «Trabajadores» desde caja/Nequi.

### 2026-11-06 (tarde)
- **Caja white-label por negocio** (migración V28, ajuste `PERFIL`): la bienvenida pregunta nombre, rubro (granizados, café, comida, otro), si trabaja con equipo y si fía; crea productos de ejemplo del rubro y guarda meta y WhatsApp del proveedor. El nombre y monograma salen en el encabezado, el vocabulario cambia por rubro y Equipo/Fiados se esconden si no se usan. Se edita en Ajustes → Perfil del negocio.
- **Guía:** botón «?» con ayuda por pantalla, lista «Primeros pasos» que se tacha sola, recorrido de 4 tarjetas en el Login, chulo animado al vender, errores con personaje y botón de reintentar, zonas táctiles de 40-44px.
- **Resumen semanal** por Telegram los lunes 8am (`resumen-semanal`). Backend 184 y frontend 94 pruebas.
- **No hecho:** subir logo (la columna `config.valor` mide 500 caracteres; hoy hay monograma), modo demo con datos de ejemplo (hoy hay recorrido), pruebas visuales automáticas y medición de rendimiento con mala señal. Probar en el iPhone X real.

### 2026-11-06
- **Pulido visual y de movimiento (solo frontend):** cada pantalla entra con fundido, las tarjetas suben escalonadas, el total del header cuenta de un valor al otro (`NumeroAnimado`), nav con barra que se desliza, paneles y avisos con resorte, esqueleto que brilla al cargar y relieve suave en tarjetas. Todo respeta `prefers-reduced-motion`. Nueva **Bienvenida** (`Bienvenida.tsx`): al dueño con caja recién estrenada (sin meta ni ventas hoy) se le pregunta cómo vende (solo/equipo), su meta diaria y el WhatsApp del proveedor; guarda `META_DIARIA` y `PROVEEDOR_WHATSAPP` y, si tiene equipo, lo lleva a Ajustes. Bandera local `gz_bienvenida`. Pendiente: verlo en el celular real (iPhone X / Safari 16).

### 2026-11-04
- **Reportes con más datos:** lo fiado ya cobrado se separa de lo que sigue debiéndose (en pantalla y en el CSV: `Fiado (cobrado)` / `Fiado (debe)`) y nuevo bloque «Cómo compran» (compras, ticket, unidades por compra, días con venta, qué tipo deja más, descuentos de promo).
- **Regalos** (V24): método `REGALO` para cuando un cliente gana el sello de fidelidad y hay que regalarle un granizado. Baja el stock y cuenta el costo, no entra plata. Link «Regalo» en Vender (solo dueño). Backend 170 y frontend 88 pruebas.
- **Comisión por granizado** para el equipo: tarifas por tipo en Ajustes → Equipo (`COMISION_*`, migración V19), congeladas en cada venta; sin tarifas sigue el %. Liquidación y cierre del día la usan. Pendiente de Esteban: poner $1.000 Normal y $1.500 Cremoso en Ajustes y decidir Grande y Cerveza.
- **Premios por escalón + términos del trabajo** (V20): premio del día acumulado (12/15/20/25/30 → $2.000/$4.000/$8.000/$12.000/$17.000, ya sembrado para Dopamina junto con $1.000 Normal y $1.500 Cremoso), barra de premios y “lo que llevas ganado hoy” para el trabajador, mensaje del granizado gratis por día y términos que se aceptan antes de empezar (constancia guardada). Pendiente: cobrar los granizados extra desde la app y definir Grande/Cerveza.
- **Comisión en promo** ($700 por granizado cuando se vende 2 x $10.000, sembrada para Dopamina) y **elegir cada cuánto cobrar** (diario, semanal o quincenal) al entrar, V21; Equipo suma el rango de 15 días.
- **Promo en el servidor** (V22): ya no vive en el celular del dueño; llega a todos los celulares con el estado y puede correr ciertos días (Dopamina arranca con 2 x $10.000 en Normales todos los miércoles).
- **Premios más bajos en día de promo** ($5.000 menos por escalón, V23, sembrado para Dopamina) y los términos ya no escriben los montos de los premios.
- **Equipo más fácil de editar** (`TarifasEquipo`): barras con −/+ para las comisiones, un renglón por escalón de premio (agregar y quitar) con lo que pagan en promo, y un solo botón de guardar. **Barra de premios del trabajador** nueva: se llena por tramos, el próximo escalón late y Sofía le dice cuánto falta.
- Pruebas: 165 backend y 87 frontend en verde.

### 2026-11-03
- **Mi día del trabajador** muestra lo que llevó, vendió y le queda por sabor (antes solo "lo que me queda").
- **Aviso de versión nueva** (PWA con `registerType: 'prompt'`, `AvisoActualizacion`): sale "Hay una versión nueva · Actualizar", busca cada 30 min y al volver a abrir la app.
- **Cierre del día del trabajador**: botón "Terminé mi día" (`POST /api/mi-turno/cierre`) le dice cuánto entrega y qué devuelve, y al dueño le llega el resumen por Telegram (`AvisoEquipo`).
- **Aviso de pocos**: cuando a un trabajador le quedan 2 o menos de un sabor, Telegram al dueño (una vez al cruzar el límite) y la tarjeta se marca en bajo.
- Pruebas: 149 backend y 83 frontend en verde.

### 2026-10-28
- **Números sin bugs**: `CampoNumero` (puntos de miles mientras escribes, solo dígitos, sin ceros de más, con tope de largo; el PIN conserva ceros) en todos los campos de plata y cantidades. `pesos()` ya no da `$NaN` ni `-$0`. Un sabor no se puede guardar con precio vacío o 0 y avisa si vendes bajo el costo. Comisión máx. 100 %. Los ajustes numéricos se validan según su tipo.
- **Ajustes ordenados**: menú por temas (Sabores y precios, Promoción, Metas y premios, Equipo, Pedido al proveedor, Cobro de fiados, Seguridad, Datos y celular) con subpantallas y botón "‹ Ajustes". Cada ajuste con nombre en español y valor legible ($20.000, "Apagada", "4 días").
- **Vender**: el total va grande arriba del panel de cobro, y las vueltas suman el billete de $100.000.
- Pruebas: `formato.test.ts` (82 en total).

### 2026-10-27
- **Metas del equipo** (`V17`): `META_EQUIPO` y `PREMIO_EQUIPO` en Ajustes; el trabajador ve una barra de logros (medio camino, meta, súper meta) con racha y confeti, y el premio se descuenta del saldo en la liquidación. Todo lo de costos, ganancia y reportes sigue siendo solo del dueño.
- **Equipo**: trabajadores con PIN propio dentro de la misma caja (`V16`). Solo ven Vender y Mi día; la carga de cada uno vive en el servidor y las cuentas (efectivo, Nequi, comisión, saldo) salen de Ajustes → Equipo. Supuestos a confirmar con Esteban: el Nequi entra a su cuenta, comisión en % por trabajador, cada uno saca su carga de la casa.
- **Sincronización y "Lo que llevo hoy"**: refresco cada 20 s, sin doble conteo de una venta que sube mientras se pide el estado, la carga de ayer ya no cuenta, la merma pendiente baja la ganancia al instante. Las pruebas HTTP fallaban por el reloj fijo de pruebas contra tokens de 30 días: `token-dias` de pruebas en 36500.
- **Pago dividido (efectivo + Nequi)**: método `MIXTO` y columna `venta.monto_efectivo` (migración `V15`). Link "Pagó mitad y mitad" en Vender; Estado, Reportes, Mi plata y arqueo suman cada parte donde entró. Pruebas: `PagoMixtoTest` y las de frontend (`repartirEfectivo`, `estadoLocal`).
- **Pendiente**: sellos de fidelidad (canje como venta `CANJE` que descuenta stock). Falta que Esteban cuente cómo funcionan hoy, cuántos sellos dan un granizado y qué sabores se regalan. `ApiTest` y `FaceIdTest` ya fallaban con 401 antes de este cambio.

### 2026-10-05
- **Rediseño con el sistema NOMA de Antigravity**: tema claro + oscuro automático, rojo `#E53935` como único color de acción, todo con variables CSS (se quitaron los colores fijos). Tipografías Plus Jakarta Sans e Inter copiadas localmente (solo el subconjunto latino, 76 KB) para que funcionen sin señal; el service worker ahora guarda también fuentes, SVG y PNG.
- **Personajes de NOMA**: Sofía (sin ventas hoy), Nova (consejos: recomendación de compra y Mi plata sin contar), escenas de error/carga/vacío. Componentes `Personaje`, `LogoNoma` y `Marca` ("Antigravity · Caja").
- App instalable: nombre "Antigravity Caja", íconos regenerados desde el logo de NOMA, `theme-color` claro/oscuro, barra de estado `default`. La mascota y el logo de Dopamina se quitaron. Quien ya la tenga instalada debe quitarla y volver a instalarla para ver el nombre y el ícono nuevos.
- 41 pruebas de vitest, tipos, lint y build en verde. Revisado en 375×812 en claro y oscuro.

### 2026-10-04
- **Fase 1 del SaaS (caja multi-negocio)**: migración `V12` (`negocio_id` en todas las tablas; `client_uid`, cierre por día y sabor+tipo únicos por negocio; `config` con llave propia), `@TenantId` en las 15 entidades, `TenantResolver` + `NegocioFiltro` (el negocio sale del token verificado), `NegocioService` (ajustes por defecto al primer ingreso), aviso de stock bajo solo del negocio principal.
- **Acceso con Antigravity**: JWT HS256 firmado con `CAJA_JWT_SECRET` (iss `antigravity`, aud `caja`, `negocio_id` obligatorio); `estado: vencido` = solo lectura (402, el celular reintenta). Frontend: `accesoExterno.ts` (`#token=`).
- `docs/INTEGRACION_ANTIGRAVITY.md`: contrato + prompt para la otra sesión (proyecto Bot NOMA).
- Verificado sobre PostgreSQL con copia de los datos reales: datos intactos en el negocio 1, negocio 77 aislado, 402 y 401 correctos.
- 105 pruebas de backend y 41 de vitest en verde.

### 2026-10-03
- **Inventario**: línea discreta "N granizados en inventario" que al tocarla muestra invertido, valor de venta y ganancia que dejaría (se calcula en el celular, sirve sin señal).
- **Días en operación**: `GET /api/negocio` (primera venta → días contando el primero) y una línea en Hoy: "Día N de operación · desde el …".
- 90 pruebas de backend y 35 de vitest en verde.
- Idea en curso: convertirlo en suscripción (~$25.000/mes) para emprendedores universitarios, integrado con Antigravity. Falta definir cómo se integran (login, cobro, multi-negocio).

### 2026-10-02
- **Cerrar caja cuenta toda la plata**: arriba "Lo de hoy" (vendido, efectivo, Nequi, ganancia) y "Plata total del negocio" (caja + casa + Nequi, con apartado y libre); campos para el efectivo del cajón, la casa y Nequi. `NuevoArqueo` recibe `casa` y `nequi` opcionales: con ellos (o si ya había conteo) el cierre deja el conteo de Mi plata armado, así el primer cierre ya deja el saldo listo. Sin plata contada no se muestra "Faltan/Sobran" (solo se conocería el efectivo de hoy).
- 87 pruebas de backend y 35 de vitest en verde.

### 2026-10-01 (2)
- **Cerrar caja muestra la plata total del negocio** arriba (caja + casa + Nequi, con apartado y libre) y se actualiza al contar el efectivo del cajón. Antes solo hablaba del efectivo.

### 2026-10-01
- **Mi plata pasó de Hoy a Reportes** (arriba, antes de los periodos): Hoy queda solo con lo del día.
- **Cerrar caja compara contra la caja real**: si ya contaste tu plata, "lo esperado" es lo que debe haber en la caja (lo de antes + hoy − gastos − traslados), no solo el efectivo del día. Al cerrar, lo contado pasa a ser el nuevo conteo de la caja en Mi plata (casa y Nequi no cambian). Sin conteo previo funciona como antes. `ArqueoService` usa `PlataService`.
- 86 pruebas de backend y 35 de vitest en verde.

### 2026-09-30
- **Borrar cualquier venta** (Hoy): la lista "Ventas de hoy" se toca para borrar cualquiera (hasta 40 del día, "Ver todas"), no solo la última.
- **Mi plata completo** (`V11`): "Pasé plata" (traslados caja/casa/Nequi), **metas o sobres** (apartar/sacar plata, con progreso; lo apartado no cuenta como libre), "Ver movimientos" (historial día por día), y ingresos marcables como ganancia o aporte. La ganancia de Hoy y de Reportes suma los ingresos de ganancia (`ResumenDia.ingresos`, `Totales.ingresos`).
- **Cerrar caja** muestra con cuánta plata termina el día (total, libre, caja, casa, Nequi).
- **Pedido**: la plata que llega prellenada es la *libre*; `GET /api/pedido/recomendacion` compara 4/7/10/14 días con esa plata y marca ⭐ el que conviene (prefiere la semana). Al marcar "Llegó" se elige de dónde se pagó (`Recepcion.pagoLugar`).
- Fix: `api.ts` trataba una respuesta 200 vacía (cierre de caja aún sin hacer hoy) como "sin señal".
- 83 pruebas de backend y 35 de vitest en verde. Sin subir a producción todavía.

### 2026-09-29 (2)
- **Mi plata** (Hoy): saldo por lugares (caja, casa, Nequi) + botón "Entró plata" (ej. cobro de una deuda) + "Contar mi plata". Migración `V10__mi_plata.sql` (solo tablas nuevas: `ingreso`, `conteo_plata`, `pago_proveedor`), paquete `plata` en el backend (`GET /api/plata`, `POST /api/plata/conteo`, `POST/DELETE /api/ingresos`). El saldo = último conteo + ventas + ingresos − gastos (de la caja) − pagos al proveedor.
- Al marcar "Llegó el pedido" se descuenta lo que llegó × costo (`Recepcion.pagoLugar` opcional; sin él se asume Nequi). Es idempotente por pedido.
- El campo "¿Cuánta plata tienes?" del pedido llega con el total de Mi plata.
- **No toca** ganancia ni reportes ni la cola offline (Mi plata necesita señal). Pendiente: que el ingreso cuente en la ganancia del día, y elegir de dónde se pagó al recibir el pedido desde la UI.
- Ajuste tras probarlo en pantalla: con poca plata el reparto daba prioridad a llenar el stock mínimo de todos y dejaba a Smirnoff en 0. Ahora solo los agotados van primero y después gana el que tiene menos días de venta cubiertos.
- "Armar pedido" ahora deja escoger para cuántos días de inventario (4, 7, 10 o 14): `GET /api/pedido/sugerido?dias=N` (máx. 30) manda solo para ese cálculo, sin cambiar `DIAS_COBERTURA` de Ajustes. También se arregló el filtro numérico del campo de plata (aceptaba letras).
- 74 pruebas de backend, tsc, lint y vitest en verde.

### 2026-09-29
- **Pedido ajustado a la plata que tienes**: `GET /api/pedido/sugerido?presupuesto=N` gasta como máximo el 80% de N (20% de reserva, `RESERVA_PORCENTAJE` en `PedidoService`). Reparte una unidad a la vez: primero lo que está bajo el stock mínimo, luego lo que tiene menos días de venta cubiertos; nunca pasa de lo ideal. Los sabores que quedan en 0 siguen en la lista para subirlos a mano.
- En el sheet "Armar pedido" (`Hoy.tsx`) hay un campo "¿Cuánta plata tienes para el pedido?" y el botón "Ajustar a mi plata" (recuerda el último valor en `localStorage`).
- 3 pruebas nuevas en `PedidoServiceTest` (plata justa, plata de sobra, plata 0). Backend, tsc, lint y vitest en verde.

### 2026-09-28 (3)
- **Docs al día con la arquitectura real** (frontend en Vercel, backend en Railway, dominios separados):
  - `CLAUDE.md`: sección Deploy explica el split y que `WEBAUTHN_RP_ID`/`WEBAUTHN_ORIGENES` tienen que apuntar al dominio del frontend.
  - `README.md`: nota de arquitectura, tabla de variables `WEBAUTHN_RP_ID`/`WEBAUTHN_ORIGENES` en "Subir a Railway", y la sección de Face ID explica la regla real (dominio exacto o dominio padre, nunca un subdominio distinto).
  - `.env.example`: agrega `WEBAUTHN_RP_ID` y `WEBAUTHN_ORIGENES` con la misma explicación.
  - `frontend/.env.example` (nuevo): documenta `VITE_API_URL` para cuando el frontend se despliega aparte.

### 2026-09-28 (2)
- **Face ID no activaba desde el dominio propio (`dopaminaeventos.shop`)**: la causa era `WEBAUTHN_RP_ID=www.dopaminaeventos.shop` en Railway, y la app se abre desde `dopaminaeventos.shop` (sin `www`). WebAuthn exige que el rpId sea el dominio exacto o un dominio **padre** del que abrió la página — nunca al revés, así que Safari rechazaba la ceremonia con `SecurityError`. Fix es de variable de entorno (Esteban lo hace en Railway), no de código.
- Se agregó `esErrorDeDominio` en `frontend/src/faceid.ts` y un mensaje específico en `Ajustes.tsx` para que la próxima vez que esto pase (rpId mal puesto) el aviso diga la causa en vez de "no se pudo activar" genérico.

### 2026-09-28
- **Botón "Instalar la app"** en Ajustes (`frontend/src/vistas/Ajustes.tsx`, `frontend/src/instalarPwa.ts`):
  - Chrome/Android: escucha `beforeinstallprompt` y dispara el prompt nativo.
  - iPhone (Safari no tiene ese evento): abre un sheet con los 2 pasos a mano (Compartir → Agregar a inicio).
  - Se oculta solo si la app ya está instalada (`display-mode: standalone` / `navigator.standalone`) o si el navegador no soporta ninguna de las dos formas.
  - Type-check (`tsc -b`) y lint (`oxlint`) en verde; probado cargando el frontend en el navegador integrado (sin errores de consola).
- Se crea este `DAILY_LOG.md` para llevar el trabajo día a día.
