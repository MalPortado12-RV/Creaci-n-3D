# Roblox3D

Base de un juego de Roblox. El código vive en esta carpeta como archivos
`.luau` y [Rojo](https://rojo.space) lo copia a Roblox Studio mientras trabajas.

## Sincronizar con Roblox Studio

### 1. Preparar tu computadora (solo la primera vez)

1. Instala [Roblox Studio](https://create.roblox.com/) y [Git](https://git-scm.com/).
2. Instala [Rokit](https://github.com/rojo-rbx/rokit#installation), que se
   encarga de instalar las demás herramientas. Después cierra la terminal y abre
   otra.
3. Descarga el repositorio y entra en esta carpeta:

   ```sh
   git clone https://github.com/MalPortado12-RV/Creaci-n-3D.git
   cd Creaci-n-3D/roblox
   ```

4. Instala las herramientas en las versiones que fija `rokit.toml`. Acepta
   cuando pregunte si confías en ellas:

   ```sh
   rokit install
   ```

5. Con Roblox Studio cerrado, instala el plugin de Rojo:

   ```sh
   rojo plugin install
   ```

### 2. Conectar (cada vez que trabajes)

1. En la terminal, dentro de `roblox/`, ejecuta `rojo serve` y déjala abierta.
2. En Roblox Studio, crea un juego con la plantilla **Baseplate** o abre el tuyo.
3. En la pestaña **Plugins**, pulsa **Rojo** y luego **Connect**. La dirección
   debe ser `localhost` y el puerto `34872`.
4. Comprueba en el **Explorer** que aparecen `ReplicatedStorage/Shared`,
   `ServerScriptService/Server` y `StarterPlayer/StarterPlayerScripts/Client`.
5. Pulsa **Play** y abre la ventana **Output**. Debes ver:

   ```text
   [Roblox3D] servidor iniciado (0 sistemas)
   [Roblox3D] cliente iniciado (0 controladores)
   ```

Edita los scripts en los archivos de `src/`, no dentro de Studio: Rojo reemplaza
en Studio lo que cambies en esas tres carpetas. El mapa, los modelos y la
iluminación sí se hacen en Studio, y se guardan con el juego en Studio, no en
este repositorio.

## Dónde va cada cosa

| Carpeta | En Roblox | Contenido |
| --- | --- | --- |
| `src/shared` | `ReplicatedStorage/Shared` | Tipos, configuración y utilidades. El cliente puede leerlo todo |
| `src/server` | `ServerScriptService/Server` | Reglas y datos del juego. Un módulo por sistema en `Systems/` |
| `src/client` | `StarterPlayerScripts/Client` | Interfaz, efectos y controles. Un módulo por tema en `Controllers/` |

Para añadir un sistema, crea un módulo en `src/server/Systems/`, por ejemplo
`Saludo.luau`. Se carga solo al iniciar el juego:

```lua
--!strict
local Players = game:GetService("Players")

local Saludo = {}

-- init() prepara el módulo y no debe esperar. Es opcional.
function Saludo.init() end

-- start() se ejecuta cuando todos los módulos ya están preparados. Es opcional.
function Saludo.start()
	Players.PlayerAdded:Connect(function(player)
		print(`Hola, {player.Name}`)
	end)
end

return Saludo
```

Los controladores del cliente funcionan igual, en `src/client/Controllers/`.

## Comprobaciones

Ejecútalas dentro de `roblox/`. GitHub también las pasa en cada pull request que
toque esta carpeta, además de revisar los tipos.

```sh
stylua src          # corrige el formato
selene src          # busca errores comunes
rojo build -o juego.rbxlx   # construye el juego completo
```

## Añadir paquetes

1. Escribe el paquete en `[dependencies]` de `wally.toml` y ejecuta
   `wally install`.
2. La primera vez, añade esto dentro de `ReplicatedStorage` en
   `default.project.json`:

   ```json
   "Packages": { "$path": "Packages" }
   ```

3. Guarda en Git los cambios de `wally.toml`, `wally.lock` y
   `default.project.json`.
4. Añade `wally install` antes de `rojo build` en cualquier copia nueva del
   repositorio: la carpeta `Packages/` no se guarda en Git.
