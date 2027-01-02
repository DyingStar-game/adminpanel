extends SceneTree

## What Nebula needs to draw a mine as the game digs it: the settings of its plan, and a few plans worked out by the
## game's own code, for the tests of Nebula's copy (`src/mine/plan.ts`). Run by `mine.mjs`:
##
##   godot --headless --path <game> --script <this> -- <mine.json> <samples.json>

const MINES := "res://scenes/_universe/structures/industrial/mines/shaft/"
## The first one is a mine of a real world, beyond 32 bits like them all.
const SEEDS := [158414816274778, 1, 2, 3, 4, 42]


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	await process_frame
	var args := OS.get_cmdline_user_args()
	var plan: GDScript = load(MINES + "mine_layout.gd")
	var settings: Dictionary = plan.DEFAULTS.duplicate()
	# What the scene of a mine says otherwise.
	var scene: SceneState = (load(MINES + "mine_site.tscn") as PackedScene).get_state()
	for i in scene.get_node_property_count(0):
		var key := scene.get_node_property_name(0, i)
		if settings.has(key):
			settings[key] = scene.get_node_property_value(0, i)
	var samples := []
	for mine_seed: int in SEEDS:
		var layout: Dictionary = plan.generate(mine_seed, settings)
		samples.append({
			"seed": mine_seed,
			"style": layout["style"],
			"depth": layout["depth"],
			"levels": layout["levels"].map(func(l: Dictionary) -> float: return _m(l["y"])),
			"galleries": layout["galleries"].map(func(g: Dictionary) -> Array:
				var end: Vector3 = g["points"][-1]
				var dug: Vector3 = plan.point_at(g, g["initial_m"])
				return [g["level"], g["parent"], _m(g["branch_m"]), g["initial_m"], _m(dug.x), _m(dug.y), _m(dug.z),
					_m(end.x), _m(end.y), _m(end.z)]),
		})
	FileAccess.open(args[0], FileAccess.WRITE).store_string(JSON.stringify(settings))
	FileAccess.open(args[1], FileAccess.WRITE).store_string(JSON.stringify(samples))
	quit()


func _m(v: float) -> float:
	return snappedf(v, 0.001)
