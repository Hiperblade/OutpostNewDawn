import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { readData } from "../../helpers/files.js";
import { landedGame, clearRow, offset, levelTiles, buildingAt as at, completeAt } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

/** I dati con alcuni edifici sbloccati da subito, per provarli senza la ricerca. */
function dataWith(changes)
{
	const changed = structuredClone(data);
	for(const [item, { placement = {}, ...rest }] of Object.entries(changes))
	{
		Object.assign(changed.buildings[item], { alwaysAvailable: true, ...rest });
		Object.assign(changed.buildings[item].placement, placement);
	}
	return changed;
}

test("un edificio con più parti si piazza se tutte le parti sono libere e spianate", () =>
{
	const gameData = dataWith({ terraformerAdv: {} });
	const { game, center } = landedGame({ mission, data: gameData });
	const [first, second] = levelTiles(game, clearRow(game, center, 2));
	// Il Terraformatore Avanzato ha una seconda parte in x+1: con la prima casella spianata non basta.
	assert.equal(game.canPlace("terraformerAdv", second, "surface").reason, "notLevelled");
	assert.equal(game.place("terraformerAdv", first, "surface"), "ok");
	assert.equal(game.canPlace("pipeSurface", second, "surface").reason, "occupied", "anche la seconda parte occupa la sua casella");
});

test("un edificio su due strati chiede la casella di sotto rivelata, ma spianata solo quella di sopra", () =>
{
	const gameData = dataWith({ tokamak: {} });
	gameData.buildings.verticalPipeSurface.lifecycle.revealsNearTiles = 40;
	const { game, center } = landedGame({ mission, data: gameData });
	const [tile] = levelTiles(game, clearRow(game, center, 1, 5));
	assert.equal(game.canPlace("tokamak", tile, "surface").reason, "notRevealed");

	// Un Condotto verticale accanto alla rete rivela il sottosuolo intorno.
	const pipe = [[0, -2], [2, -1], [1, -2], [-2, 0], [-2, 1], [0, 2]].map(([dx, dy]) => offset(center, dx, dy))
		.find((candidate) => game.canPlace("dozer", candidate, "surface") === "ok");
	levelTiles(game, [pipe]);
	assert.equal(game.place("verticalPipeSurface", pipe, "surface"), "ok");
	completeAt(game, pipe);
	assert.equal(game.place("tokamak", tile, "surface"), "ok");
	assert.deepEqual(game.getParts("tokamak", tile, "surface").map((part) => part.layer), ["surface", "underground"]);
});

test("un edificio che chiede una risorsa va sul suo giacimento; altrove ha il motivo missingResource", () =>
{
	const gameData = dataWith({ smelter: { placement: { requires: "metal", levelGround: false } } });
	const { game, center } = landedGame({ mission, data: gameData });
	const metal = game.getState().site.resources.find((r) => r.type === "metal" && r.layer === "surface" && !at(game, r));
	const [elsewhere] = clearRow(game, center, 1);
	assert.deepEqual(game.canPlace("smelter", elsewhere, "surface"),
		{ reason: "missingResource", data: { x: elsewhere.x, y: elsewhere.y, layer: "surface", resource: "metal" } });
	assert.equal(game.canPlace("pipeSurface", metal, "surface").reason, "resource", "gli altri edifici non vanno sul giacimento");
	assert.equal(game.place("smelter", metal, "surface"), "ok");
});

test("gli edifici piazzabili in uno strato hanno il loro problema, o null; mai ciò che si dispiega o va in orbita", () =>
{
	const { game } = landedGame({ mission, data });
	const surface = game.getBuildableItems("surface");
	const byItem = Object.fromEntries(surface.map((entry) => [entry.item, entry.problem]));
	assert.equal(byItem.warehouse, null);
	assert.equal(byItem.pipeSurface, null);
	assert.deepEqual(byItem.landingModule, { reason: "limit", data: { item: "landingModule", limit: 1 } });
	assert.ok(!("pipeUnderground" in byItem), "solo gli edifici dello strato");
	assert.ok(!("cargoModule" in byItem), "mai ciò che si dispiega");
	assert.ok(!("miningSatellite" in byItem), "mai ciò che va sulla mappa orbitale");
	assert.ok(!("tokamak" in byItem), "solo gli edifici sbloccati");
	assert.ok(game.getBuildableItems("underground").some((entry) => entry.item === "pipeUnderground"));
});

test("un edificio che costa più di quanto c'è in magazzino ha il motivo missingMaterials", () =>
{
	const gameData = dataWith({ warehouse: {} });
	gameData.buildings.warehouse.placement.cost = { metalOre: 1000000 };
	const { game } = landedGame({ mission, data: gameData });
	const warehouse = game.getBuildableItems("surface").find((entry) => entry.item === "warehouse");
	assert.equal(warehouse.problem.reason, "missingMaterials");
});

test("lo stato di un edificio: cantiere, attivo o scollegato", () =>
{
	const { game, center } = landedGame({ mission, data });
	const commandCenter = at(game, offset(center, -1, -1));
	assert.equal(game.getBuildingStatus(commandCenter.id), "construction");
	assert.equal(game.getBuildingStatus(at(game, center).id), "active", "il Modulo d'Atterraggio è completo");

	const [tile] = levelTiles(game, clearRow(game, center, 1));
	game.place("pipeSurface", tile, "surface");
	game.advanceTurn();
	assert.equal(game.getBuildingStatus(at(game, tile).id), "disconnected");
});
