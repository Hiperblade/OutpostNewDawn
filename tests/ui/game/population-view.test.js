import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { buildGameView } from "../../../ui/game/game-view.js";
import { createGame } from "../../../core/game/game.js";
import { readData } from "../../helpers/files.js";
import { populationGame, untilArrival } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

test("la Barra della colonia ha coloni, lavoratori, cloni, robot e malati, con la freccia dell'andamento", () =>
{
	const { game, gameData } = populationGame({ mission, data });
	game.advanceTurn();
	const before = buildGameView(game, gameData).colony;
	assert.deepEqual(before.colonists, { value: 5, trend: "up" }, "nel turno previsto arrivano 5 coloni");
	assert.deepEqual(before.workers, { value: 5, trend: "up" });
	assert.deepEqual(before.clones, { value: 0, trend: "same" });
	assert.deepEqual(before.sick, { value: 0, trend: "same" });
	assert.equal(before.robots.value, 50);
	game.advanceTurn();
	assert.deepEqual(buildGameView(game, gameData).colony.colonists, { value: 5, trend: "same" });
});

test("la Barra della colonia ha cibo, sussistenza e aria: rossi se il cibo finisce presto o se mancano", () =>
{
	const { game, gameData, ids } = populationGame({ mission, data, food: 10 });
	untilArrival(game);
	let { colony } = buildGameView(game, gameData);
	assert.equal(colony.food.level, "ok");
	assert.deepEqual(colony.subsistence, { percent: 100, level: "ok" });
	assert.deepEqual(colony.airQuality, { percent: 100, level: "ok" });
	assert.equal(game.turnOff(ids.agridome), "ok");
	({ colony } = buildGameView(game, gameData));
	assert.equal(colony.food.level, "danger");
	assert.ok(colony.food.turnsLeft < data.rules.warnings.foodTurns);

	// 4 condotti da 20: 50 di habitat su 80.
	const airless = populationGame({ mission, data, pipeHabitat: 20 });
	({ colony } = buildGameView(airless.game, airless.gameData));
	assert.deepEqual(colony.airQuality, { percent: 62, level: "danger" });
	assert.deepEqual(colony.subsistence, { percent: 62, level: "danger" });
});

test("prima dell'atterraggio la Barra della colonia non ha la popolazione", () =>
{
	const game = createGame({ mission, data, cargo: {}, seed: 9 });
	assert.equal(buildGameView(game, data).colony, null);
});

test("il Report ha le sezioni Popolazione e Cibo", () =>
{
	const { game, gameData, ids } = populationGame({ mission, data, food: 10 });
	untilArrival(game);
	const { population, food } = buildGameView(game, gameData, { reportOpen: true }).report;
	assert.equal(population.total, 5);
	assert.deepEqual(population.phases, { infant: 0, student: 0, universityStudent: 0, worker: 5, retiree: 0, clone: 0 });
	assert.equal(population.sick, 0);
	assert.deepEqual(population.preparing, [{ id: ids.cryoCenter, item: "cryoCenter", points: 4, work: 8 }]);
	assert.deepEqual(population.deaths, { starvation: 0, suffocation: 0, retirees: 0 });
	assert.equal(population.level, "ok");

	assert.equal(food.production, 10);
	assert.equal(food.colonists, 5);
	assert.equal(food.clones, 0);
	assert.deepEqual(food.producers, [{ id: ids.agridome, item: "agridome", amount: 10 }]);
	assert.equal(food.level, "ok");
});
