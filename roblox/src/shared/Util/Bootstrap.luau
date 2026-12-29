--!strict
-- Arranque en dos fases, compartido por el servidor y el cliente:
--   1. init() de todos los módulos, en orden alfabético y sin esperas.
--   2. start() de todos los módulos, cada uno en su propio hilo.
-- Así ningún start() se ejecuta antes de que todos los módulos estén listos.

type Lifecycle = {
	init: (() -> ())?,
	start: (() -> ())?,
}

local Bootstrap = {}

function Bootstrap.run(folder: Instance): number
	local scripts: { ModuleScript } = {}
	for _, child in folder:GetChildren() do
		if child:IsA("ModuleScript") then
			table.insert(scripts, child)
		end
	end
	table.sort(scripts, function(a: ModuleScript, b: ModuleScript)
		return a.Name < b.Name
	end)

	local modules: { Lifecycle } = {}
	for _, moduleScript in scripts do
		table.insert(modules, (require)(moduleScript) :: Lifecycle)
	end

	for _, module in modules do
		if module.init then
			module.init()
		end
	end

	for _, module in modules do
		if module.start then
			task.spawn(module.start)
		end
	end

	return #modules
end

return Bootstrap
