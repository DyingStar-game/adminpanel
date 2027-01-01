extends SceneTree

## What Nebula needs to place the crowd of a village as the game does: its places, its streets, what stands in the way of a
## group, all worked out by the game's own code; then, for the tests, where the game puts a few citizens. Run by `crowd.mjs`:
##
##   godot --headless --path <game> --script <this> -- <layouts.json> <samples.json> <layout.tscn>...
##
## The game's classes are loaded once its autoloads are there: named here, they would be compiled too early.

const CROWD := "res://scenes/_universe/characters/crowd/"
## Cells kept around a street node: a group is never drawn further, its own width included.
const REACH_M := 6.5
const SAMPLE_SEED := "0:sample"
const SAMPLE_DAYS_S := [90000.0, 1440.0]
const SAMPLE_CITIZENS := 6000
const SAMPLE_RULES := "30.0;22.0;0.06;0;0;;0.0;0;1;0.0"


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	await process_frame
	var args := OS.get_cmdline_user_args()
	var places_of: GDScript = load(CROWD + "crowd_places.gd")
	var layouts := {}
	var samples := {}
	for path in args.slice(2):
		var places: Array = places_of.of_scene(path)
		var routes: RefCounted = places_of.routes_of_scene(path)
		layouts[path] = { "places": places.map(_place), "nodes": _nodes(routes), "edges": _edges(routes), "solid": _solid(routes) }
		layouts[path]["doors"] = _doors(places, routes)
		layouts[path]["walls"] = _walls(routes)
		samples[path] = _samples(places, routes)
	FileAccess.open(args[0], FileAccess.WRITE).store_string(JSON.stringify(layouts))
	FileAccess.open(args[1], FileAccess.WRITE).store_string(JSON.stringify(samples))
	quit()


func _m(v: float) -> float:
	return snappedf(v, 0.001)


func _at(v: Vector3) -> Array:
	return [_m(v.x), _m(v.z)]


func _place(place: Dictionary) -> Dictionary:
	var out := { "kind": place["kind"], "scene": place["scene"], "at": _at(place["pos"]) }
	if place.has("rooms"):
		out["rooms"] = place["rooms"].map(func(r: Dictionary) -> Array: return _at(r["room"]) + _at(r["front"]))
	if place.has("bounds"):
		var b: Rect2 = place["bounds"]
		out["bounds"] = [_m(b.position.x), _m(b.position.y), _m(b.end.x), _m(b.end.y)]
	return out


func _nodes(routes: RefCounted) -> Array:
	var out := []
	for v: Vector3 in routes._nodes:
		out.append_array(_at(v))
	return out


func _edges(routes: RefCounted) -> Array:
	var out := []
	for a in routes._adj.size():
		for e: Array in routes._adj[a]:
			if a < int(e[0]):
				out.append_array([a, e[0]])
	return out


## The doors its people shelter behind in a storm, each as the place in front of it (x, z, x, z...).
func _doors(places: Array, routes: RefCounted) -> Array:
	routes.shelters.build(places, routes)
	var out := []
	for v: Vector3 in routes.shelters.fronts:
		out.append_array(_at(v))
	return out


## What its people walk round to get to a door, cells of a metre, by row: [z, first x, last x, first x, last x...].
func _walls(routes: RefCounted) -> Array:
	var grid: RefCounted = routes.shelters
	var out := []
	for z in grid._h:
		var row := [z + grid._z0]
		var from := -1
		for x in grid._w + 1:
			var full: bool = x < grid._w and grid._solid[z * grid._w + x] != 0
			if full and from < 0:
				from = x
			elif not full and from >= 0:
				row.append_array([from + grid._x0, x - 1 + grid._x0])
				from = -1
		if row.size() > 1:
			out.append(row)
	return out


## The cells in the way near the streets, by row: [z, first x, last x, first x, last x...].
func _solid(routes: RefCounted) -> Array:
	var cell: float = routes.floors.CELL_M
	var reach := ceili(REACH_M / cell)
	var rows := {}
	for v: Vector3 in routes._nodes:
		var c := Vector2i(floori(v.x / cell), floori(v.z / cell))
		for x in range(-reach, reach + 1):
			for z in range(-reach, reach + 1):
				var at := c + Vector2i(x, z)
				if routes.floors._solid.has(at):
					(rows.get_or_add(at.y, {}) as Dictionary)[at.x] = true
	var out := []
	var zs := rows.keys()
	zs.sort()
	for z: int in zs:
		var xs: Array = rows[z].keys()
		xs.sort()
		var row := [z]
		for x: int in xs:
			if row.size() > 1 and row[-1] == x - 1:
				row[-1] = x
			else:
				row.append_array([x, x])
		out.append(row)
	return out


## [day, hour, citizen, x, z, hidden, activity] by turns, a citizen now and then.
func _samples(places: Array, routes: RefCounted) -> Array:
	var plan: GDScript = load(CROWD + "crowd_plan.gd")
	var rules: RefCounted = load(CROWD + "crowd_rules.gd").from_wire(SAMPLE_RULES)
	var out := []
	for day: float in SAMPLE_DAYS_S:
		for c in range(0, SAMPLE_CITIZENS, 61):
			var p: RefCounted = plan.profile(plan.seed_of(SAMPLE_SEED), c, places, routes, day, rules)
			for k in 6:
				var hour := snappedf(fmod(c * 0.37 + k * 4.0 + 0.01, 24.0), 0.0001)
				var at: Dictionary = plan.at(p, hour)
				out.append([day, hour, c] + _at(at["pos"]) + [1 if at["hidden"] else 0, at["activity"]])
	return out
