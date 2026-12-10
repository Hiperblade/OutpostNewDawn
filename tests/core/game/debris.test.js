import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { loadGameText } from "../../../core/game/game.js";
import { readData } from "../../helpers/files.js";
import { workData, workGame } from "../../helpers/game.js";

const data = await loadData(readData);
const trial = await readData("missions/trial");

const factsOf = (report, type) => report.facts.filter((fact) => fact.type === type);

/** Un evento che parte di sicuro alla fine del turno `turn`, una volta sola. */
const sureEvent = (turn, effects) => ({ duration: 0, trigger: { probability: 1, once: true, conditions: [{ measure: "turn", value: turn }] }, effects });

/** Una colonia con un Tokamak (su due strati), una Ruspa e le unità di controllo; l'evento `event` della missione. */
function ruinedGame(event)
{
	const mission = { ...trial, events: false, missionEvents: { collapse: event } };
	const gameData = workData(data, { tokamak: { consumption: {}, production: {} } });
	// workData toglie la produzione ai moduli: il Modulo d'Atterraggio dà le unità di controllo per la Ruspa.
	gameData.buildings.landingModule.operation = { production: { controlUnit: 4 } };
	const { game, ids: [tokamak] } = workGame({ mission, data: gameData, items: ["tokamak"], cargo: { dozer: 1 } });
	const building = game.getState().buildings.find((each) => each.id === tokamak);
	return { game, gameData, tile: { x: building.x, y: building.y } };
}

test("un edificio distrutto lascia le Macerie su ogni parte: non ci si costruisce, la Ruspa le toglie e lascia il terreno spianato", () =>
{
	const { game, gameData, tile } = ruinedGame(sureEvent(2, [{ effect: "destroyInRadius", target: { building: "tokamak" }, radius: 0 }]));
	while(game.getState().buildings.some((each) => each.building === "tokamak"))
	{
		game.advanceTurn();
		assert.ok(game.getState().turn < 6, "il Tokamak non è stato distrutto");
	}
	const tokamakDebris = () => game.getState().site.debris.filter((each) => each.building === "tokamak");
	assert.deepEqual(tokamakDebris().map(({ layer }) => layer), ["surface", "underground"]);
	assert.equal(game.canPlace("pipeSurface", tile, "surface").reason, "occupied");
	assert.equal(game.canDemolish({ x: 0, y: 0 }, "surface").reason, "noBuilding");

	const saved = loadGameText(game.saveText(), { data: gameData });
	assert.deepEqual(saved.getState().site.debris, game.getState().site.debris, "il salvataggio le conserva");

	assert.equal(game.demolish(tile, "surface"), "ok");
	assert.equal(game.canDemolish(tile, "surface").reason, "alreadyDemolishing");
	const report = game.advanceTurn();
	assert.deepEqual(factsOf(report, "debrisCleared"), [{ type: "debrisCleared", ...tile, layer: "surface", item: "tokamak" }]);
	assert.deepEqual(tokamakDebris().map(({ layer }) => layer), ["underground"], "restano quelle del sottosuolo");
	const { site } = game.getState();
	assert.equal(site.layers.surface[tile.x + tile.y * site.size.x], 0);
});

test("un cratere cancella le Macerie della sua area; un salvataggio vecchio si carica senza Macerie; Macerie sconosciute no", () =>
{
	const { game } = ruinedGame(sureEvent(2, [
		{ effect: "destroyInRadius", target: { building: "tokamak" }, radius: 0 },
		{ effect: "changeTerrain", terrain: "rough" }
	]));
	game.advanceTurn();
	game.advanceTurn();
	game.advanceTurn();
	assert.ok(!game.getState().buildings.some((each) => each.building === "tokamak"));
	assert.deepEqual(game.getState().site.debris.map((each) => each.layer), ["underground"], "in superficie c'è il cratere");

	const old = JSON.parse(game.saveText());
	old.version = 3;
	delete old.state.site.debris;
	assert.deepEqual(loadGameText(JSON.stringify(old), { data: workData(data, { tokamak: {} }) }).getState().site.debris, []);

	const unknown = JSON.parse(game.saveText());
	unknown.state.site.debris[0].building = "teleporter";
	assert.deepEqual(loadGameText(JSON.stringify(unknown), { data }), { reason: "missingData", data: { kind: "buildings", ids: ["teleporter"] } },
		"Macerie di un edificio che i dati non hanno");
});
