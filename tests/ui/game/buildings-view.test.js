import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../../../core/game/game.js";
import { loadData } from "../../../core/data/load.js";
import { buildGameView } from "../../../ui/game/game-view.js";
import { readData } from "../../helpers/files.js";
import { landedGame, clearRow, levelTiles, offset } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

test("il selettore elenca gli edifici sbloccati dello strato, con categoria, immagine e motivo se ora non si piazzano", () =>
{
	const { game } = landedGame({ mission, data });
	const { buildables } = buildGameView(game, data);
	const warehouse = buildables.find((entry) => entry.item === "warehouse");
	assert.deepEqual(warehouse, { item: "warehouse", category: "production", image: "images/buildings/warehouse.gif", problem: null });
	assert.equal(buildables.find((entry) => entry.item === "landingModule").problem.reason, "limit");
	assert.ok(buildables.every((entry) => data.buildings[entry.item].placement.layer === "surface"));
	assert.ok(buildGameView(game, data, { layer: "deep" }).buildables.some((entry) => entry.item === "pipeDeep"));

	const before = buildGameView(createGame({ mission, data, seed: 3 }), data).buildables;
	assert.equal(before.find((entry) => entry.item === "landingModule").problem, null, "prima dell'atterraggio si piazza solo il Modulo");
	assert.ok(before.filter((entry) => entry.item !== "landingModule").every((entry) => entry.problem?.reason === "notLanded"), "gli altri si vedono, col motivo");
});

test("con un edificio scelto la mappa è in modalità di piazzamento, a casella singola; in un altro strato no", () =>
{
	const { game, center } = landedGame({ mission, data });
	const [tile] = levelTiles(game, clearRow(game, center, 1));
	const view = buildGameView(game, data, { building: "warehouse", hover: tile });
	assert.equal(view.building, "warehouse");
	assert.equal(view.placement.item, "warehouse");
	assert.equal(view.placement.mode, "single");
	assert.deepEqual(view.placement.preview.tiles, [{ x: tile.x, y: tile.y, ok: true }]);
	assert.deepEqual(view.placement.preview.sprites, [{ x: tile.x, y: tile.y, image: "images/buildings/warehouse.gif" }]);

	const underground = buildGameView(game, data, { building: "warehouse", layer: "underground" });
	assert.equal(underground.building, null);
	assert.equal(underground.placement, null);
});

test("il pannello di un edificio mostra immagine, nome, stato, avanzamento del cantiere e integrità", () =>
{
	const { game, center } = landedGame({ mission, data });
	const commandCenter = offset(center, -1, -1);
	const site = buildGameView(game, data, { selected: commandCenter }).panel;
	assert.deepEqual(site, {
		kind: "building",
		id: game.getBuildingAt(commandCenter, "surface").id,
		item: "commandCenter",
		image: "images/buildings/site_surface.gif",
		status: "construction",
		progress: { points: 0, work: data.buildings.commandCenter.construction.work },
		integrity: 1000,
		maxIntegrity: 1000,
		precedence: "normal",
		on: null,
		colonySwitch: null,
		work: null,
		demolish: null
	});
	const module = buildGameView(game, data, { selected: center }).panel;
	assert.equal(module.status, "active");
	assert.equal(module.progress, null);
});

test("un cantiere su più strati mostra in ogni strato l'immagine del cantiere di quello strato, anche nel pannello", () =>
{
	const { game, center } = landedGame({ mission, data });
	const pipe = [[0, -2], [2, -1], [1, -2], [-2, 0], [-2, 1], [0, 2]].map(([dx, dy]) => offset(center, dx, dy))
		.find((candidate) => game.canPlace("dozer", candidate, "surface") === "ok");
	levelTiles(game, [pipe]);
	assert.equal(game.place("verticalPipeSurface", pipe, "surface"), "ok");
	const spriteAt = (layer) => buildGameView(game, data, { layer }).buildings.find((each) => each.x === pipe.x && each.y === pipe.y).image;
	assert.equal(spriteAt("surface"), "images/buildings/site_surface.gif");
	assert.equal(spriteAt("underground"), "images/buildings/site_underground.gif");
	assert.equal(buildGameView(game, data, { layer: "underground", selected: pipe }).panel.image, "images/buildings/site_underground.gif");
});

test("il pannello di una casella mostra l'immagine del terreno o della risorsa, morfologia, turni di Ruspa e risorsa conosciuta; di una nascosta solo che lo è", () =>
{
	const { game, center } = landedGame({ mission, data });
	const [tile] = clearRow(game, center, 1);
	assert.deepEqual(buildGameView(game, data, { selected: tile }).panel,
		{ kind: "tile", hidden: false, morphology: "clear", leveling: 1, resource: null, image: "images/planets/terrains/terrain_desert_surface_clear.png" });
	assert.deepEqual(buildGameView(game, data, { selected: tile }).selected, { ...tile, layer: "surface" }, "la casella da centrare");

	assert.deepEqual(buildGameView(game, data, { selected: tile, layer: "underground" }).panel, { kind: "tile", hidden: true });

	// La missione di prova ha un satellite che rileva il metallo.
	const detected = createGame({ mission, data, seed: 3 });
	const metal = detected.getState().site.resources.find((r) => r.type === "metal");
	const panel = buildGameView(detected, data, { selected: metal }).panel;
	assert.equal(panel.resource, "metal");
	assert.equal(panel.image, `images/resources/${data.resources.metal.image}`);
});
