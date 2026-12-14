-- Productos que se preparan cuando los piden (un capuchino, un perro caliente): no se cuentan en inventario.
-- Todo lo que ya existe sigue como estaba (FALSE = se cuenta).
ALTER TABLE producto ADD COLUMN sin_inventario BOOLEAN NOT NULL DEFAULT FALSE;
