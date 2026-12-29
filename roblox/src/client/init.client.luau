--!strict
-- Único LocalScript del cliente. Carga los módulos de Controllers/ y los arranca.

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Bootstrap = require(Shared.Util.Bootstrap)

local count = Bootstrap.run(script:WaitForChild("Controllers"))
print(`[Roblox3D] cliente iniciado ({count} controladores)`)
