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
		environment: { troposphere: 80 }, orbitSlots: { orbitObservation: 4 }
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
	assert.deepEqual(map.orbits.find((each) => each.orbit === "orbitObservation"), { orbit: "orbitObservation", base: map.orbits.find((each) => each.orbit === "orbitObservation").base, value: 4 });
	assert.ok(map.preview.leveling.length > 0);
	const satellites = view("cargo").categories.find((each) => each.category === "satellites");
	assert.ok(satellites.choosable);
	assert.equal(satellites.items.find((each) => each.item === "miningSatellite").amount, 1);
	assert.equal(satellites.used, 150);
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
