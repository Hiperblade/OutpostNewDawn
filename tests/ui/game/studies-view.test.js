import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { buildGameView } from "../../../ui/game/game-view.js";
import { createPointer, withPageToggled, withStudySelected, withStudyCollapsed } from "../../../ui/game/pointer.js";
import { readData } from "../../helpers/files.js";
import { landedGame, workData, workGame } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

const studiesPointer = (study = null) => withStudySelected(withPageToggled(createPointer(), "studies"), study);

test("il pannello degli studi c'è solo aperto", () =>
{
	const { game } = landedGame({ mission, data });
	assert.equal(buildGameView(game, data, createPointer()).studies, null);
	assert.ok(buildGameView(game, data, studiesPointer()).studies);
});

test("nell'albero ci sono solo gli studi completati, in coda e disponibili, con le miniature degli edifici che sbloccano", () =>
{
	const { game } = landedGame({ mission, data });
	game.enqueue("medicine");
	const { tree } = buildGameView(game, data, studiesPointer()).studies;
	const status = Object.fromEntries(tree.nodes.map((node) => [node.id, node.status]));
	assert.equal(status.civilEngineering, "completed");
	assert.equal(status.medicine, "queued");
	assert.equal(status.physics, "available");
	assert.equal(status.deepDrilling, undefined, "rimosso");
	assert.equal(status.cryogenics, undefined, "bloccato");
	const medicine = tree.nodes.find((node) => node.id === "medicine");
	assert.deepEqual(medicine.unlocks, [{ item: "medicalStructure", image: "images/buildings/medical_structure.gif" }]);
	assert.equal(medicine.image, "images/illustrations/Medicine.png");
	assert.deepEqual(medicine.missing, [{ material: "researchAuto", reason: "facility" }], "nessun laboratorio");
	assert.ok(tree.links.every((link) => status[link.from] && status[link.to]));
});

test("comprimere uno studio nasconde quelli dopo di lui; il compresso segna se fra i nascosti ce n'è uno disponibile", () =>
{
	const { game } = landedGame({ mission, data });
	const nodeOf = (pointer, id) => buildGameView(game, data, pointer).studies.tree.nodes.find((node) => node.id === id);
	const open = nodeOf(studiesPointer(), "basicResearch");
	assert.equal(open.collapsible, true);
	assert.equal(open.collapsed, false);
	assert.equal(open.alert, false);
	// La Fisica richiede solo la Ricerca di base.
	assert.deepEqual(data.studies.physics.requires.studies, ["basicResearch"]);
	const folded = withStudyCollapsed(studiesPointer(), "basicResearch");
	assert.equal(nodeOf(folded, "physics"), undefined);
	assert.equal(nodeOf(folded, "basicResearch").collapsed, true);
	assert.equal(nodeOf(folded, "basicResearch").alert, true, "la Fisica è disponibile");
	assert.equal(nodeOf(withStudyCollapsed(folded, "basicResearch"), "physics").id, "physics", "un altro clic la riapre");
});

test("la coda ha avanzamento e turni stimati; le informazioni dello studio scelto; il riepilogo dei laboratori", () =>
{
	const gameData = workData(data, { autoLab: { consumption: {}, staff: 0, production: { researchAuto: 1 } } });
	const { game } = workGame({ mission, data: gameData, items: ["autoLab"] });
	game.enqueue("medicine");
	game.advanceTurn();
	const studies = buildGameView(game, gameData, studiesPointer("medicine")).studies;
	assert.deepEqual(studies.queue, [{ id: "medicine", image: "images/illustrations/Medicine.png", progress: 1, points: 4, percent: 25, turnsLeft: 3, missing: [] }]);
	assert.deepEqual(studies.info, {
		id: "medicine",
		image: "images/illustrations/Medicine.png",
		status: "queued",
		points: 4,
		progress: 1,
		turnsLeft: 3,
		costPerPoint: { researchAuto: 1 },
		requires: null,
		unlocks: { buildings: [{ item: "medicalStructure", image: "images/buildings/medical_structure.gif" }], recipes: [] }
	});
	assert.deepEqual(studies.labs, {
		units: [{ unit: "researchAuto", produced: 1, used: 1, active: 1, stopped: 0, idle: 0 }],
		buildings: [{ building: "autoLab", image: "images/buildings/auto_lab.gif", active: 1, stopped: 0, idle: 0 }]
	});
});

test("la scheda di uno studio bloccato dice che cosa richiede", () =>
{
	const { game } = landedGame({ mission, data });
	const { info } = buildGameView(game, data, studiesPointer("cryogenics")).studies;
	assert.equal(info.status, "locked");
	assert.deepEqual(info.requires, data.studies.cryogenics.requires);
});
