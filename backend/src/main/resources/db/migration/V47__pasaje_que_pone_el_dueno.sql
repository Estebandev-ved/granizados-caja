-- Pasaje compartido: el dueño pone una parte fija (ej. la ida, $3.800) en cada salida de un trabajador y el trabajador
-- pone el resto. Con 0 sigue la regla de antes (se devuelve todo si vende menos de CALLE_MINIMO_PASAJE).
INSERT INTO config (negocio_id, clave, valor, nota)
SELECT DISTINCT negocio_id, 'CALLE_PASAJE_DUENO', '0', 'Lo que pones tú del pasaje en cada salida de un trabajador (ej. la ida). 0 = se devuelve todo solo si vende menos del mínimo'
FROM config;
