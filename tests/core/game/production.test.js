import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { readData } from "../../helpers/files.js";
import { landedGame, workData, workGame } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

/**
 * Una colonia con un'Industria che produce `standard` unità standard a turno, una Rimessa da `garage` posti e un
 * Magazzino da `storage`, senza personale né consumi. Il Modulo Cargo aggiunge 30 posti in Rimessa e 20 in Magazzino;
 * il carico porta 50 RoboWorker e `cargo`.
 */
function factoryGame({ standard = 3, garage = 100, storage = 100, cargo = {}, extra = {}, items = [], studies = {} } = {})
{
	const gameData = workData(data, {
		industrialFactory: { consumption: {}, staff: 0, production: { standardUnit: standard } },
		roboRemittance: { consumption: {}, capacity: { garage } },
		warehouse: { consumption: {}, capacity: { storage } },
		...extra
	});
	for(const [study, changes] of Object.entries(studies))
	{
		Object.assign(gameData.studies[study], changes);
	}
	const all = ["industrialFactory", "roboRemittance", "warehouse", ...items];
	const { game, ids } = workGame({ mission, data: gameData, items: all, cargo: { metalOre: 100, ...cargo } });
	return { game, gameData, ids: Object.fromEntries(all.map((item, i) => [item, ids[i]])) };
}

const entry = (game, recipe) => game.getProduction().find((each) => each.recipe === recipe);
const factOf = (report, type) => report.facts.find((fact) => fact.type === type);

test("la lista ha tutte le ricette sbloccate, nell'ordine dei dati e a quantità 0", () =>
{
	const { game } = landedGame({ mission, data });
	assert.deepEqual(game.getProduction().map((each) => [each.recipe, each.quantity]),
		[["roboWorker", 0], ["dozer", 0], ["miner", 0], ["digger", 0], ["explorer", 0]]);
});

test("setQuantity e reorder: quantità intere da 0 in su, solo ricette sbloccate, stesso elenco", () =>
{
	const { game } = landedGame({ mission, data });
	assert.equal(game.setQuantity("dozer", 3), "ok");
	assert.equal(entry(game, "dozer").quantity, 3);
	assert.deepEqual(game.setQuantity("dozer", -1), { reason: "invalidQuantity", data: { recipe: "dozer", quantity: -1 } });
	assert.deepEqual(game.setQuantity("dozer", 1.5), { reason: "invalidQuantity", data: { recipe: "dozer", quantity: 1.5 } });
	assert.deepEqual(game.setQuantity("goods", 1), { reason: "recipeLocked", data: { recipe: "goods" } });
	assert.deepEqual(game.setQuantity("pizza", 1), { reason: "unknownRecipe", data: { recipe: "pizza" } });
	const order = ["explorer", "digger", "miner", "dozer", "roboWorker"];
	assert.equal(game.reorder("production", order), "ok");
	assert.deepEqual(game.getProduction().map((each) => each.recipe), order);
	assert.deepEqual(game.reorder("production", ["dozer"]), { reason: "invalidOrder", data: { queue: "production" } });
});

test("una ricetta avanza in ordine di lista pagando manodopera, unità standard e materiali; finito un pezzo la quantità cala", () =>
{
	// La Ruspa: 2 punti, ogni punto 1 manodopera, 1 unità standard e 4 Minerale metallico.
	const { game } = factoryGame({ standard: 3 });
	game.setQuantity("dozer", 2);
	game.setQuantity("roboWorker", 5);
	const ore = game.getState().stock.metalOre;
	// Nella lista il RoboWorker viene prima: prende tutte e 3 le unità standard, un pezzo per unità.
	const report = game.advanceTurn();
	assert.deepEqual(report.production.advanced, { roboWorker: 3 });
	assert.deepEqual(report.production.completed, { roboWorker: 3 });
	assert.equal(entry(game, "roboWorker").quantity, 2);
	assert.equal(game.getState().stock.metalOre, ore - 6);
	assert.equal(game.getState().stock.roboWorker, 53);
	assert.deepEqual(factOf(report, "productionCompleted"), { type: "productionCompleted", recipe: "roboWorker", count: 3 });
	game.reorder("production", ["dozer", "roboWorker", "miner", "digger", "explorer"]);
	const next = game.advanceTurn();
	assert.deepEqual(next.production.advanced, { dozer: 3 }, "2 punti per la prima Ruspa e 1 per la seconda");
	assert.equal(entry(game, "dozer").quantity, 1);
	assert.equal(entry(game, "dozer").progress, 1);
});

test("una ricetta a 0 resta nella lista e non lavora; l'Industria sta a riposo se nessuno usa le sue unità", () =>
{
	const { game, ids } = factoryGame();
	assert.deepEqual(game.getForecastReport().work[ids.industrialFactory].reasons, [{ reason: "idle" }]);
	game.setQuantity("dozer", 1);
	assert.deepEqual(game.getForecastReport().work[ids.industrialFactory].reasons, []);
	game.setQuantity("dozer", 0);
	const report = game.advanceTurn();
	assert.deepEqual(report.production.advanced, {});
	assert.ok(entry(game, "dozer"));
});

test("un pezzo finito che non trova posto, anche solo per gli scarti, resta fermo e il resoconto lo segnala", () =>
{
	// Rimessa piena: 50 RoboWorker in 30 + 20 posti.
	const { game, ids } = factoryGame({ garage: 20 });
	game.setQuantity("roboWorker", 1);
	const report = game.advanceTurn();
	assert.deepEqual(factOf(report, "productionBlocked"), { type: "productionBlocked", recipe: "roboWorker", space: "garage" });
	assert.equal(entry(game, "roboWorker").blocked, "garage");
	assert.equal(entry(game, "roboWorker").progress, 1);
	assert.equal(entry(game, "roboWorker").quantity, 1);
	assert.deepEqual(game.getForecastReport().work[ids.industrialFactory].reasons, [{ reason: "idle" }], "fermo, non chiede altro");
	// La Ruspa ha posto in Rimessa ma i suoi scarti no: senza Magazzino si ferma anche lei.
	const { game: other } = factoryGame({ storage: 0, cargo: { goods: 20 } });
	other.setQuantity("dozer", 1);
	const blocked = other.advanceTurn();
	assert.deepEqual(factOf(blocked, "productionBlocked"), { type: "productionBlocked", recipe: "dozer", space: "storage" });
});

test("le ricette sbloccate da uno studio entrano in fondo alla lista, a quantità 0", () =>
{
	const { game } = factoryGame({
		extra: { autoLab: { consumption: {}, staff: 0, production: { researchAuto: 100 } } },
		items: ["autoLab"],
		studies: { chemistry: { requires: { studies: [], discoveries: [] }, costPerPoint: { researchAuto: 1 } } }
	});
	game.reorder("production", ["explorer", "digger", "miner", "dozer", "roboWorker"]);
	game.enqueue("chemistry");
	game.advanceTurn();
	assert.deepEqual(game.getProduction().map((each) => each.recipe), ["explorer", "digger", "miner", "dozer", "roboWorker", "goods"]);
	assert.equal(entry(game, "goods").quantity, 0);
});

test("la Partita dà la lista con quantità posseduta e turni stimati, e le industrie per unità", () =>
{
	const { game } = factoryGame({ standard: 1 });
	game.setQuantity("dozer", 1);
	assert.deepEqual(entry(game, "dozer"), {
		recipe: "dozer", quantity: 1, progress: 0, points: 2, owned: 0, advance: 1, turnsLeft: 2, blocked: null, missing: [],
		costPerPoint: { labor: 1, standardUnit: 1, metalOre: 4 }, result: { dozer: 1, fusionWaste: 2, toxicWaste: 1 }
	});
	assert.deepEqual(game.getIndustries(), {
		units: [{ unit: "standardUnit", produced: 1, used: 1, active: 1, stopped: 0, idle: 0 }],
		buildings: [{ building: "industrialFactory", active: 1, stopped: 0, idle: 0 }]
	});
});

test("una ricetta dice che cosa le manca: un'industria che produca un'unità del costo, o un materiale in magazzino", () =>
{
	// 2 Minerali Metallici: bastano per un punto di RoboWorker (2), non di Ruspa (4).
	const { game } = factoryGame({ cargo: { metalOre: 2 } });
	assert.deepEqual(entry(game, "roboWorker").missing, []);
	assert.deepEqual(entry(game, "dozer").missing, [{ material: "metalOre", reason: "stock" }]);

	// L'Industria produce un'altra unità: nessuno fa le unità standard.
	const { game: other } = factoryGame({ extra: { industrialFactory: { consumption: {}, staff: 0, production: { chemicalUnit: 1 } } } });
	assert.deepEqual(entry(other, "dozer").missing, [{ material: "standardUnit", reason: "facility" }]);
});
