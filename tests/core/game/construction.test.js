import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../../../core/game/game.js";
import { LEVELING } from "../../../core/map/site-generator.js";
import { loadData } from "../../../core/data/load.js";
import { readData } from "../../helpers/files.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");
const CARGO = { roboWorker: 10, dozer: 3, metalOre: 50, cryoCapsule: 50, miningSatellite: 1 };

/** Una partita con il Modulo d'Atterraggio già piazzato al centro della zona d'atterraggio. */
function landed({ cargo = CARGO, gameData = data } = {})
{
	const game = createGame({ mission, cargo, data: gameData, seed: 9 });
	const { landing } = game.getState().site;
	const center = { x: landing.x + 1, y: landing.y + 1 };
	assert.equal(game.place("landingModule", center, "surface"), "ok");
	return { game, center };
}

const byItem = (game, item) => game.getState().buildings.filter((b) => b.building === item);

/** I dati con un Centro di Comando che viene per primo e costa metallo a ogni turno di cantiere. */
function dataWithCostlyCommandCenter()
{
	const changed = structuredClone(data);
	Object.assign(changed.buildings.commandCenter, { priority: 5 });
	Object.assign(changed.buildings.commandCenter.construction, { work: 6, costPerTurn: { metalOre: 4 } });
	return changed;
}

test("i RoboWorker del carico scendono con il Modulo d'Atterraggio; il resto arriva al completamento", () =>
{
	const { game } = landed();
	assert.deepEqual(game.getState().stock, { roboWorker: 10 });
});

test("il cantiere riceve al massimo 4 punti a turno, anche se i robot ne darebbero di più", () =>
{
	const slow = structuredClone(data);
	slow.buildings.landingModule.construction.work = 12;
	const { game } = landed({ gameData: slow });
	game.advanceTurn();
	assert.deepEqual(byItem(game, "landingModule")[0].construction, { points: 4 });
});

test("senza robot né coloni il cantiere non avanza", () =>
{
	const { game } = landed({ cargo: { metalOre: 50 } });
	game.advanceTurn();
	assert.deepEqual(byItem(game, "landingModule")[0].construction, { points: 0 });
});

test("al completamento il Modulo dispiega i moduli di base come cantieri, sulle loro caselle spianate", () =>
{
	const { game, center } = landed();
	const report = game.advanceTurn();
	const state = game.getState();
	assert.equal(byItem(game, "landingModule")[0].construction, null);
	assert.ok(report.facts.some((fact) => fact.type === "buildingCompleted" && fact.item === "landingModule"));

	const expected = data.buildings.landingModule.lifecycle.deploys;
	const deployed = state.buildings.filter((b) => b.building !== "landingModule");
	assert.deepEqual(
		deployed.map((b) => [b.building, b.x - center.x, b.y - center.y, b.layer, b.construction]),
		expected.map((d) => [d.building, d.dx, d.dy, "surface", { points: 0 }])
	);
	for(const b of deployed)
	{
		assert.equal(state.site.layers.surface[b.x + b.y * state.site.size.x], LEVELING.levelled);
	}
});

test("al completamento arriva il carico iniziale; i satelliti restano in orbita", () =>
{
	const { game } = landed();
	const report = game.advanceTurn();
	assert.deepEqual(game.getState().stock, { roboWorker: 10, dozer: 3, metalOre: 50, cryoCapsule: 50 });
	assert.deepEqual(game.getState().cargo, {});
	assert.deepEqual(game.getState().orbit.satellites.map((satellite) => satellite.building), ["miningSatellite"]);
	assert.ok(report.facts.some((fact) => fact.type === "cargoDelivered"));
});

test("un cantiere paga il costo per turno in proporzione ai punti ricevuti", () =>
{
	const { game } = landed({ cargo: { roboWorker: 1, metalOre: 50 }, gameData: dataWithCostlyCommandCenter() });
	game.advanceTurn(); // il Modulo: 4 punti, poi il metallo arriva

	game.advanceTurn(); // il Centro di Comando: 4 punti su 6, costo pieno
	assert.deepEqual(byItem(game, "commandCenter")[0].construction, { points: 4 });
	assert.equal(game.getState().stock.metalOre, 46);

	game.advanceTurn(); // gli ultimi 2 punti: metà costo
	assert.equal(byItem(game, "commandCenter")[0].construction, null);
	assert.equal(game.getState().stock.metalOre, 44);
});

test("un cantiere senza i materiali resta fermo e la manodopera va al cantiere successivo", () =>
{
	const { game } = landed({ cargo: { roboWorker: 1 }, gameData: dataWithCostlyCommandCenter() });
	game.advanceTurn();
	const report = game.advanceTurn();
	assert.deepEqual(byItem(game, "commandCenter")[0].construction, { points: 0 });
	assert.deepEqual(byItem(game, "supportModule")[0].construction, { points: 4 });
	assert.ok(report.facts.some((fact) => fact.type === "constructionStalled" && fact.missing.metalOre === 4));
});
