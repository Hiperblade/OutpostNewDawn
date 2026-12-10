import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { readData } from "../../helpers/files.js";
import { populationGame, untilArrival } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

const colony = (options) => populationGame({ mission, data, ...options });

const factOf = (report, type) => report.facts.find((fact) => fact.type === type);

test("il Centro Criogenico prepara l'arrivo col suo lavoro e risveglia 5 coloni, che consumano le capsule", () =>
{
	const { game, ids } = colony();
	assert.deepEqual(game.getPopulation().preparing, [{ id: ids.cryoCenter, item: "cryoCenter", kind: "awakened", points: 4, work: 8 }]);
	const report = untilArrival(game);
	assert.deepEqual(factOf(report, "colonistsArrived"), { type: "colonistsArrived", building: ids.cryoCenter, item: "cryoCenter", count: 5 });
	assert.equal(game.getState().stock.cryoCapsule, 15);
	const population = game.getPopulation().start;
	assert.equal(population.colonists, 5);
	assert.equal(population.phases.worker, 5, "chi esce dalle capsule è già un Lavoratore");
	assert.deepEqual(game.getPopulation().preparing[0].points, 4, "poi la preparazione riparte");
});

test("un arrivo può essere parziale: arrivano quanti ci stanno negli alloggi, nel cibo prodotto e nelle capsule", () =>
{
	assert.equal(factOf(untilArrival(colony({ housing: 3 }).game), "colonistsArrived").count, 3);
	assert.equal(factOf(untilArrival(colony({ food: 2 }).game), "colonistsArrived").count, 2);
	assert.equal(factOf(untilArrival(colony({ capsules: 4 }).game), "colonistsArrived").count, 4);
});

test("senza posto per nessuno l'arrivo aspetta, pronto; con l'aria non piena non arriva nessuno", () =>
{
	const { game } = colony({ food: 0 });
	game.advanceTurn();
	game.advanceTurn();
	game.advanceTurn();
	assert.equal(game.getPopulation().start.colonists, 0);
	assert.equal(game.getPopulation().preparing[0].points, 8);

	// I condotti ora chiedono aria: 4 condotti e niente Controllo Ambientale bastano a fermare tutto.
	const airless = colony({ habitat: 0, pipeHabitat: 1 }).game;
	assert.ok(game.getPopulation().airQuality === 1);
	assert.ok(airless.getPopulation().airQuality < 1);
	for(let turns = 0; turns < 3; turns++)
	{
		airless.advanceTurn();
	}
	assert.equal(airless.getPopulation().start.colonists, 0);
});

test("il censimento conta manodopera, adulti, lavoratori potenziali e attivi e il fabbisogno di cibo", () =>
{
	const { game } = colony();
	untilArrival(game);
	const { start } = game.getPopulation();
	assert.equal(start.labor, 20, "5 Lavoratori da 4 punti");
	assert.equal(start.adults, 5);
	assert.equal(start.potentialWorkers, 5);
	assert.equal(start.activeWorkers, 5);
	assert.equal(start.foodNeed, 5);
	assert.equal(start.clones, 0);
	assert.equal(start.sick, 0);
});

test("la fase di vita si calcola dall'età: chi arriva alla soglia della pensione diventa Pensionato", () =>
{
	const { game } = colony({ population: { awakenedAge: 79, retireeDeathRate: 0 } });
	untilArrival(game);
	assert.equal(game.getPopulation().start.phases.worker, 5);
	game.advanceTurn();
	const { start } = game.getPopulation();
	assert.equal(start.phases.retiree, 5);
	assert.equal(start.labor, 10, "un Pensionato dà metà manodopera");
	assert.equal(start.adults, 0);
});

test("i Pensionati muoiono di vecchiaia con la loro probabilità", () =>
{
	const { game } = colony({ population: { awakenedAge: 80, retireeDeathRate: 1 } });
	untilArrival(game);
	const report = game.advanceTurn();
	assert.deepEqual(factOf(report, "retireeDeaths"), { type: "retireeDeaths", count: 5 });
	assert.equal(game.getPopulation().start.colonists, 0);
});

test("senza cibo si muore di fame: muoiono le persone che la sussistenza, meno la resilienza, non copre", () =>
{
	// 10 coloni; poi la serra si spegne e si mangia ciò che è avanzato.
	const { game, ids } = colony({ food: 10 });
	untilArrival(game);
	untilArrival(game);
	assert.equal(game.getPopulation().start.colonists, 10);
	assert.equal(game.turnOff(ids.agridome), "ok");
	let people = 10;
	for(let turns = 0; turns < 10 && people > 0; turns++)
	{
		const { subsistence } = game.getPopulation();
		const report = game.advanceTurn();
		// morti = persone × (1 − resilienza − sussistenza), per difetto, mai meno di zero.
		const expected = Math.max(0, Math.floor(people * (0.9 - subsistence) + 1e-9));
		assert.equal(factOf(report, "starvationDeaths")?.count ?? 0, expected);
		people -= expected;
		assert.equal(game.getPopulation().start.colonists, people);
	}
	assert.equal(game.getState().stock.food, 0);
	assert.ok(people < 10);
});

test("con l'habitat che non basta agli edifici l'aria cala e i coloni muoiono soffocati", () =>
{
	// 4 condotti da 10: servono 40 di habitat, e il Controllo Ambientale spento non ne produce.
	const { game, ids } = colony({ pipeHabitat: 10 });
	untilArrival(game);
	assert.equal(game.turnOff(ids.environmentalControl), "ok");
	const population = game.getPopulation();
	assert.equal(population.airQuality, 0);
	assert.equal(population.subsistence, 0);
	const report = game.advanceTurn();
	assert.deepEqual(factOf(report, "suffocationDeaths"), { type: "suffocationDeaths", count: 4 });
});

test("i Pensionati muoiono per primi di fame", () =>
{
	// Il primo gruppo arriva già in pensione, il secondo a 25 anni (i dati cambiano fra i due arrivi).
	// Con la resilienza a 0,6 la fame uccide al massimo 4 persone su 10.
	// Senza imprevisti: un evento potrebbe uccidere anche i Lavoratori.
	const { game, gameData, ids } = colony({ mission: { ...mission, events: false }, food: 10, population: { awakenedAge: 80, retireeDeathRate: 0, resilience: 0.6 } });
	untilArrival(game);
	gameData.population.awakenedAge = 25;
	untilArrival(game);
	assert.deepEqual(game.getPopulation().start.phases, { infant: 0, student: 0, universityStudent: 0, worker: 5, retiree: 5 });
	assert.equal(game.turnOff(ids.agridome), "ok");
	let report;
	do
	{
		report = game.advanceTurn();
	}
	while(!factOf(report, "starvationDeaths"));
	const { phases } = game.getPopulation().start;
	assert.equal(phases.worker, 5, "i Lavoratori sono vivi");
	assert.equal(phases.retiree, 5 - factOf(report, "starvationDeaths").count);
});

test("il personale degli edifici viene dalla manodopera dei coloni; i cantieri usano quella che avanza e i robot", () =>
{
	const { game, ids } = colony({ items: ["school"], extra: { school: { consumption: {}, production: { educationUnit: 80 } } } });
	assert.deepEqual(game.getForecastReport().work[ids.school].reasons, [{ reason: "missingStaff" }]);
	untilArrival(game);
	const work = game.getForecastReport().work[ids.school];
	assert.equal(work.efficiency, 1, "5 Lavoratori bastano per 3 addetti");
	const { labor } = game.getForecastReport();
	assert.equal(labor.people, 20);
	assert.equal(labor.staff, 12);
	assert.equal(labor.available, labor.people + labor.robots);
});

test("quando il cibo cala e le scorte bastano per pochi turni arriva l'avviso", () =>
{
	const { game, ids } = colony({ food: 10 });
	untilArrival(game);
	untilArrival(game);
	assert.equal(game.turnOff(ids.agridome), "ok");
	const food = game.getFood();
	assert.equal(food.net, -10);
	assert.ok(food.turnsLeft < data.rules.warnings.foodTurns);
	assert.equal(food.short, true);
	assert.deepEqual(factOf(game.advanceTurn(), "foodShortage"), { type: "foodShortage", turns: food.turnsLeft });
});

test("il cibo previsto: produzione, consumo di coloni e cloni, scorte e turni di autonomia", () =>
{
	const { game, ids } = colony({ food: 10 });
	untilArrival(game);
	untilArrival(game);
	assert.equal(game.turnOff(ids.agridome), "ok");
	const food = game.getFood();
	assert.equal(food.production, 0);
	assert.equal(food.colonists, 10);
	assert.equal(food.clones, 0);
	assert.equal(food.stock, game.getForecast().stock.food ?? 0);
});
