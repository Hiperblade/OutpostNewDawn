import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { buildGameView } from "../../../ui/game/game-view.js";
import { createGame } from "../../../core/game/game.js";
import { readData } from "../../helpers/files.js";
import { populationGame, untilArrival, landedGame } from "../../helpers/game.js";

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
	const { population, food } = buildGameView(game, gameData, { page: "report" }).report;
	assert.equal(population.total, 5);
	assert.deepEqual(population.phases, { infant: 0, student: 0, universityStudent: 0, worker: 5, retiree: 0, clone: 0 });
	assert.equal(population.sick, 0);
	assert.deepEqual(population.preparing, [{ id: ids.cryoCenter, item: "cryoCenter", kind: "awakened", points: 4, work: 8 }]);
	assert.deepEqual(population.deaths, { starvation: 0, suffocation: 0, retirees: 0, clones: 0 });
	assert.equal(population.level, "ok");

	assert.equal(food.production, 10);
	assert.equal(food.colonists, 5);
	assert.equal(food.clones, 0);
	assert.deepEqual(food.producers, [{ id: ids.agridome, item: "agridome", amount: 10 }]);
	assert.equal(food.level, "ok");
});

test("la Barra della colonia ha benessere, rosso sotto il pieno, e felicità, gialla sotto la soglia dei coloni contenti", () =>
{
	const { game, gameData } = populationGame({ mission, data, cargo: { goods: 10 } });
	untilArrival(game);
	const { colony } = buildGameView(game, gameData);
	assert.deepEqual(colony.wellness, { percent: 0, level: "danger" });
	assert.deepEqual(colony.happiness, { percent: 25, level: "warning" });
});

test("il Report ha le Condizioni di vita: un bisogno per riga, con chi lo produce, e sussistenza, benessere e felicità", () =>
{
	const { game, gameData, ids } = populationGame({ mission, data });
	untilArrival(game);
	const { living } = buildGameView(game, gameData, { page: "report" }).report;
	assert.deepEqual(living.needs.map((need) => need.need), ["habitat", "housing", "medical", "education", "university", "recreation", "goods"]);
	const housing = living.needs.find((need) => need.need === "housing");
	assert.deepEqual([housing.needed, housing.available], [5, 16]);
	assert.deepEqual(housing.producers, [{ id: ids.residential, item: "residential", amount: 16 }]);
	assert.deepEqual([living.subsistence, living.wellness, living.happiness], [100, 0, 0]);
	assert.equal(living.level, "danger");
});

test("il pannello di un edificio che fa arrivare persone ha l'interruttore di colonia del suo tipo", () =>
{
	const { game, gameData, ids } = populationGame({ mission, data });
	const tile = game.getState().buildings.find((building) => building.id === ids.cryoCenter);
	const { panel } = buildGameView(game, gameData, { selected: { x: tile.x, y: tile.y } });
	assert.deepEqual(panel.colonySwitch, { target: "awakened", on: true });
	assert.equal(panel.on, null, "al posto del suo interruttore");
});

test("la Barra della colonia ha l'energia: il margine del turno previsto, verde se basta", () =>
{
	const { game } = landedGame({ mission, data });
	game.advanceTurn();
	game.advanceTurn();
	// Il Modulo d'Atterraggio produce 100; il Modulo e le sue parti ne chiedono 4.
	assert.deepEqual(buildGameView(game, data).colony.energy, { margin: 96, production: 100, demand: 4, reserve: 0, capacity: 0, level: "ok" });
});
