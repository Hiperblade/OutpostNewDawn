import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import {
	createGame, freeGameMission, FREE_GAME, cargoOptions, defaultCargo, cargoWeights, checkCargo, choosesCargo, campaignStatus, nextMission,
	readCampaignProgress, sitePreview, LEVELING, stepCargo, canStepCargo
} from "../../../core/game/game.js";
import { readData } from "../../helpers/files.js";
import { memoryStorage } from "../../helpers/storage.js";

const data = await loadData(readData);
const trial = await readData("missions/trial");
const tutorial = await readData("missions/tutorial");
const missionIds = await readData("missions/index");
const campaigns = await readData("campaigns");

test("la partita libera: una missione dalle scelte, obiettivi finali sempre attivi, niente tappe né limite di turni", () =>
{
	const mission = freeGameMission(data, { planet: "arida", site: "arida-dunes", objectives: ["terraforming", "shipLaunch"], events: false });
	assert.deepEqual(
		{ id: mission.id, planet: mission.planet, site: mission.site, events: mission.events, stages: mission.stages, turnLimit: mission.turnLimit },
		{ id: FREE_GAME, planet: "arida", site: "arida-dunes", events: false, stages: undefined, turnLimit: undefined }
	);
	assert.deepEqual(mission.always.map((objective) => objective.measure), ["terraformPoints", "shipsLaunched"]);
	assert.deepEqual(mission.choosableCargo, ["population", "satellites", "materials", "robots"], "il carico si sceglie tutto");
	const game = createGame({ mission, cargo: defaultCargo(data, mission), data, seed: 3 });
	const objectives = game.getObjectives();
	assert.deepEqual([objectives.stage, objectives.turnsLeft, objectives.objectives.length], [null, null, 2]);
	mission.always[0].value = 1;
	assert.equal(data.objectives.terraforming.value, 300, "le preimpostazioni dei dati non cambiano");

	const endless = createGame({ mission: freeGameMission(data, { planet: "arida", site: "arida-dunes", objectives: [] }), data, seed: 3 });
	assert.deepEqual(endless.getObjectives().objectives, [], "senza obiettivi la partita non si vince mai");
	assert.throws(() => freeGameMission(data, { planet: "arida", site: "arida-dunes", objectives: ["fame"] }), /fame/);
});

test("il carico: categorie, proposta, pesi e controllo; il core fa i conti, la missione decide cosa si sceglie", () =>
{
	const options = cargoOptions(data, trial);
	assert.deepEqual(options.map(({ category, choosable }) => [category, choosable]), [["population", true], ["satellites", true], ["materials", true], ["robots", true]]);
	assert.deepEqual(options[3].items[0], { item: "roboWorker", weight: 100, step: 5, min: 5, max: 25 });
	const proposed = defaultCargo(data, trial);
	assert.equal(checkCargo(data, trial, proposed), "ok");
	assert.deepEqual(cargoWeights(data, proposed).find((each) => each.category === "robots"), { category: "robots", used: 3500, max: 4500 });

	assert.deepEqual(checkCargo(data, trial, { ...proposed, roboWorker: 3 }), { reason: "outOfRange", data: { item: "roboWorker" } });
	assert.deepEqual(checkCargo(data, trial, { ...proposed, roboWorker: 12 }), { reason: "outOfRange", data: { item: "roboWorker" } }, "a passi di 5");
	assert.deepEqual(checkCargo(data, trial, { ...proposed, roboWorker: 25, dozer: 5 }), { reason: "tooHeavy", data: { category: "robots" } });
	assert.equal(trial.cargo.miningSatellite, 1, "il carico fisso di trial in una categoria scelta");
	assert.deepEqual(checkCargo(data, trial, { ...proposed, miningSatellite: 0 }), { reason: "outOfRange", data: { item: "miningSatellite" } }, "il carico fisso fa da minimo");
	assert.equal(canStepCargo(data, trial, proposed, "miningSatellite", -1), false);
	assert.deepEqual([choosesCargo(trial), choosesCargo(tutorial)], [true, false]);

	// + e −: a passi, dentro i limiti e il peso massimo.
	assert.equal(stepCargo(data, proposed, "roboWorker", 1).roboWorker, 15);
	assert.equal(canStepCargo(data, trial, proposed, "roboWorker", 1), true);
	assert.equal(canStepCargo(data, trial, { ...proposed, roboWorker: 5 }, "roboWorker", -1), false, "non sotto il minimo");
	assert.equal(canStepCargo(data, trial, { ...proposed, roboWorker: 20 }, "dozer", 1), false, "non oltre il peso massimo");
	assert.equal(canStepCargo(data, tutorial, tutorial.cargo, "dozer", 1), false, "non in una categoria fissa");

	// Il tutorial ha il carico fisso: niente da scegliere.
	assert.ok(cargoOptions(data, tutorial).every((each) => !each.choosable));
	assert.deepEqual(defaultCargo(data, tutorial), tutorial.cargo);
	assert.equal(checkCargo(data, tutorial, tutorial.cargo), "ok");
	assert.deepEqual(checkCargo(data, tutorial, { ...tutorial.cargo, dozer: 1 }), { reason: "notChoosable", data: { item: "dozer" } });
});

test("le campagne: la prima missione è aperta, le altre si aprono vincendo la precedente; la vittoria entra nell'avanzamento", () =>
{
	const campaign = { id: "prova", missions: ["a", "b", "c"] };
	assert.deepEqual(campaignStatus(campaign, {}).map(({ open, won }) => [open, won]), [[true, false], [false, false], [false, false]]);
	assert.deepEqual(campaignStatus(campaign, { prova: ["a"] }).map(({ open, won }) => [open, won]), [[true, true], [true, false], [false, false]]);
	const next = (id, from = "prova") => nextMission([campaign], { id, campaign: from });
	assert.deepEqual([next("a"), next("c"), next("z"), next("a", null), next("a", "altra")], ["b", null, null, null, null]);

	const storage = memoryStorage();
	const quick = { ...trial, campaign: "prova", turnLimit: undefined, stages: [{ title: "T", text: "T", objectives: [{ measure: "turn", value: 1 }] }] };
	const game = createGame({ mission: quick, cargo: defaultCargo(data, quick), data, seed: 1, storage });
	assert.deepEqual(readCampaignProgress(storage), {});
	game.advanceTurn();
	assert.equal(game.getObjectives().result.outcome, "victory");
	assert.deepEqual(readCampaignProgress(storage), { prova: [trial.id] });
	assert.equal(game.restart(2).getMission().campaign, "prova", "ricominciando resta nella campagna");
});

test("l'anteprima di un sito: la superficie dal suo seme, le risorse di superficie e le statistiche", () =>
{
	const preview = sitePreview(data, "arida-canyon");
	const tiles = preview.size.x * preview.size.y;
	assert.equal(preview.leveling.length, tiles);
	assert.equal(Object.values(preview.terrain).reduce((total, count) => total + count, 0), tiles);
	assert.equal(preview.terrain.clear, preview.leveling.filter((each) => each === LEVELING.clear).length);
	assert.ok(preview.resources.every(({ type }) => data.resources[type].layer === "surface"));
	assert.equal(Object.values(preview.resourceCounts).reduce((total, count) => total + count, 0), preview.resources.length);
	assert.deepEqual(sitePreview(data, "arida-canyon"), preview, "sempre la stessa per lo stesso seme");
});

test("le missioni dell'elenco e le campagne: ogni missione esiste, è valida e parte con il suo carico proposto", async () =>
{
	for(const id of missionIds)
	{
		const mission = await readData(`missions/${id}`);
		assert.equal(mission.id, id);
		assert.equal(typeof mission.title, "string");
		assert.equal(checkCargo(data, mission, defaultCargo(data, mission)), "ok", id);
		assert.doesNotThrow(() => createGame({ mission, cargo: defaultCargo(data, mission), data, seed: 1 }), id);
	}
	for(const campaign of campaigns)
	{
		assert.ok(campaign.missions.every((id) => missionIds.includes(id)), campaign.id);
	}
});
