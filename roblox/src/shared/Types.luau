--!strict
-- Tipos compartidos. Lo que cruza la frontera cliente/servidor (datos de los
-- remotes, perfil del jugador) se define aquí para que ambos lados coincidan.

export type PlayerProfile = {
	version: number,
	coins: number,
}

return nil
