--!strict
-- Único Script del servidor. Carga los módulos de Systems/ y los arranca.

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Bootstrap = require(ReplicatedStorage.Shared.Util.Bootstrap)

local systems = script:FindFirstChild("Systems")
assert(systems, "Falta la carpeta Systems dentro de Server")

local count = Bootstrap.run(systems)
print(`[Roblox3D] servidor iniciado ({count} sistemas)`)
