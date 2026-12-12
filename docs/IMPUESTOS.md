# Impuestos en la caja (IVA y consumo)

**Qué hace la caja:** los precios ya son los que paga el cliente, con el impuesto incluido (el Estatuto del Consumidor pide
anunciar el precio final). La caja **saca de cada venta la parte que es impuesto**, la guarda aparte y no la cuenta como
ganancia. Así el dueño sabe cuánto le debe a la DIAN.

**Qué NO hace:** no emite factura electrónica, ni documento equivalente electrónico POS, ni declara nada. Eso lo sigue
haciendo el sistema de facturación del negocio. Dejarlo claro por contrato con cada cliente.

## Cómo está armado

- Ajustes por negocio: `IMPUESTO_TIPO` (`NINGUNO` · `IVA` · `CONSUMO`) e `IMPUESTO_TARIFA` (0 a 30). Todos los negocios de antes
  quedaron en `NINGUNO` (V49): nada cambia hasta que el dueño lo prenda.
- Cada producto puede llevar su propia tarifa (`producto.tarifa_impuesto`; null = la general; 0 = excluido). Si el negocio está
  en `NINGUNO` se ignora.
- Al vender, `VentaService.registrar` calcula el impuesto de la línea (`Impuestos.porUnidad`), lo guarda en
  `venta.impuesto_unitario` y **también lo suma a `venta.costo_unitario`**, igual que se hizo con el logo y el pitillo (V46):
  así toda la ganancia (Hoy, Reportes, cierre del mes) lo descuenta sin tocar ninguna fórmula. Se congela: cambiar la tarifa
  después no reescribe lo ya vendido.
- Reportes muestra `impuesto` en Ganancia («producto» ya sin el impuesto), `Totales.impuesto` en la API y la columna
  `impuesto` en `ventas.csv`.
- Quien ayuda a escoger: la bienvenida (`Bienvenida.tsx`) sugiere según el rubro (`sugerirImpuesto` en `impuestos.ts`) y
  Ajustes → Impuestos lo cambia cuando quiera.
- Límite conocido: mientras una venta está en cola sin señal, el celular todavía no le resta el impuesto a la ganancia
  estimada; se corrige solo al refrescar con el servidor.

## Lo que se revisó de la ley (diciembre de 2026) — confirmar con un contador

| Tema | Lo que encontré | Fuente |
|---|---|---|
| IVA general | 19 %. Tarifa reducida del 5 % y bienes excluidos. Un proyecto de ley radicado en octubre de 2026 quitaría la tarifa del 5 % desde 2028: **aún no es ley**. | [DIAN comunicado 005 de 2026](https://www.dian.gov.co/Prensa/Paginas/NG-Comunicado-de-Prensa-005-2026.aspx), [Cuatrecasas](https://www.cuatrecasas.com/resources/ley-rescate-text-6aeba289d5e74857227066.pdf) |
| Licores | En 2026 los destilados (aguardiente, ron, whisky, vodka…) pasan al 19 % de IVA por el decreto de emergencia económica de 2025. Además tienen impuesto al consumo departamental. Por eso la caja **no sugiere un impuesto** a los granizados con licor. | [PwC](https://legalytributarioenlinea.co.pwc.com/TLSTimes/boletines/Decreto%20Emergencia%20Economica%20-%202025.pdf) |
| Impuesto al consumo | 8 % para restaurantes, cafeterías, panaderías, heladerías y similares (art. 512-1 y siguientes del Estatuto Tributario). La propina no hace parte de la base. Las franquicias facturan IVA, no consumo. Proyectos de ley que lo cambiarían siguen en discusión. | [actualicese](https://actualicese.com/impuesto-nacional-al-consumo/), [colombiatramita](https://colombiatramita.co/dian-impuestos/impuesto-consumo-restaurantes/) |
| No responsables | Quien el año anterior vendió menos de **3.500 UVT** (con la UVT 2026 de **$52.374** = **$183.309.000**) y cumple las demás condiciones, no es responsable de IVA. Cada año cambia el valor de la UVT. | [actualicese](https://actualicese.com/montos-para-ser-no-responsables-de-iva-en-2026/), [Infobae](https://www.infobae.com/colombia/2026/02/04/la-dian-fijo-nuevos-topes-de-ingreso-para-ser-responsable-de-iva-y-aclaro-concepto-para-contratistas-y-prestadores-de-servicios/) |
| Documento equivalente POS | Resolución DIAN 000165 de 2023 (hoy compilada en la Resolución Única 000227 de 2025): tiquetes de máquina registradora con POS pasan a ser electrónicos por calendario por grupos; el tiquete POS no puede pasar de 5 UVT; quien quiera puede facturar electrónicamente el 100 % en vez de usar el documento equivalente. | [Sovos](https://sovos.com/es/blog/iva/nuevo-calendario-documento-equivalente-electronico/), [Resolución 165 de 2023](https://cancilleria.gov.co/normograma/compilacion/docs/resolucion_dian_0165_2023.htm) |

Lo que no pude confirmar en fuentes oficiales: el umbral exacto de ingresos desde el que un restaurante o cafetería debe cobrar
el impuesto al consumo, el calendario vigente del documento equivalente para 2026 y si hay cambios por decreto en 2026.
**Antes de venderle esto a un cliente, que su contador revise su caso** (régimen, tamaño, si es franquicia, si vende licor).

## Cada enero

Actualizar en `frontend/src/impuestos.ts`: `ANIO_NORMA`, `UVT` y `TOPE_UVT`, y revisar las tarifas sugeridas.

## Si algún día se quiere emitir factura o documento equivalente

No se construye desde cero: se integra con un **proveedor tecnológico autorizado por la DIAN** por API. Tiene costo por documento o
mensualidad y requiere habilitación del negocio ante la DIAN. Es otra fase, con su propio contrato y responsabilidad legal.
