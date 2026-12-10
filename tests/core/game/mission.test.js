import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { createGame } from "../../../core/game/game.js";
import { readData } from "../../helpers/files.js";
import { landedGame, populationGame, workData, workGame } from "../../helpers/game.js";

const data = await loadData(readData);
const trial = await readData("missions/trial");

/** La missione di prova con le tappe e gli obiettivi indicati al posto dei suoi. */
const missionWith = (changes) => ({ id: trial.id, planet: trial.planet, site: trial.site, cargo: trial.cargo, ...changes });
const stage = (...objectives) => ({ title: "Tappa", text: "Testo", objectives });
const turnAtLeast = (value) => ({ measure: "turn", compare: "atLeast", value });
const factOf = (report, type) => report.facts.find((fact) => fact.type === type);
const objectiveOf = (game, key) => game.getObjectives().objectives.find((each) => each.key === key);

test("una missione sbagliata non fa partire la partita: misura, parametri, confronto, esito e valore si controllano", () =>
{
	const wrong = missionWith({
		turnLimit: -2,
		stages: [stage(
			{ measure: "fame", value: 1 },
			{ measure: "buildings", params: { building: "teleporter", state: "dreaming" }, value: 1 },
			{ measure: "study", params: { study: "physics", colour: "red" }, compare: "almost", value: "tanti", outcome: "glory", forTurns: 0 }
		)],
		always: [{ measure: "material", params: { material: "unobtainium" } }]
	});
	const errorsOf = (mission) =>
	{
		try
		{
			createGame({ mission, data, seed: 1 });
			return [];
		}
		catch(error)
		{
			return error.message.replace(/^missione .* non valida: /, "").split("; ");
		}
	};
	const errors = errorsOf(wrong);
	for(const expected of [/turnLimit/, /stages\.0\.objectives\.0.*fame/, /stages\.0\.objectives\.1.*teleporter/, /stages\.0\.objectives\.1.*dreaming/,
		/stages\.0\.objectives\.2.*colour/, /stages\.0\.objectives\.2.*almost/, /stages\.0\.objectives\.2.*tanti/, /stages\.0\.objectives\.2.*glory/,
		/stages\.0\.objectives\.2.*forTurns/, /always\.0.*unobtainium/])
	{
		assert.ok(errors.some((error) => expected.test(error)), `manca ${expected}: ${errors.join(" | ")}`);
	}
	assert.deepEqual(errorsOf(trial), []);
	const broken = {
		...trial, id: "Prova 1", title: 3, planet: "arida", site: "ceres-pole", cargo: { teleporter: 1, metalOre: 2.5 },
		studies: { magic: "completed", physics: "forgotten" }, excluded: { buildings: ["castle"], recipes: ["cake"] }
	};
	const brokenErrors = errorsOf(broken);
	for(const expected of [/^id/, /^title/, /^site.*ceres-pole/, /^cargo\.teleporter/, /^cargo\.metalOre/, /^studies\.magic/,
		/^studies\.physics.*forgotten/, /^excluded\.buildings.*castle/, /^excluded\.recipes.*cake/])
	{
		assert.ok(brokenErrors.some((error) => expected.test(error)), `manca ${expected}: ${brokenErrors.join(" | ")}`);
	}
	assert.ok(errorsOf({ ...trial, planet: "vulcan" }).some((error) => /^planet.*vulcan/.test(error)));
	const closesByItself = missionWith({ stages: [stage({ ...turnAtLeast(3), outcome: "victory" })] });
	assert.ok(errorsOf(closesByItself).some((error) => /stages\.0/.test(error)), "una tappa senza obiettivi senza esito si chiuderebbe da sola");
});

test("le tappe si succedono; completare l'ultima dà la vittoria; un obiettivo raggiunto resta raggiunto", () =>
{
	// landedGame gioca il primo turno: dopo, i turni giocati sono 1.
	const mission = missionWith({ stages: [stage({ measure: "turn", compare: "atMost", value: 1 }, turnAtLeast(3)), stage(turnAtLeast(4))] });
	const { game } = landedGame({ mission, data });
	assert.deepEqual(game.getObjectives().stage, { index: 0, count: 2, title: "Tappa", text: "Testo" });
	assert.equal(objectiveOf(game, "0.0").reached, true);
	game.advanceTurn();
	assert.deepEqual([objectiveOf(game, "0.0").current, objectiveOf(game, "0.0").reached], [2, true], "il turno è passato, ma resta raggiunto");
	const third = game.advanceTurn();
	assert.equal(objectiveOf(game, "0.0"), undefined, "la tappa è finita");
	assert.deepEqual(factOf(third, "stageCompleted"), { type: "stageCompleted", stage: 0 });
	assert.equal(game.getObjectives().stage.index, 1);
	const fourth = game.advanceTurn();
	assert.deepEqual(factOf(fourth, "victory"), { type: "victory", reason: "stages" });
	assert.deepEqual(game.getObjectives().result, { outcome: "victory", reason: "stages" });
});

test("dopo la vittoria la partita si ferma finché non si continua: poi niente obiettivi né limite di turni", () =>
{
	const mission = missionWith({ turnLimit: 3, stages: [stage(turnAtLeast(2))] });
	const { game } = landedGame({ mission, data });
	assert.deepEqual(game.continueAfterVictory(), { reason: "notWon", data: {} });
	game.advanceTurn();
	assert.deepEqual(game.advanceTurn(), { reason: "gameOver", data: { outcome: "victory" } });
	assert.deepEqual(game.setQuantity("dozer", 1), { reason: "gameOver", data: { outcome: "victory" } });
	assert.equal(game.continueAfterVictory(), "ok");
	game.advanceTurn();
	game.advanceTurn();
	const objectives = game.getObjectives();
	assert.deepEqual([objectives.stage, objectives.objectives, objectives.turnsLeft, objectives.continued], [null, [], null, true]);
	assert.deepEqual(objectives.result, { outcome: "victory", reason: "stages" }, "il limite di turni non vale più");
});

test("il limite di turni: alla fine dell'ultimo turno, se non è vinta, la partita è persa; se vince proprio allora, vince", () =>
{
	const losing = missionWith({ turnLimit: 3, stages: [stage({ measure: "study", params: { study: "superintelligence" } })] });
	const { game } = landedGame({ mission: losing, data });
	assert.equal(game.getObjectives().turnsLeft, 2);
	game.advanceTurn();
	assert.deepEqual(factOf(game.advanceTurn(), "defeat"), { type: "defeat", reason: "turnLimit" });
	assert.deepEqual(game.advanceTurn(), { reason: "gameOver", data: { outcome: "defeat" } });
	assert.deepEqual(game.continueAfterVictory(), { reason: "notWon", data: {} });

	const winning = missionWith({ turnLimit: 3, stages: [stage(turnAtLeast(3))] });
	const { game: other } = landedGame({ mission: winning, data });
	other.advanceTurn();
	assert.deepEqual(other.advanceTurn().facts.filter((fact) => ["victory", "defeat"].includes(fact.type)), [{ type: "victory", reason: "stages" }]);
});

test("gli obiettivi sempre attivi: una condizione di sconfitta e una vittoria immediata, che non servono a completare la tappa", () =>
{
	const defeat = missionWith({ stages: [stage(turnAtLeast(9))], always: [{ measure: "material", params: { material: "roboWorker" }, value: 10, outcome: "defeat" }] });
	const { game } = landedGame({ mission: defeat, data });
	assert.deepEqual(game.getObjectives().result, { outcome: "defeat", reason: "always.0" });

	const victory = missionWith({ stages: [stage(turnAtLeast(9))], always: [{ measure: "turn", value: 2, outcome: "victory" }] });
	const { game: other } = landedGame({ mission: victory, data });
	assert.deepEqual(factOf(other.advanceTurn(), "victory"), { type: "victory", reason: "always.0" });
});

test("forTurns: l'obiettivo si raggiunge dopo tanti turni consecutivi; i valori predefiniti vengono dalla misura", () =>
{
	const mission = missionWith({ stages: [stage({ measure: "material", params: { material: "roboWorker" }, value: 10, forTurns: 3 }, { measure: "population" })] });
	const { game } = landedGame({ mission, data });
	assert.deepEqual([objectiveOf(game, "0.0").streak, objectiveOf(game, "0.0").reached], [1, false]);
	game.advanceTurn();
	assert.equal(objectiveOf(game, "0.0").streak, 2);
	game.advanceTurn();
	assert.deepEqual([objectiveOf(game, "0.0").streak, objectiveOf(game, "0.0").reached], [0, true]);
	const population = objectiveOf(game, "0.1");
	assert.deepEqual([population.params, population.compare, population.value, population.forTurns, population.outcome, population.current],
		[{ who: "all" }, "atLeast", 100, 1, "none", 0]);
});

test("sconfitte della colonia: nessun Quartier generale in piedi dopo l'atterraggio, oppure tutti morti dopo i primi arrivi", () =>
{
	const mission = missionWith({ stages: [stage(turnAtLeast(99))] });
	const noHeadquarters = structuredClone(data);
	noHeadquarters.buildings.landingModule.network.headquarter = false;
	const waiting = createGame({ mission, data: noHeadquarters, seed: 1 });
	waiting.advanceTurn();
	assert.equal(waiting.getObjectives().result, null, "prima dell'atterraggio non c'è sconfitta");
	const { game } = landedGame({ mission, data: noHeadquarters });
	assert.deepEqual(game.getObjectives().result, { outcome: "defeat", reason: "headquarters" });

	// Cinque cloni che muoiono tutti insieme.
	const { game: colony } = populationGame({
		mission, data, items: ["cloningFacility"], extra: { cloningFacility: { consumption: {} } }, cargo: { geneticUnit: 5 },
		population: { awakenedAge: 79 }
	});
	colony.turnOff("awakened");
	colony.turnOn("clone");
	let report = null;
	for(let turn = 0; turn < 12 && !report; turn++)
	{
		const each = colony.advanceTurn();
		report = factOf(each, "defeat") ? each : null;
	}
	assert.deepEqual(factOf(report, "defeat"), { type: "defeat", reason: "extinction" });
	assert.ok(factOf(report, "clonesExpired"));
});

test("i punti di terraformazione prodotti si sommano turno dopo turno", () =>
{
	const mission = missionWith({ stages: [stage({ measure: "terraformPoints", value: 1000 })] });
	const gameData = workData(data, { terraformer: { consumption: {}, production: { terraformPoint: 3 } } });
	const { game } = workGame({ mission, data: gameData, items: ["terraformer"] });
	game.advanceTurn();
	game.advanceTurn();
	assert.equal(objectiveOf(game, "0.0").current, 6);
});

test("showSteps: i requisiti sono gli studi da fare per arrivare alla misura, poi la misura stessa", () =>
{
	const mission = missionWith({ stages: [stage({ measure: "study", params: { study: "medicine" }, showSteps: true }, turnAtLeast(5))] });
	const { game } = landedGame({ mission, data });
	assert.deepEqual(objectiveOf(game, "0.0").steps, [
		{ step: "study", study: "medicine", done: false },
		{ step: "measure", current: 0, value: 1, done: false }
	]);
	assert.equal(objectiveOf(game, "0.1").steps, null, "senza showSteps niente requisiti");

	const deep = missionWith({ stages: [stage({ measure: "buildings", params: { building: "medicalStructure" }, showSteps: true, value: 2 })] });
	const { game: other } = landedGame({ mission: deep, data });
	const studies = objectiveOf(other, "0.0").steps.filter((step) => step.step === "study").map((step) => step.study);
	assert.equal(studies.at(-1), "medicine", "lo studio che sblocca l'edificio viene per ultimo, dopo quelli che richiede");
	assert.ok(studies.every((study) => data.studies[study].startState !== "completed"), "gli studi di base non sono requisiti");
});

test("ricominciare dà una partita nuova con la stessa missione, lo stesso carico e lo stesso sito", () =>
{
	const { game } = landedGame({ mission: trial, data });
	const again = game.restart(4);
	assert.equal(again.getState().turn, 0);
	const fresh = createGame({ mission: trial, cargo: { roboWorker: 10, dozer: 3, metalOre: 50 }, data, seed: 4 }).getState();
	assert.deepEqual(again.getState(), fresh);
	assert.equal(again.getState().seeds.site, game.getState().seeds.site);
});

test("la previsione non decide l'esito; gli edifici attivi si contano solo dal lavoro del turno giocato", () =>
{
	const mission = missionWith({ stages: [stage({ measure: "buildings", params: { building: "landingModule", state: "active" } }), stage(turnAtLeast(10))] });
	const game = createGame({ mission, cargo: { roboWorker: 10 }, data, seed: 9 });
	const { landing } = game.getState().site;
	assert.equal(game.place("landingModule", { x: landing.x + 1, y: landing.y + 1 }, "surface"), "ok");
	assert.equal(objectiveOf(game, "0.0").current, 0, "prima del primo turno nessun edificio ha lavorato");
	const turns = [];
	while(game.getObjectives().stage.index === 0 && turns.length < 3)
	{
		const predicted = factOf(game.getForecastReport(), "stageCompleted");
		assert.equal(game.getForecast().outcome.stage, 0, "la previsione non cambia la tappa");
		const played = factOf(game.advanceTurn(), "stageCompleted");
		turns.push({ predicted, played });
	}
	assert.equal(game.getObjectives().stage.index, 1, "il Modulo d'Atterraggio ha lavorato in un turno giocato");
	assert.ok(turns.every(({ predicted }) => predicted === undefined), "nessun fatto dell'esito nella previsione");
	assert.ok(turns.at(-1).played, "il turno giocato chiude la tappa");
});
