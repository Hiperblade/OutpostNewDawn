import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { readData } from "../../helpers/files.js";
import { workData as dataFor, workGame as gameFor } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

const workData = (changes) => dataFor(data, changes);
const workGame = (gameData, items, cargo) => gameFor({ mission, data: gameData, items, cargo });

/** Fa passare `turns` turni; restituisce l'ultimo resoconto. */
function play(game, turns)
{
	let report = null;
	for(let i = 0; i < turns; i++)
	{
		report = game.advanceTurn();
	}
	return report;
}

const lostIn = (report) => report.facts.find((fact) => fact.type === "materialsLost")?.materials;

test("l'eccedenza del turno oltre la capacità si perde e finisce nel resoconto; ciò che c'era già resta", () =>
{
	// La Fonderia conserva 10 Barre di Ferro nella sua scorta interna e ne produce 3 a turno.
	const gameData = workData({ smelter: { consumption: {}, production: { ironBar: 3 } } });
	const { game } = workGame(gameData, ["smelter"], { metalOre: 50 });
	play(game, 3);
	assert.equal(game.getState().stock.ironBar, 9);
	const report = play(game, 1);
	assert.equal(game.getState().stock.ironBar, 10);
	assert.deepEqual(lostIn(report), { ironBar: 2 });
	// Il metallo del carico è arrivato senza nessuna capacità, ma non era eccedenza del turno: resta.
	assert.equal(game.getState().stock.metalOre, 50);
});

test("i materiali di uno spazio ne condividono la capacità, in ordine; la capacità conta anche da spento", () =>
{
	const gameData = workData({
		goodsFactory: { staff: 0, consumption: {}, production: { goods: 60, mediKit: 60 } },
		warehouse: { consumption: {}, capacity: { storage: 100 } }
	});
	gameData.buildings.cargoModule.operation = {};
	const { game, ids: [, warehouse] } = workGame(gameData, ["goodsFactory", "warehouse"]);
	assert.equal(game.turnOff(warehouse), "ok");
	const report = play(game, 1);
	assert.deepEqual([game.getState().stock.goods, game.getState().stock.mediKit], [60, 40]);
	assert.deepEqual(lostIn(report), { mediKit: 20 });
});

test("il Trattamento scarti smaltisce gli scarti fino a ciò che può; senza scarti lavora lo stesso", () =>
{
	const gameData = workData({ wasteTreatment: { consumption: {}, disposal: { fusionWaste: 5 } } });
	const { game, ids: [plant] } = workGame(gameData, ["wasteTreatment"], { fusionWaste: 12, radioactiveWaste: 3 });
	assert.deepEqual(game.getForecastReport().work[plant].consumption, { fusionWaste: 5 });
	play(game, 2);
	assert.equal(game.getState().stock.fusionWaste, 2);
	assert.deepEqual(game.getForecastReport().work[plant], { efficiency: 1, production: {}, consumption: { fusionWaste: 2 }, reasons: [] });
	play(game, 1);
	assert.equal(game.getForecastReport().work[plant].efficiency, 1, "senza scarti non è fermo");
	assert.equal(game.getState().stock.radioactiveWaste, 3, "gli scarti radioattivi si possono solo stoccare");
});

test("chi smaltisce gli scarti lavora dopo chi li produce, anche se la priorità direbbe il contrario", () =>
{
	const gameData = workData({
		smelter: { priority: 9999, consumption: {}, production: { ironBar: 3 }, waste: { fusionWaste: 4 } },
		wasteTreatment: { consumption: {}, disposal: { fusionWaste: 5 } }
	});
	const { game, ids: [, plant] } = workGame(gameData, ["smelter", "wasteTreatment"]);
	assert.deepEqual(game.getForecastReport().work[plant].consumption, { fusionWaste: 4 });
	assert.deepEqual(game.getFullNeeds(plant).consumption, { fusionWaste: 5 }, "lo smaltimento pieno sta nel consumo, come nel resoconto");
});

test("il bilancio dei materiali del turno previsto: produzione, consumo, scorta, capacità, perdite e chi produce", () =>
{
	// Con un Magazzino il Magazzino ha posto, ma i suoi materiali che non ci sono restano fuori.
	const gameData = workData({ smelter: { consumption: {}, production: { ironBar: 3 } }, warehouse: { consumption: {} } });
	const { game, ids: [smelter] } = workGame(gameData, ["smelter", "warehouse"], { metalOre: 50 });
	play(game, 3);
	const rows = game.getMaterialBalance();
	assert.deepEqual(rows.find((row) => row.material === "ironBar"), {
		material: "ironBar",
		space: null,
		production: 3,
		consumption: 0,
		stock: 10,
		capacity: 10,
		lost: 2,
		producers: [{ id: smelter, item: "smelter", amount: 3 }],
		consumers: []
	});
	assert.equal(rows.find((row) => row.material === "metalOre").stock, 50);
	assert.ok(!rows.some((row) => ["power", "controlUnit", "roboWorker"].includes(row.material)), "niente energia, flussi, robot");
	assert.ok(!rows.some((row) => row.material === "food"), "solo i materiali che ci sono, si muovono o hanno una scorta interna");
	assert.ok(!rows.some((row) => row.material === "goods"), "un materiale del Magazzino che non c'è sta solo negli Spazi");
});

test("gli spazi: Magazzino, Rimesse e Aree di Stoccaggio con occupato, capacità e contenuto; gli scarti del turno", () =>
{
	const gameData = workData({
		goodsFactory: { staff: 0, consumption: {}, production: { goods: 60, mediKit: 60 } },
		warehouse: { consumption: {}, capacity: { storage: 100 } },
		wasteTreatment: { consumption: {}, disposal: { fusionWaste: 5 } }
	});
	gameData.buildings.cargoModule.operation = {};
	const { game } = workGame(gameData, ["goodsFactory", "warehouse", "wasteTreatment"], { fusionWaste: 12 });
	const { spaces, waste } = game.getSpaces();
	assert.deepEqual(spaces.find((space) => space.space === "storage"), {
		space: "storage",
		used: 100,
		capacity: 100,
		contents: [{ material: "goods", amount: 60 }, { material: "mediKit", amount: 33 }, { material: "fusionWaste", amount: 7 }]
	});
	assert.deepEqual(spaces.find((space) => space.space === "garage"), {
		space: "garage", used: 50, capacity: 0, contents: [{ material: "roboWorker", amount: 50 }]
	});
	assert.deepEqual(spaces.map((space) => space.space), ["storage", "garage", "radioactive"]);
	assert.deepEqual(waste, { produced: 0, disposed: 5 });
});
