import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { defaultCargo } from "../../../core/game/game.js";
import { freeGameView, initialChoices, randomSite, missionCard, campaignsView, cargoView } from "../../../ui/start/start-views.js";
import { readData } from "../../helpers/files.js";

const data = await loadData(readData);
const trial = await readData("missions/trial");
const tutorial = await readData("missions/tutorial");

test("la partita libera: tutti i pianeti con i modificatori, i siti del pianeta scelto, l'anteprima del sito scelto", () =>
{
	const start = freeGameView(data, initialChoices());
	assert.equal(start.planets.length, data.planets.planets.length);
	assert.deepEqual(start.planets[0].environment.map(({ key }) => key), Object.keys(data.planets.planetTypes[start.planets[0].type].environment));
	assert.deepEqual([start.sites, start.siteSummary, start.canGoOn], [[], null, false]);

	const planet = freeGameView(data, { ...initialChoices(), planet: "arida" });
	assert.deepEqual(planet.sites.map(({ id }) => id), data.planets.planets.find(({ id }) => id === "arida").sites, "tutti i siti del pianeta");
	assert.equal(planet.canGoOn, false, "senza sito non si va avanti");

	const site = freeGameView(data, { ...initialChoices(), planet: "arida", site: "arida-oasis" });
	assert.equal(site.canGoOn, true);
	assert.equal(site.sites.find(({ selected }) => selected).id, "arida-oasis");
	assert.deepEqual(Object.keys(site.siteSummary), ["terrain", "metalVeins"], "niente minimappa: il riepilogo del sito");
	assert.deepEqual(site.siteSummary.terrain.map(({ leveling }) => leveling), ["clear", "rough", "impervious", "inaccessible"]);
	assert.ok(site.siteSummary.terrain.every(({ percent }) => Number.isInteger(percent)));

	// Un sito di 4 caselle: due sgombre, una accidentata, una inaccessibile; due vene di metallo e un minerale in superficie.
	const tiny = () => ({ terrain: { clear: 2, rough: 1, impervious: 0, inaccessible: 1 }, resourceCounts: { metal: 2, mineral: 1 } });
	assert.deepEqual(freeGameView(data, { ...initialChoices(), planet: "arida", site: "arida-oasis" }, tiny).siteSummary, {
		terrain: [{ leveling: "clear", percent: 50 }, { leveling: "rough", percent: 25 }, { leveling: "impervious", percent: 0 }, { leveling: "inaccessible", percent: 25 }],
		metalVeins: 2
	});
	assert.deepEqual(site.objectives.map(({ id }) => id), Object.keys(data.objectives));

	const chance = randomSite(data, () => 0.99);
	assert.ok(data.planets.planets.find(({ id }) => id === chance.planet).sites.includes(chance.site));
});

test("schede delle missioni e campagne: le missioni chiuse finché non si vince la precedente", () =>
{
	assert.deepEqual(missionCard(data, trial), {
		id: "trial", title: trial.title, image: "planet_desert.png", planet: "arida", site: "arida-canyon", stages: 3, turnLimit: 60, presentation: trial.presentation
	});
	const campaigns = [{ id: "c", title: "C", presentation: "Due missioni", image: "arida", missions: ["tutorial", "trial"] }];
	const missions = { tutorial, trial };
	const [view] = campaignsView(data, campaigns, missions, {});
	assert.equal(view.presentation, "Due missioni");
	assert.equal(view.image, data.planets.planets.find((planet) => planet.id === "arida").image, "l'immagine del pianeta");
	assert.deepEqual(campaignsView(data, campaigns, missions, {})[0].missions.map(({ open, won }) => [open, won]), [[true, false], [false, false]]);
	assert.deepEqual(campaignsView(data, campaigns, missions, { c: ["tutorial"] })[0].missions.map(({ open, won }) => [open, won]), [[true, true], [true, false]]);
});

test("il Carico: peso per categoria, + e − dove si può, il motivo se il carico non va", () =>
{
	const view = cargoView(data, trial, defaultCargo(data, trial));
	assert.equal(view.problem, null);
	const robots = view.categories.find(({ category }) => category === "robots");
	assert.deepEqual([robots.used, robots.max, robots.choosable], [3500, 4500, true]);
	assert.deepEqual(robots.items.find(({ item }) => item === "dozer"), { item: "dozer", amount: 3, weight: 500, canAdd: true, canRemove: true });
	assert.ok(cargoView(data, tutorial, tutorial.cargo).categories.every(({ items }) => items.every(({ canAdd, canRemove }) => !canAdd && !canRemove)));
	assert.deepEqual(cargoView(data, trial, { ...defaultCargo(data, trial), roboWorker: 0 }).problem, { reason: "outOfRange", data: { item: "roboWorker" } });
});
