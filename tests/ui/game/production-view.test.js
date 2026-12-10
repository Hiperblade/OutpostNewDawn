import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { buildGameView } from "../../../ui/game/game-view.js";
import { createPointer, withPageToggled, withRecipeSelected } from "../../../ui/game/pointer.js";
import { readData } from "../../helpers/files.js";
import { landedGame, workData, workGame } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

const productionPointer = (recipe = null) => withRecipeSelected(withPageToggled(createPointer(), "production"), recipe);

test("il pannello della produzione c'è solo aperto, con tutte le ricette sbloccate e la loro illustrazione", () =>
{
	const { game } = landedGame({ mission, data });
	assert.equal(buildGameView(game, data, createPointer()).production, null);
	const { list, info } = buildGameView(game, data, productionPointer()).production;
	assert.deepEqual(list.map((row) => row.recipe), ["roboWorker", "dozer", "miner", "digger", "explorer"]);
	assert.equal(list[1].image, "images/illustrations/Robo-Dozer.png");
	assert.equal(list.find((row) => row.recipe === "miner").image, null, "il Robo-Miner non ha illustrazione");
	assert.equal(info, null);
});

test("una riga ha posseduti, avanzamento, quantità e turni; le informazioni della ricetta scelta; le industrie", () =>
{
	const gameData = workData(data, {
		industrialFactory: { consumption: {}, staff: 0, production: { standardUnit: 1 } },
		roboRemittance: { consumption: {}, capacity: { garage: 100 } },
		warehouse: { consumption: {} }
	});
	const { game } = workGame({ mission, data: gameData, items: ["industrialFactory", "roboRemittance", "warehouse"], cargo: { metalOre: 10 } });
	game.setQuantity("dozer", 2);
	game.advanceTurn();
	const production = buildGameView(game, gameData, productionPointer("dozer")).production;
	assert.deepEqual(production.list[1], {
		recipe: "dozer", image: "images/illustrations/Robo-Dozer.png", owned: 0, quantity: 2, progress: 1, points: 2,
		percent: 50, turnsLeft: 1, blocked: null, missing: []
	});
	assert.deepEqual(production.info, {
		recipe: "dozer",
		image: "images/illustrations/Robo-Dozer.png",
		points: 2,
		progress: 1,
		turnsLeft: 1,
		costPerPoint: { labor: 1, standardUnit: 1, metalOre: 4 },
		result: { dozer: 1, fusionWaste: 2, toxicWaste: 1 }
	});
	assert.deepEqual(production.industries.units, [{ unit: "standardUnit", produced: 1, used: 1, active: 1, stopped: 0, idle: 0 }]);
	assert.deepEqual(production.industries.buildings.map((each) => each.building), ["industrialFactory"]);
});
