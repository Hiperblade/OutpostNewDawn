import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { missionEditorView, campaignsEditorView, objectiveView } from "../../../editor/ui/editor-view.js";
import { newObjective } from "../../../editor/core/missions.js";
import { createDraft, applyChange } from "../../../editor/core/draft.js";
import { readData } from "../../helpers/files.js";

const data = await loadData(readData);
const trial = await readData("missions/trial");

test("una missione con errori non si salva né si prova; ogni errore dice la sua scheda, e le schede quanti ne hanno", () =>
{
	const good = missionEditorView(createDraft(trial), "general", data, { writable: true });
	assert.deepEqual(good.errors, []);
	assert.ok(good.canSave && good.canTest);
	assert.ok(!missionEditorView(createDraft(trial), "general", data, { writable: false }).canSave, "senza cartella si esporta soltanto");

	const broken = applyChange(createDraft(trial), { path: ["stages", 0, "objectives", 0, "measure"], value: "magic" });
	const view = missionEditorView(broken, "general", data, { writable: true });
	assert.ok(!view.canSave && !view.canTest);
	const taken = missionEditorView(createDraft(trial), "general", data, { writable: true, taken: ["tutorial", "trial"] });
	assert.ok(!taken.canSave && taken.errors.some((error) => error.tab === "general" && /già/.test(error.text)), "l'id di un'altra missione");
	assert.equal(view.errors[0].tab, "stages");
	assert.equal(view.tabs.find((tab) => tab.id === "stages").errors, view.errors.length);
	assert.ok(view.canUndo && !view.canRedo);
});

test("le Tappe: i parametri delle misure vengono dal core, con i valori ammessi e quelli obbligatori", () =>
{
	const objective = objectiveView({ measure: "study" }, data);
	assert.deepEqual(objective.params.map(({ name, required }) => [name, required]), [["study", true]]);
	assert.ok(objective.params[0].options.includes("physics"));
	const buildings = objectiveView({ measure: "buildings", params: { state: "active" } }, data);
	assert.deepEqual(buildings.params.find((param) => param.name === "state").options, ["built", "active", "stopped"]);
	assert.equal(buildings.params.find((param) => param.name === "state").value, "active");
	assert.deepEqual(newObjective("study"), { measure: "study", params: {} });
	const { content } = missionEditorView(createDraft(trial), "stages", data, { writable: true });
	assert.equal(content.stages.length, 3);
});

test("gli Studi: l'albero con lo stato di partenza; chi dipende da uno studio rimosso è irraggiungibile", () =>
{
	const mission = { ...trial, studies: { electricalEngineering: "removed" }, excluded: { buildings: ["smelter"], recipes: [] } };
	const { content } = missionEditorView(createDraft(mission), "studies", data, { writable: true });
	const node = (id) => content.nodes.find((each) => each.id === id);
	assert.equal(node("electricalEngineering").status, "removed");
	assert.equal(node("electricalEngineering").chosen, "removed");
	assert.equal(node("electrostaticEnergy").status, "unreachable");
	assert.equal(node("engineering").chosen, null, "lo stato dei dati");
	assert.deepEqual(content.excluded.buildings, ["smelter"]);
});

test("Eventi, Ambiente, Mappa e Carico", () =>
{
	const mission = {
		...trial, events: false, missionEvents: { thaw: { duration: [1, 1], trigger: { probability: 0 }, effects: [] } },
		environment: { troposphere: 80 }, orbitSlots: { orbitMicrowave: 4 }
	};
	const view = (tab) => missionEditorView(createDraft(mission), tab, data, { writable: true }).content;
	const events = view("events");
	assert.equal(events.enabled, false);
	assert.ok(events.standard.find((each) => each.id === "thaw").replaced);
	assert.deepEqual(events.active, ["thaw"], "spenti gli standard, resta il suo");
	const temperature = view("environment").modifiers.find((each) => each.modifier === "troposphere");
	assert.equal(temperature.value, 80);
	assert.equal(typeof temperature.base, "number");
	const map = view("map");
	assert.deepEqual(map.orbits.map(({ orbit, value }) => [orbit, value]), [["orbitMicrowave", 4]], "l'orbita di osservazione ha posti fissi");
	assert.equal(map.photo, `images/planets/sites/${data.sites[trial.site].photo}`);
	assert.ok(map.markers.length > 0, "le risorse generate in superficie");
	const satellites = view("cargo").categories.find((each) => each.category === "satellites");
	assert.ok(satellites.choosable);
	assert.deepEqual(satellites.items.find((each) => each.item === "miningSatellite"),
		{ item: "miningSatellite", fixed: 1, available: true, min: null, max: null, amount: null, base: { min: 0, max: 2, amount: 1 } });
	assert.equal(satellites.used, 300, "il peso del carico proposto: un satellite fisso e uno proposto");
});

test("Mappa: la casella scelta con la sua risorsa o il suo punto della missione; quelle della missione segnate", () =>
{
	const mission = {
		...trial,
		siteResources: [{ type: "alienNest", x: 10, y: 20, known: true }],
		pointsOfInterest: [{ x: 30, y: 40, aspect: "alienCity", name: "Città", content: { materials: { goods: 5 } } }]
	};
	const view = (selected) => missionEditorView(createDraft(mission), "map", data, { writable: true, mapTile: selected }).content;
	const map = view(null);
	assert.equal(map.selected, null);
	assert.deepEqual(map.missionTiles, [{ x: 10, y: 20, shape: "cross" }, { x: 30, y: 40, shape: "star" }], "con la forma del loro tipo");
	assert.ok(!map.markers.some((each) => (each.x === 10 && each.y === 20) || (each.x === 30 && each.y === 40)), "le generate lì se ne vanno");
	assert.deepEqual(map.resourceTypes, ["metal", "mineral", "radioactive", "fumarole", "alienNest"]);
	assert.deepEqual(map.aspects.slice(0, 2), ["meteorite", "crashedProbe"]);

	assert.deepEqual(view({ x: 10, y: 20 }).selected, { x: 10, y: 20, resource: { index: 0, type: "alienNest", known: true }, point: null });
	assert.deepEqual(view({ x: 30, y: 40 }).selected, {
		x: 30, y: 40, resource: null,
		point: { index: 0, aspect: "alienCity", name: "Città", text: "", content: "{\n\t\"materials\": {\n\t\t\"goods\": 5\n\t}\n}" }
	});
	assert.deepEqual(view({ x: 1, y: 2 }).selected, { x: 1, y: 2, resource: null, point: null }, "una casella libera: si aggiunge");
});

test("Carico: per voce fisso, disponibile, minimo, massimo e proposta della missione, con i valori dei dati accanto", () =>
{
	const mission = { ...trial, cargoRules: { ...trial.cargoRules, robots: { choosable: true, items: { roboWorker: { max: 15, amount: 15 }, digger: { available: false } } } } };
	const robots = missionEditorView(createDraft(mission), "cargo", data, { writable: true }).content.categories.find((each) => each.category === "robots");
	assert.deepEqual(robots.items.find((each) => each.item === "roboWorker"),
		{ item: "roboWorker", fixed: 0, available: true, min: null, max: 15, amount: 15, base: { min: 5, max: 25, amount: 10 } });
	assert.equal(robots.items.find((each) => each.item === "digger").available, false);
	assert.equal(robots.used, 15 * 100 + 3 * 500 + 500, "il peso della proposta, senza la voce non disponibile");
});

test("con un sito che non è del pianeta Ambiente e Mappa non si mostrano, ma l'errore sì", () =>
{
	const view = missionEditorView(createDraft({ ...trial, site: "ceres-pole" }), "map", data, { writable: true });
	assert.equal(view.content, null);
	assert.equal(view.errors[0].tab, "general");
});

test("le Campagne: errori del core, missioni col loro titolo, quelle che si possono aggiungere", async () =>
{
	const library = { index: ["tutorial", "trial"], missions: { tutorial: { title: "Tutorial" }, trial } };
	const view = campaignsEditorView(createDraft([{ id: "firstSteps", title: "Primi passi", missions: ["trial"] }]), library, data, { writable: true });
	assert.deepEqual(view.errors, []);
	assert.deepEqual(view.campaigns[0].missions, [{ id: "trial", title: trial.title }]);
	assert.deepEqual(view.campaigns[0].addable, [{ id: "tutorial", title: "Tutorial" }]);
	assert.ok(view.canSave);
	const broken = campaignsEditorView(createDraft([{ id: "x", title: "", missions: [] }]), library, data, { writable: true });
	assert.ok(broken.errors.length > 0 && !broken.canSave);
});
