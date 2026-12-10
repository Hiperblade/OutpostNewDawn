import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { readData } from "../../helpers/files.js";
import { landedGame, clearRow, offset, levelTiles, buildingAt as at, workData, workGame } from "../../helpers/game.js";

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

test("un edificio senza terreno spianato e su due strati: la parte di sotto va anche su una casella nascosta; completato, rivela e spiana tutte le sue caselle", () =>
{
	// workData: il Tokamak si costruisce in un turno, senza terreno spianato; la riga di workGame è sgombra, non spianata.
	const { game } = workGame({ mission, data: workData(data, { tokamak: {} }), items: ["tokamak"] });
	const tokamak = game.getState().buildings.find((building) => building.building === "tokamak");
	assert.equal(tokamak.construction, null);
	const { site } = game.getState();
	for(const part of game.getParts("tokamak", tokamak, "surface"))
	{
		const index = part.x + part.y * site.size.x;
		assert.equal(site.layers[part.layer][index], 0, `spianata in ${part.layer}`);
		assert.ok(part.layer === "surface" || site.revealed[part.layer].includes(index), `rivelata in ${part.layer}`);
	}
	assert.ok(game.getParts("tokamak", tokamak, "surface").some((part) => part.layer === "underground"));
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
