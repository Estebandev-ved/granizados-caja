-- Categoría libre del producto (ej. «Bebidas calientes», «Panadería»). Es opcional y solo sirve para agrupar en Vender e
-- Inventario: no cambia precios, comisiones ni promos (esas siguen yendo por `tipo`). Vacío = se agrupa por tipo, como siempre.
ALTER TABLE producto ADD COLUMN categoria VARCHAR(30);
