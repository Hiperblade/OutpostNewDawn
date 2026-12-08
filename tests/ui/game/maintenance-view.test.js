import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { buildGameView } from "../../../ui/game/game-view.js";
import { createGame } from "../../../core/game/game.js";
import { readData } from "../../helpers/files.js";
import { maintenanceGame as gameFor } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

const maintenanceGame = (repairUnit, teams) => gameFor({ mission, data, repairUnit, teams });

test("la Barra della colonia ha la copertura della manutenzione: 100 solo se piena, gialla dalla soglia in su, rossa sotto", () =>
{
	const levelAt = (repairUnit) =>
	{
		const { game, gameData } = maintenanceGame(repairUnit);
		return buildGameView(game, gameData).maintenance;
	};
	assert.deepEqual(levelAt(150), { percent: 100, level: "ok", available: 150, needed: 100 });
	assert.deepEqual(levelAt(99), { percent: 99, level: "warning", available: 99, needed: 100 });
	assert.deepEqual(levelAt(80), { percent: 80, level: "warning", available: 80, needed: 100 });
	assert.deepEqual(levelAt(79), { percent: 79, level: "danger", available: 79, needed: 100 });
});

test("prima dell'atterraggio la Barra della colonia non ha la manutenzione", () =>
{
	const game = createGame({ mission, data, cargo: {}, seed: 9 });
	assert.equal(buildGameView(game, data).maintenance, null);
});

test("il Report ha la manutenzione: copertura, squadre d'emergenza ed edifici danneggiati con l'integrità", () =>
{
	const { game, gameData, center } = maintenanceGame(40, 1);
	const { maintenance } = buildGameView(game, gameData, { reportOpen: true }).report;
	assert.deepEqual([maintenance.needed, maintenance.available, maintenance.percent, maintenance.level], [100, 40, 40, "danger"]);
	assert.deepEqual(maintenance.teams, { used: 1, available: 1 });
	assert.ok(maintenance.damaged.some((entry) => entry.id === center && entry.item === "maintenanceCenter" && entry.maxIntegrity === 1000));
});
