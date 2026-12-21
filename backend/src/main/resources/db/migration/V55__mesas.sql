-- Negocios que atienden en mesas (restaurantes, bares, cafés): cada venta puede decir en qué mesa se vendió, para saber
-- cuánto deja cada mesa y qué se pide más. Nulo = sin mesa (mostrador, para llevar o un negocio que no usa mesas).
-- Columna nueva: no toca lo que ya hay.
ALTER TABLE venta ADD COLUMN mesa VARCHAR(20);
