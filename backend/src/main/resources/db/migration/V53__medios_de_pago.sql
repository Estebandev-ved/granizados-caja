-- Otros medios de pago además de Nequi y efectivo (Daviplata, Bancolombia, tarjeta, transferencia…).
-- La plata de estas ventas entra a la cuenta del negocio igual que Nequi (método NEQUI): `medio` solo dice cómo se llama,
-- para que los reportes y las ventas de hoy lo muestren. Nulo = Nequi de siempre. Columna nueva: no toca lo que ya hay.
ALTER TABLE venta ADD COLUMN medio VARCHAR(20);
