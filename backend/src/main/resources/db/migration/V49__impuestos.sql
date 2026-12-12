-- Impuestos (IVA o impuesto al consumo). Los precios de la caja ya son los que paga el cliente (con impuesto incluido,
-- como pide el Estatuto del Consumidor): la app solo SACA de cada venta la parte que es impuesto, para decirle al dueño
-- cuánto le debe a la DIAN y para que no cuente como ganancia. No genera facturas ni documentos para la DIAN.
--
-- `impuesto_unitario` se congela al vender (como el costo) y también queda sumado en `costo_unitario`: así toda la
-- ganancia de la app (Hoy, Reportes, cierre del mes) lo descuenta sin tocar ninguna fórmula.
ALTER TABLE producto ADD COLUMN tarifa_impuesto INTEGER;
ALTER TABLE venta ADD COLUMN impuesto_unitario BIGINT NOT NULL DEFAULT 0;

-- Todos los negocios de antes quedan SIN impuesto: nada cambia hasta que el dueño lo prenda.
INSERT INTO config (negocio_id, clave, valor, nota)
SELECT DISTINCT negocio_id, 'IMPUESTO_TIPO', 'NINGUNO', 'Impuesto que va incluido en tus precios: NINGUNO, IVA o CONSUMO (impuesto al consumo). Lo edita Ajustes → Impuestos'
FROM config;

INSERT INTO config (negocio_id, clave, valor, nota)
SELECT DISTINCT negocio_id, 'IMPUESTO_TARIFA', '0', 'Porcentaje del impuesto de tus productos (ej. 19 de IVA u 8 de consumo). Cada producto puede tener el suyo'
FROM config;
