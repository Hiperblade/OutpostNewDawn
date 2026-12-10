import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { createGame, loadGameText } from "../../../core/game/game.js";
import { MEASURES } from "../../../core/mission/measures/index.js";
import { readData } from "../../helpers/files.js";
import { workData, workGame, populationGame, untilArrival } from "../../helpers/game.js";

const data = await loadData(readData);
const trial = await readData("missions/trial");

const factsOf = (report, type) => report.facts.filter((fact) => fact.type === type);

/** La missione di prova senza eventi standard, con i suoi eventi e i suoi campi. */
const withEvents = (missionEvents, fields = {}) => ({ ...trial, events: false, missionEvents, ...fields });

/** Un evento che parte di sicuro alla fine del turno `turn`, una volta sola. */
const sureEvent = (turn, duration, effects, extra = {}) => ({
	duration, trigger: { probability: 1, once: true, conditions: [{ measure: "turn", value: turn }] }, effects, ...extra
});

/** Una colonia con una Bobina Elettrostatica, che produce 100 di energia per il fattore della troposfera. */
function coilGame(mission, changes = {})
{
	const gameData = workData(data, { electrostaticCoil: { consumption: {}, production: { power: 100 }, environment: "troposphere" }, ...changes });
	const { game, ids } = workGame({ mission, data: gameData, items: ["electrostaticCoil"] });
	return { game, gameData, coil: ids[0] };
}

test("i modificatori ambientali vengono dal tipo di pianeta e dalla missione; il fattore valore / 50 moltiplica la produzione", () =>
{
	const desert = coilGame(withEvents({}));
	assert.equal(desert.game.getEvents().environment.troposphere, 90, "Arida è desertica: troposfera 90");
	assert.deepEqual(desert.game.getForecastReport().work[desert.coil].production, { power: 180 }, "oltre il normale");

	const calm = coilGame(withEvents({}, { environment: { troposphere: 25 } }));
	assert.equal(calm.game.getEvents().environment.troposphere, 25);
	assert.deepEqual(calm.game.getForecastReport().work[calm.coil].production, { power: 50 });

	assert.throws(() => createGame({ mission: withEvents({}, { environment: { troposphere: 120 } }), data, seed: 1 }), /troposphere/);
});

test("un evento duraturo parte alla fine del turno, la previsione non lo svela, agisce dal turno dopo per la sua durata e una volta sola", () =>
{
	const { game, coil } = coilGame(withEvents({ gust: sureEvent(2, 2, [{ effect: "modifyEnvironment", modifier: "troposphere", value: 0 }]) }));
	assert.equal(game.getState().turn, 2);
	assert.deepEqual(factsOf(game.getForecastReport(), "eventStarted"), [], "la previsione salta i nuovi eventi");

	const start = game.advanceTurn();
	assert.deepEqual(factsOf(start, "eventStarted"), [{ type: "eventStarted", event: "gust", turns: 2 }]);
	assert.deepEqual(start.work[coil].production, { power: 180 }, "nel turno della partenza non agisce ancora");
	assert.deepEqual(game.getEvents().active, [{ event: "gust", turnsLeft: 2 }]);

	const powers = [];
	let ended = null;
	for(let turn = 0; turn < 3; turn++)
	{
		const report = game.advanceTurn();
		powers.push(report.work[coil].production.power ?? 0);
		ended ??= factsOf(report, "eventEnded")[0] ?? null;
	}
	assert.deepEqual(powers, [0, 0, 180], "due turni senza vento, poi di nuovo il normale");
	assert.deepEqual(ended, { type: "eventEnded", event: "gust" });
	assert.deepEqual(game.getEvents().active, []);
	assert.deepEqual(factsOf(game.advanceTurn(), "eventStarted"), [], "once: non riparte");
});

test("fermare e danneggiare: gli edifici fermi hanno il motivo 'event', il danno è per l'intensità, gli indestructible non si toccano", () =>
{
	const quake = sureEvent(2, 1, [
		{ effect: "stopBuildings", target: { building: "electrostaticCoil" }, share: 1 },
		{ effect: "damageBuildings", layers: ["surface"], damage: 100, destroyChance: 0 }
	], { intensity: 2 });
	const { game, coil } = coilGame(withEvents({ quake }));
	const integrityOf = (item) => game.getState().buildings.find((building) => building.building === item).integrity;
	const center = integrityOf("commandCenter");
	const start = game.advanceTurn();
	assert.deepEqual(factsOf(start, "buildingsStopped"), [{ type: "buildingsStopped", event: "quake", count: 1 }]);
	assert.deepEqual(game.getForecastReport().work[coil].reasons, [{ reason: "event" }]);
	const before = integrityOf("electrostaticCoil");
	const hit = game.advanceTurn();
	// Danno 100 × intensità 2; la manutenzione del turno può riparare al massimo `repairAmount`.
	assert.ok(integrityOf("electrostaticCoil") <= before - 200 + data.rules.maintenance.repairAmount);
	assert.ok(factsOf(hit, "eventDamage")[0].count > 0);
	assert.equal(integrityOf("commandCenter"), center, "il Centro di Comando è indistruttibile");
	game.advanceTurn();
	assert.deepEqual(game.getForecastReport().work[coil].reasons, [], "finito l'evento riparte");
});

test("la probabilità di distruzione distrugge l'edificio", () =>
{
	const { game } = coilGame(withEvents({ collapse: sureEvent(2, 1, [{ effect: "damageBuildings", layers: ["surface"], damage: 0, destroyChance: 1 }]) }));
	game.advanceTurn();
	const report = game.advanceTurn();
	assert.ok(factsOf(report, "buildingDestroyed").some((fact) => fact.item === "electrostaticCoil"));
});

test("il rischio moltiplica la probabilità e pesa la scelta del bersaglio: senza rischio non succede, e un edificio senza rischio non è scelto", () =>
{
	const meltdown = (probability) => ({
		duration: 0,
		trigger: { probability, conditions: [{ measure: "turn", value: 2 }] },
		effects: [{ effect: "destroyInRadius", target: { produces: "power" }, radius: 0 }]
	});
	// Due Bobine con rischio 1: 0,5 × 2 = 1, l'evento parte di sicuro.
	const gameData = workData(data, { electrostaticCoil: { consumption: {}, production: { power: 100 } }, agridome: { consumption: {}, production: { power: 1 } } });
	const twice = workGame({ mission: withEvents({ meltdown: meltdown(0.5) }), data: gameData, items: ["electrostaticCoil", "electrostaticCoil"] }).game;
	assert.deepEqual(factsOf(twice.advanceTurn(), "eventHappened"), [{ type: "eventHappened", event: "meltdown" }], "un istantaneo non ha durata");
	assert.equal(factsOf(twice.advanceTurn(), "buildingDestroyed").length, 1, "un istantaneo agisce una volta, il turno dopo");

	// Bobina con rischio 0 e Cupola con rischio 1: la Cupola è sempre il bersaglio.
	const risky = structuredClone(gameData);
	risky.buildings.electrostaticCoil.risk = 0;
	const { game, ids: [coilId] } = workGame({ mission: withEvents({ meltdown: meltdown(1) }), data: risky, items: ["electrostaticCoil", "agridome"] });
	game.advanceTurn();
	const destroyed = factsOf(game.advanceTurn(), "buildingDestroyed");
	assert.deepEqual(destroyed.map((fact) => fact.item), ["agridome"]);
	assert.ok(game.getState().buildings.some((building) => building.id === coilId));

	const safe = structuredClone(risky);
	safe.buildings.agridome.risk = 0;
	const none = workGame({ mission: withEvents({ meltdown: meltdown(1) }), data: safe, items: ["electrostaticCoil", "agridome"] }).game;
	assert.deepEqual(factsOf(none.advanceTurn(), "eventHappened"), [], "rischio totale 0: probabilità 0");
});

test("le persone: un'epidemia contagia i coloni sani; un evento istantaneo uccide", () =>
{
	const mission = withEvents({});
	const { game } = populationGame({ mission, data });
	untilArrival(game);
	const turn = game.getState().turn;
	// Gli eventi della missione non cambiano a partita iniziata: se ne prova una nuova con gli stessi passi.
	const sick = populationGame({ mission: withEvents({ plague: sureEvent(turn, 1, [{ effect: "disease", contagion: 1, alien: false }]) }), data }).game;
	untilArrival(sick);
	sick.advanceTurn();
	const colonists = sick.getPopulation().start.colonists;
	const infected = factsOf(sick.advanceTurn(), "peopleInfected")[0];
	assert.equal(infected.count, colonists, "contagio 1: tutti i coloni sani");

	const deadly = populationGame({ mission: withEvents({ leak: sureEvent(turn, 0, [{ effect: "kill", people: 2 }]) }), data }).game;
	untilArrival(deadly);
	deadly.advanceTurn();
	const report = deadly.advanceTurn();
	assert.deepEqual(factsOf(report, "peopleKilled"), [{ type: "peopleKilled", event: "leak", count: 2 }]);
});

test("la Tempesta elettromagnetica fa la scoperta Scariche Elettrostatiche, una volta sola", () =>
{
	const storm = { ...data.events.electromagneticStorm, trigger: { probability: 1, conditions: [{ measure: "turn", compare: "atLeast", value: 0 }] }, duration: 1 };
	const game = createGame({ mission: withEvents({ electromagneticStorm: storm }), data, seed: 1 });
	assert.ok(!game.getState().discoveries.includes("electrostaticDischarge"));
	const facts = [game.advanceTurn(), game.advanceTurn(), game.advanceTurn()].flatMap((report) => factsOf(report, "discovery"))
		.filter((fact) => fact.id === "electrostaticDischarge");
	assert.equal(facts.length, 1, "il fatto solo la prima volta");
	assert.ok(game.getState().discoveries.includes("electrostaticDischarge"));
});

test("eventi standard spenti dalla missione, sostituiti dai suoi; i conti alla rovescia visibili", () =>
{
	const standard = createGame({ mission: trial, data, seed: 1 }).getEvents();
	assert.deepEqual(standard.active, []);
	const thaw = { ...data.events.thaw, trigger: { ...data.events.thaw.trigger, conditions: [{ measure: "turn", value: 30, visible: true }] } };
	const game = createGame({ mission: { ...trial, missionEvents: { thaw } }, data, seed: 1 });
	assert.deepEqual(game.getEvents().countdowns, [{ event: "thaw", turns: 30 }]);
	assert.deepEqual(createGame({ mission: withEvents({}), data, seed: 1 }).getEvents().countdowns, []);
});

test("un Nido alieno conosciuto è contenuto se sulla sua casella c'è un edificio", () =>
{
	const nest = { type: "alienNest", layer: "underground", x: 3, y: 4 };
	const state = (buildings) => ({
		site: { size: { x: 10, y: 10 }, resources: [nest], known: [], revealed: { underground: [3 + 4 * 10], deep: [] } },
		buildings
	});
	const { measure } = MEASURES.uncontainedNests;
	assert.equal(measure(state([]), {}, data), 1);
	assert.equal(measure(state([{ building: "pipeUnderground", x: 3, y: 4, layer: "underground" }]), {}, data), 0);
	assert.equal(measure({ ...state([]), site: { ...state([]).site, revealed: { underground: [], deep: [] } } }, {}, data), 0, "un Nido non conosciuto non conta");
});

test("i dati degli eventi si controllano: effetti, campi, selettori, modificatori", async () =>
{
	const broken = (change) => loadData(async (name) =>
	{
		const file = await readData(name);
		return name === "events" ? change(structuredClone(file)) : file;
	});
	await assert.rejects(broken((events) => ({ ...events, bad: { ...events.thaw, effects: [{ effect: "flood" }] } })), /flood/);
	await assert.rejects(broken((events) => ({ ...events, bad: { ...events.strike, effects: [{ effect: "stopBuildings", target: { colour: "red" }, share: 1 }] } })), /colour/);
	await assert.rejects(broken((events) => ({ ...events, bad: { ...events.thaw, trigger: { ...events.thaw.trigger, scaledBy: "humour" } } })), /humour/);
	await assert.rejects(broken((events) => ({ ...events, bad: { ...events.deepEruption, effects: [{ effect: "changeTerrain", terrain: "rough" }] } })), /destroyInRadius/);
	await assert.rejects(broken((events) => ({ ...events, bad: { ...events.thaw, effects: [{ effect: "discover", discovery: "telepathy" }] } })), /telepathy/);
	await assert.rejects(broken((events) => ({ ...events, electromagneticStorm: { ...events.electromagneticStorm, effects: [] } })),
		/discoveries\.electrostaticDischarge: nessuna risorsa, voce del carico o evento/, "una scoperta che non arriva da nessuna parte");
	assert.throws(() => createGame({ mission: withEvents({ bad: { duration: 1, trigger: { probability: 2 }, effects: [{ effect: "kill", people: 1 }] } }), data, seed: 1 }), /probabilità/);
});

test("migrazione 1 → 2: un salvataggio senza ambiente né eventi si carica con quelli della missione", () =>
{
	const game = createGame({ mission: trial, data, seed: 9 });
	const old = JSON.parse(game.saveText());
	old.version = 1;
	delete old.state.environment;
	delete old.state.events;
	const loaded = loadGameText(JSON.stringify(old), { data });
	assert.deepEqual(loaded.getState(), game.getState());
});
