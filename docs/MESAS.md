# Caja por mesas · guía práctica

Para negocios que atienden en mesas (café, restaurante, bar, heladería…) y quieren saber **cuánto deja cada mesa, cuál deja más y qué se pide más**. Es opcional: quien no la prende ve la caja de siempre.

## 1. Prenderla (2 minutos)

1. **Ajustes → Perfil del negocio → «Atiendo en mesas»**. (Si estrenas la caja, la bienvenida te lo pregunta.)
2. Escribe **cuántas mesas tienes** con el − y el +. La caja crea «Mesa 1», «Mesa 2»…
3. Si quieres nombres propios, toca una mesa y renómbrala («Barra», «Terraza 1», «Cumpleaños»). Máximo 40 mesas y 16 letras por nombre.
4. Guarda. Para apagarla, quita el interruptor: las ventas ya hechas conservan su mesa.

## 2. Atender una mesa

1. En **Vender** aparece una fila de mesas arriba. Toca la que llegó.
2. Toca los productos que pide: cada toque suma uno a **la cuenta de esa mesa**. El chip de la mesa muestra el total que lleva.
3. Cambia de mesa cuando quieras: cada una guarda su cuenta aparte, aunque cierres la app.
4. «Mostrador» es para lo que se vende sin mesa (para llevar). Cobra directo, sin pasar por «Cobrar».

## 3. Cobrar

1. En la cuenta de la mesa toca **«Cobrar $X»**.
2. Escoge cómo pagó: efectivo, Nequi (u otro medio que hayas agregado) o mitad y mitad.
3. La cuenta se registra completa, ligada a esa mesa, y la mesa queda libre.
4. «Seguir pidiendo» vuelve a la cuenta si el cliente pidió algo más.

## 4. Qué ver en los reportes

**Reportes → Mesas** (según el periodo que escojas):
- **La mesa que más deja** y la que menos, con su porcentaje del total.
- Por mesa: total, ganancia, cuentas, **ticket por cuenta** y los platos que más pidió (toca para abrir).
- **Lo que más se pide** en todas las mesas.
- Las mesas sin ventas salen en gris: sirven para ver cuáles están de adorno.
- Lo vendido sin mesa (mostrador) sale aparte para que no se mezcle.

En Hoy y Mi día cada venta dice de qué mesa fue.

## 5. Prácticas que funcionan

- **Una cuenta por visita:** cobra cuando se van, no plato por plato; así el «ticket por cuenta» dice la verdad.
- **Nombres que se entiendan** (Barra, Terraza): el reporte los usa tal cual.
- **Mira el reporte por semanas**, no por días: un domingo flojo no dice nada de una mesa.
- Si una mesa **deja poco con harto uso**, mira sus platos: quizá se pide lo de menos margen.
- Si una mesa **casi no vende**, revisa si queda mal ubicada o a oscuras antes de quitarla.
- Pon los platos más pedidos primero en la carta: el reporte te dice cuáles son.
- **Mesas juntas** (un grupo grande): anótalo todo en una sola mesa.

## 6. Límites que conviene saber

- **Las cuentas abiertas viven en el celular que las tomó.** Si dos personas atienden con celulares distintos, cada una ve solo las cuentas que abrió; al cobrar, todo cae a la misma caja y al mismo reporte. Lo ideal: un mismo celular por mesa mientras la cuenta esté abierta.
- Si borras los datos del navegador antes de cobrar, esa cuenta se pierde.
- En modo mesas no hay fiado, regalo ni foto de comprobante desde Vender. Si necesitas fiar, apaga las mesas o hazlo en un celular sin ellas.
- El reporte de mesas es solo para el dueño.

## Para quien programa

Detalle técnico en `CLAUDE.md` → «Caja por mesas (V55)». Pruebas: `MesasTest`, `AislamientoTest`, `mesas.test.ts`.
