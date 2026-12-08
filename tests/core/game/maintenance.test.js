import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { readData } from "../../helpers/files.js";
import { maintenanceGame as gameFor, landedGame, clearRow, levelTiles, buildingAt } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

const maintenanceGame = (repairUnit, teams) => gameFor({ mission, data, repairUnit, teams });

const integrityOf = (game, id) => game.getState().buildings.find((building) => building.id === id).integrity;

test("la manutenzione paga gli edifici e i cantieri collegati: la copertura è il disponibile sul necessario", () =>
{
	const { game } = maintenanceGame(150);
	const maintenance = game.getMaintenance();
	assert.deepEqual([maintenance.needed, maintenance.available, maintenance.coverage], [100, 150, 1]);
	assert.equal(maintenance.damage, 0);
});

test("sotto la soglia di copertura ogni edificio collegato perde integrità, di più quanto meno è coperto", () =>
{
	// Copertura 40%: metà della soglia, quindi metà del danno pieno.
	const { game, center } = maintenanceGame(40);
	const forecast = game.getMaintenance();
	assert.equal(forecast.coverage, 0.4);
	assert.equal(forecast.damage, 50);
	const before = integrityOf(game, center);
	const report = game.advanceTurn();
	assert.equal(integrityOf(game, center), before - 50);
	assert.ok(report.facts.some((fact) => fact.type === "maintenanceDamage" && fact.damage === 50 && fact.percent === 40));
	assert.ok(game.getMaintenance().damaged.some((entry) => entry.id === center && entry.integrity === before - 100),
		"i danneggiati sono quelli della fine del turno previsto");
});

test("con la copertura piena si ripara; fra la soglia e la copertura piena non si ripara né si danneggia", () =>
{
	const { game, center } = maintenanceGame(100);
	const before = integrityOf(game, center);
	assert.equal(game.turnOff(center), "ok");
	game.advanceTurn();
	assert.equal(integrityOf(game, center), before - 100, "da spento il Centro non ripara: copertura 0, danno pieno");
	assert.equal(game.turnOn(center), "ok");
	game.advanceTurn();
	assert.equal(integrityOf(game, center), before - 80);

	const { game: partial, center: other } = maintenanceGame(90);
	const start = integrityOf(partial, other);
	partial.advanceTurn();
	assert.equal(integrityOf(partial, other), start);
});

test("le squadre d'emergenza riducono il danno di un quarto ciascuna e si consumano solo quelle che servono", () =>
{
	const { game } = maintenanceGame(40, 3);
	const { damage, teams } = game.getMaintenance();
	assert.equal(damage, 13, "50 meno tre quarti");
	assert.deepEqual(teams, { used: 3, available: 3 });

	const { game: covered } = maintenanceGame(150, 3);
	assert.deepEqual(covered.getMaintenance().teams, { used: 0, available: 3 }, "senza danno le squadre restano");

	const { game: plenty } = maintenanceGame(0, 6);
	assert.deepEqual([plenty.getMaintenance().damage, plenty.getMaintenance().teams], [0, { used: 4, available: 6 }]);
});

test("la riparazione si ferma all'integrità massima", () =>
{
	const { game, center } = maintenanceGame(150);
	for(let turn = 0; turn < 12; turn++)
	{
		game.advanceTurn();
	}
	assert.equal(integrityOf(game, center), 1000);
	assert.deepEqual(game.getMaintenance().damaged, []);
});

test("senza riparazioni a integrità 0 un edificio è distrutto; quelli indistruttibili restano", () =>
{
	const { game } = maintenanceGame(0);
	const pipes = () => game.getState().buildings.filter((building) => building.building === "pipeSurface").length;
	assert.equal(pipes(), 4);
	const reports = [];
	for(let turn = 0; turn < 9; turn++)
	{
		reports.push(game.advanceTurn());
	}
	assert.equal(pipes(), 0);
	assert.ok(reports.some((report) => report.facts.some((fact) => fact.type === "buildingDestroyed" && fact.item === "pipeSurface")));
	assert.ok(game.getState().buildings.some((building) => building.building === "cargoModule"), "il Modulo Cargo è indistruttibile");
});

test("uno scollegato non paga la manutenzione e perde il suo danno fisso", () =>
{
	const { game, center } = landedGame({ mission, data });
	const needed = game.getMaintenance().needed;
	const [tile] = levelTiles(game, clearRow(game, center, 1));
	assert.equal(game.place("pipeSurface", tile, "surface"), "ok");
	const pipe = buildingAt(game, tile).id;
	assert.equal(game.getMaintenance().needed, needed);
	const before = integrityOf(game, pipe);
	game.advanceTurn();
	assert.equal(integrityOf(game, pipe), before - 100);
});
