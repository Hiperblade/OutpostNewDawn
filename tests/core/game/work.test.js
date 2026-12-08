import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { readData } from "../../helpers/files.js";
import { workData as dataFor, workGame as gameFor, landedGame, clearRow, buildingAt } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

const workData = (changes) => dataFor(data, changes);
const workGame = (gameData, items, cargo) => gameFor({ mission, data: gameData, items, cargo });
const workOf = (game, id) => game.getForecastReport().work[id];

test("il rendimento è il valore più basso fra i materiali disponibili e moltiplica consumi e produzione", () =>
{
	// La bobina viene dopo la fonderia per priorità, ma produce l'energia che la fonderia consuma: lavora prima.
	const gameData = workData({
		electrostaticCoil: { priority: 9999, production: { power: 20 } },
		smelter: { consumption: { power: 40, metalOre: 5 }, production: { ironBar: 3 } }
	});
	const { game, ids: [coil, smelter] } = workGame(gameData, ["electrostaticCoil", "smelter"], { metalOre: 50 });
	assert.deepEqual(workOf(game, coil), { efficiency: 1, production: { power: 20 }, consumption: {}, reasons: [] });
	assert.deepEqual(workOf(game, smelter), {
		efficiency: 0.5,
		production: { ironBar: 1 },
		consumption: { power: 20, metalOre: 3 },
		reasons: [{ reason: "missingMaterial", material: "power" }]
	});
	game.advanceTurn();
	assert.equal(game.getState().stock.ironBar, 1);
	assert.equal(game.getState().stock.metalOre, 47);
});

test("la precedenza Alta passa prima; chi rifornisce un edificio con precedenza più alta la eredita", () =>
{
	const gameData = workData({
		electrostaticCoil: { priority: 9999, production: { power: 40 } },
		capacitor: { priority: 1, consumption: { power: 40 } },
		warehouse: { priority: 2, consumption: { power: 40 } }
	});
	const { game, ids: [, first, second] } = workGame(gameData, ["electrostaticCoil", "capacitor", "warehouse"]);
	assert.equal(workOf(game, first).efficiency, 1);
	assert.equal(workOf(game, second).efficiency, 0);

	// Con la precedenza Alta il Magazzino passa prima del Condensatore, e la bobina con lui.
	assert.equal(game.setPrecedence(second, "high"), "ok");
	assert.equal(game.getState().buildings.find((b) => b.id === second).precedence, "high");
	assert.equal(workOf(game, second).efficiency, 1);
	assert.equal(workOf(game, first).efficiency, 0);

	assert.deepEqual(game.setPrecedence(second, "urgent"), { reason: "invalidPrecedence", data: { value: "urgent" } });
	assert.deepEqual(game.setPrecedence(999, "low"), { reason: "unknownBuilding", data: { id: 999 } });
});

test("il resoconto ha tutti i motivi per cui un edificio non lavora: senza personale è fermo", () =>
{
	const gameData = workData({ goodsFactory: { staff: 5, consumption: { power: 40, mineralOre: 4 }, production: { goodsUnit: 30 } } });
	const { game, ids: [factory] } = workGame(gameData, ["goodsFactory"]);
	assert.deepEqual(workOf(game, factory), {
		efficiency: 0,
		production: {},
		consumption: {},
		reasons: [
			{ reason: "missingStaff" },
			{ reason: "missingMaterial", material: "power" },
			{ reason: "missingMaterial", material: "mineralOre" }
		]
	});
	assert.equal(game.getBuildingStatus(factory), "stopped");
});

test("un laboratorio a riposo non consuma: ciò che produce non serve a nessuno", () =>
{
	const gameData = workData({ electrostaticCoil: { production: { power: 100 } }, autoLab: {} });
	const { game, ids: [coil, lab] } = workGame(gameData, ["electrostaticCoil", "autoLab"]);
	assert.deepEqual(workOf(game, lab), { efficiency: 0, production: {}, consumption: {}, reasons: [{ reason: "idle" }] });
	assert.equal(game.getBuildingStatus(lab), "idle");
	assert.equal(workOf(game, coil).efficiency, 1, "chi produce energia non va a riposo");
});

test("un edificio spento non lavora e non consuma; la previsione si aggiorna subito", () =>
{
	const gameData = workData({
		electrostaticCoil: { production: { power: 40 } },
		capacitor: { priority: 1, consumption: { power: 40 } },
		warehouse: { priority: 2, consumption: { power: 40 } }
	});
	const { game, ids: [, first, second] } = workGame(gameData, ["electrostaticCoil", "capacitor", "warehouse"]);
	assert.equal(game.turnOff(first), "ok");
	assert.deepEqual(workOf(game, first), { efficiency: 0, production: {}, consumption: {}, reasons: [{ reason: "off" }] });
	assert.equal(game.getBuildingStatus(first), "off");
	assert.equal(workOf(game, second).efficiency, 1, "l'energia va a chi è acceso");
	assert.equal(game.turnOn(first), "ok");
	assert.equal(workOf(game, first).efficiency, 1);
	assert.deepEqual(game.turnOff(999), { reason: "unknownBuilding", data: { id: 999 } });
});

test("l'energia si conserva solo nei Condensatori; il resto va perso e i flussi ripartono da zero", () =>
{
	const gameData = workData({ capacitor: { capacity: { power: 300 } } });
	// Il Modulo d'Atterraggio produce energia e unità di controllo a ogni turno.
	gameData.buildings.landingModule.operation = { production: { power: 500, controlUnit: 4 } };

	const { game } = workGame(gameData, []);
	assert.equal(game.getState().stock.power ?? 0, 0, "senza Condensatori l'energia non resta");
	assert.ok(game.getLastReport().facts.some((fact) => fact.type === "materialsLost" && fact.materials.power === 500));
	assert.equal(game.getState().stock.controlUnit ?? 0, 0, "i flussi non si conservano");

	const { game: stored } = workGame(gameData, ["capacitor"]);
	stored.advanceTurn();
	assert.equal(stored.getState().stock.power, 300, "fino alla capacità dei Condensatori completati");
	assert.ok(stored.getLastReport().facts.some((fact) => fact.type === "materialsLost" && fact.materials.power === 500));
});

test("un Impianto a Microonde lavora solo con un Satellite a Microonde in orbita", () =>
{
	const gameData = workData({ microwavePlant: { consumption: { microwaveBeam: 1 }, production: { power: 500 } } });
	const without = workGame(gameData, ["microwavePlant"]);
	assert.deepEqual(workOf(without.game, without.ids[0]).reasons, [{ reason: "missingMaterial", material: "microwaveBeam" }]);
	const withSatellite = workGame(gameData, ["microwavePlant"], { microwaveSatellite: 1 });
	assert.equal(workOf(withSatellite.game, withSatellite.ids[0]).efficiency, 1);
});

test("il fabbisogno di energia conta l'energia che manca solo a chi lavora meno per l'energia, non a chi manca il personale", () =>
{
	const gameData = workData({
		electrostaticCoil: { priority: 9999, production: { power: 20 } },
		smelter: { consumption: { power: 40 }, production: { ironBar: 3 } },
		goodsFactory: { staff: 5, consumption: { power: 40 }, production: { goodsUnit: 30 } }
	});
	const { game, ids: [coil, smelter] } = workGame(gameData, ["electrostaticCoil", "smelter", "goodsFactory"]);
	assert.deepEqual(game.getEnergyBalance(), {
		production: 20,
		demand: 40,
		reserve: 0,
		capacity: 0,
		producers: [{ id: coil, item: "electrostaticCoil", amount: 20 }],
		consumers: [{ id: smelter, item: "smelter", amount: 20 }]
	});
});

test("anche i cantieri hanno la precedenza: con poca manodopera passa prima quello con la precedenza Alta", () =>
{
	const gameData = workData({ warehouse: {} });
	gameData.buildings.warehouse.construction.work = 8;
	// Un solo RoboWorker: 4 punti a turno, che vanno al Centro di Comando, primo per priorità.
	const { game, center } = landedGame({ mission, data: gameData, cargo: { roboWorker: 1 } });
	const [tile] = clearRow(game, center, 1);
	game.place("warehouse", tile, "surface");
	const site = buildingAt(game, tile).id;
	assert.deepEqual(workOf(game, site).reasons, [{ reason: "missingLabor" }]);
	assert.equal(game.setPrecedence(site, "high"), "ok");
	assert.deepEqual(workOf(game, site), { efficiency: 1, production: {}, consumption: {}, reasons: [] });
});
