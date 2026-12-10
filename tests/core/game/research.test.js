import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { readData } from "../../helpers/files.js";
import { landedGame, workData, workGame } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

/** Una colonia con laboratori che producono le unità indicate, senza personale né consumi. */
function labGame(labs, studies = {})
{
	const gameData = workData(data, Object.fromEntries(Object.entries(labs).map(([lab, production]) => [lab, { consumption: {}, staff: 0, production }])));
	for(const [study, changes] of Object.entries(studies))
	{
		Object.assign(gameData.studies[study], changes);
	}
	const { game, ids } = workGame({ mission, data: gameData, items: Object.keys(labs) });
	return { game, gameData, ids: Object.fromEntries(Object.keys(labs).map((lab, i) => [lab, ids[i]])) };
}

const queueOf = (game) => game.getState().studies.queue;

test("si mettono in coda solo gli studi disponibili, una volta sola; si tolgono solo quelli in coda", () =>
{
	const { game } = landedGame({ mission, data });
	assert.equal(game.enqueue("medicine"), "ok");
	assert.deepEqual(game.enqueue("medicine"), { reason: "alreadyQueued", data: { study: "medicine" } });
	assert.deepEqual(game.enqueue("civilEngineering"), { reason: "studyNotAvailable", data: { study: "civilEngineering" } }, "già completato");
	assert.deepEqual(game.enqueue("deepDrilling"), { reason: "studyNotAvailable", data: { study: "deepDrilling" } }, "rimosso");
	const locked = Object.keys(data.studies).find((study) => data.studies[study].requires.studies.includes("physics"));
	assert.deepEqual(game.enqueue(locked), { reason: "studyNotAvailable", data: { study: locked } }, "requisiti mancanti");
	assert.deepEqual(game.enqueue("magic"), { reason: "unknownStudy", data: { study: "magic" } });
	assert.deepEqual(game.dequeue("physics"), { reason: "notQueued", data: { study: "physics" } });
	assert.equal(game.dequeue("medicine"), "ok");
	assert.deepEqual(queueOf(game), []);
});

test("la coda si riordina solo con gli stessi studi", () =>
{
	const { game } = landedGame({ mission, data });
	game.enqueue("medicine");
	game.enqueue("physics");
	assert.equal(game.reorder("research", ["physics", "medicine"]), "ok");
	assert.deepEqual(queueOf(game), ["physics", "medicine"]);
	assert.deepEqual(game.reorder("research", ["physics"]), { reason: "invalidOrder", data: { queue: "research" } });
	assert.deepEqual(game.reorder("research", ["physics", "physics"]), { reason: "invalidOrder", data: { queue: "research" } });
	assert.deepEqual(game.reorder("shipyard", []), { reason: "unknownQueue", data: { queue: "shipyard" } });
});

test("gli studi avanzano in ordine di coda, tante volte quante pagano il costo per punto (l'esempio di research.md)", () =>
{
	// 3 unità di superficie e 5 di sottosuolo.
	const { game } = labGame({ hotLab: { researchSurface: 3, researchUnderground: 5 } }, {
		physics: { costPerPoint: { researchSurface: 1, researchUnderground: 2 } },
		computerScience: { costPerPoint: { researchUnderground: 1 }, requires: { studies: [], discoveries: [] } },
		humanScience: { costPerPoint: { researchSurface: 1 } }
	});
	["physics", "computerScience", "humanScience"].forEach((study) => assert.equal(game.enqueue(study), "ok"));
	const { research } = game.advanceTurn();
	assert.deepEqual(research.advanced, { physics: 2, computerScience: 1, humanScience: 1 });
	assert.deepEqual(research.used, { researchSurface: 3, researchUnderground: 5 });
	assert.deepEqual(game.getState().studies.progress, { physics: 2, computerScience: 1, humanScience: 1 });
});

test("uno studio finito è completato, esce dalla coda e sblocca i suoi edifici; le unità avanzate passano al successivo", () =>
{
	const { game } = labGame({ autoLab: { researchAuto: 6 } }, { physics: { costPerPoint: { researchAuto: 1 } } });
	assert.ok(game.getBuildableItems("surface").every((entry) => entry.item !== "medicalStructure"));
	game.enqueue("medicine");
	game.enqueue("physics");
	const report = game.advanceTurn();
	assert.deepEqual(report.facts.find((fact) => fact.type === "studyCompleted"), { type: "studyCompleted", study: "medicine" });
	assert.ok(game.getState().studies.completed.includes("medicine"));
	assert.deepEqual(queueOf(game), ["physics"]);
	assert.equal(report.research.advanced.physics, 2, "le 2 unità che medicine non ha usato");
	assert.ok(data.studies.medicine.unlocks.buildings.includes("medicalStructure"));
	assert.ok(game.getBuildableItems("underground").some((entry) => entry.item === "medicalStructure"));
});

test("i punti fatti restano anche se lo studio esce dalla coda", () =>
{
	const { game } = labGame({ autoLab: { researchAuto: 2 } });
	game.enqueue("medicine");
	game.advanceTurn();
	game.dequeue("medicine");
	game.advanceTurn();
	game.enqueue("medicine");
	assert.equal(game.getStudies().find((study) => study.id === "medicine").progress, 2);
	const report = game.advanceTurn();
	assert.ok(report.facts.some((fact) => fact.type === "studyCompleted"));
});

test("un laboratorio sta a riposo se nessuno studio in coda usa le sue unità", () =>
{
	const { game, ids } = labGame({ autoLab: { researchAuto: 2 }, hotLab: { researchSurface: 4 } });
	const reasons = (lab) => game.getForecastReport().work[ids[lab]].reasons;
	assert.deepEqual(reasons("autoLab"), [{ reason: "idle" }]);
	game.enqueue("medicine");
	assert.deepEqual(reasons("autoLab"), []);
	assert.deepEqual(reasons("hotLab"), [{ reason: "idle" }]);
});

test("la Partita dà gli studi con stato, punti e turni stimati, la coda in ordine e i laboratori per unità", () =>
{
	const { game } = labGame({ autoLab: { researchAuto: 1 } });
	game.enqueue("medicine");
	const medicine = game.getStudies().find((study) => study.id === "medicine");
	assert.deepEqual(medicine, { id: "medicine", status: "queued", progress: 0, points: 4, costPerPoint: { researchAuto: 1 }, advance: 1, turnsLeft: 4, missing: [] });
	const physics = game.getStudies().find((study) => study.id === "physics");
	assert.equal(physics.turnsLeft, null, "fuori coda");
	assert.equal(game.getStudies().find((study) => study.id === "deepDrilling").status, "removed");
	game.enqueue("physics");
	assert.deepEqual(game.getResearchQueue().map((study) => study.id), ["medicine", "physics"]);
	assert.deepEqual(game.getLabs(), {
		units: [{ unit: "researchAuto", produced: 1, used: 1, active: 1, stopped: 0, idle: 0 }],
		buildings: [{ building: "autoLab", active: 1, stopped: 0, idle: 0 }]
	});
});

test("uno studio disponibile o in coda dice quali laboratori gli mancano; uno completato o bloccato niente", () =>
{
	// La Medicina costa anche unità di calcolo, che nessun laboratorio fa.
	const { game } = labGame({ autoLab: { researchAuto: 1 } }, { medicine: { costPerPoint: { researchAuto: 1, computeUnit: 1 } } });
	const study = (id) => game.getStudies().find((each) => each.id === id);
	assert.deepEqual(study("medicine").missing, [{ material: "computeUnit", reason: "facility" }]);
	game.enqueue("medicine");
	assert.deepEqual(study("medicine").missing, [{ material: "computeUnit", reason: "facility" }], "anche in coda");
	assert.deepEqual(study("civilEngineering").missing, [], "completato");
});

test("all'atterraggio le voci del carico che sono scoperte diventano scoperte", () =>
{
	const { game } = landedGame({ mission, data, cargo: { roboWorker: 10, cryoCapsule: 5 } });
	assert.deepEqual(game.getState().discoveries.filter((id) => id === "cryoCapsule"), ["cryoCapsule"]);
	assert.ok(game.getLastReport().facts.some((fact) => fact.type === "discovery" && fact.id === "cryoCapsule"));
});

test("la missione sceglie lo stato iniziale degli studi e rimuove edifici e ricette; chi dipende da uno studio rimosso resta irraggiungibile", () =>
{
	const custom = {
		...mission,
		studies: { deepDrilling: "completed", electricalEngineering: "removed" },
		excluded: { buildings: ["maintenanceCenter"], recipes: ["dozer"] }
	};
	const { game } = landedGame({ mission: custom, data });
	const statusOf = (id) => game.getStudies().find((study) => study.id === id).status;
	assert.equal(statusOf("deepDrilling"), "completed");
	assert.equal(statusOf("electricalEngineering"), "removed");
	assert.equal(statusOf("electrostaticEnergy"), "locked", "richiede l'Ingegneria elettrica, rimossa");
	assert.ok(game.getBuildableItems("deep").some((entry) => entry.item === "drill"), "la Trivella dello studio completato");
	assert.ok(!game.getBuildableItems("surface").some((entry) => entry.item === "maintenanceCenter"), "il Centro di manutenzione rimosso");
	assert.ok(!game.getProduction().some((entry) => entry.recipe === "dozer"), "la ricetta rimossa non entra nella lista");
	assert.ok(game.getProduction().some((entry) => entry.recipe === "roboWorker"));
});
