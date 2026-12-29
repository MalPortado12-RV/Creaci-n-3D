--!strict
-- Valores ajustables del juego. OJO: los clientes pueden leer este archivo, así
-- que no guardes secretos aquí. El servidor nunca debe fiarse de un valor que
-- le envíe un cliente.

return table.freeze({
	AUTOSAVE_INTERVAL = 60,
})
