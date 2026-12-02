-- Logo y pitillo de cada granizado (no los cobra Energy Cocktails, los compra el dueño aparte).
-- `producto.costo` sigue siendo lo que se le paga al proveedor (con él se arma el pedido); COSTO_EMPAQUE se suma al
-- costo congelado de cada venta nueva de granizado (no de cerveza), así la ganancia sale real.
INSERT INTO config (negocio_id, clave, valor, nota)
SELECT DISTINCT negocio_id, 'COSTO_EMPAQUE', '0', 'Lo que cuestan el logo y el pitillo de cada granizado, en pesos. Se suma al costo de cada venta'
FROM config;

-- Dopamina Cocktails (negocio 1): logo $135 + pitillo $80 = $215 por granizado.
UPDATE config SET valor = '215' WHERE clave = 'COSTO_EMPAQUE' AND negocio_id = 1;

-- Las ventas de antes de hoy quedaron sin ese costo: se les suma para que los reportes y el cierre del mes cuadren.
-- Los faltantes no (el granizado nunca se vendió) y la cerveza no lleva logo ni pitillo.
UPDATE venta SET costo_unitario = costo_unitario + 215
WHERE negocio_id = 1
  AND metodo <> 'FALTANTE'
  AND producto_id IN (SELECT id FROM producto WHERE tipo <> 'CERVEZA');
