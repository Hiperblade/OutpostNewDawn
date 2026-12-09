import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { buildGameView } from "../../../ui/game/game-view.js";
import { createPointer, withStudiesToggled, withReportToggled, withStudySelected, cancelled } from "../../../ui/game/pointer.js";
import { readData } from "../../helpers/files.js";
import { landedGame, workData, workGame } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

const studiesPointer = (study = null) => withStudySelected(withStudiesToggled(createPointer()), study);

test("il pannello degli studi c'è solo aperto; Studi e Report non sono mai aperti insieme; Esc lo chiude", () =>
{
	const { game } = landedGame({ mission, data });
	assert.equal(buildGameView(game, data, createPointer()).studies, null);
	const open = withStudiesToggled(createPointer());
	assert.ok(buildGameView(game, data, open).studies);
	assert.equal(withReportToggled(open).studiesOpen, false);
	assert.equal(withStudiesToggled(withReportToggled(createPointer())).reportOpen, false);
	assert.equal(cancelled(open).studiesOpen, false);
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
	assert.ok(tree.links.every((link) => status[link.from] && status[link.to]));
});

test("la coda ha avanzamento e turni stimati; le informazioni dello studio scelto; il riepilogo dei laboratori", () =>
{
	const gameData = workData(data, { autoLab: { consumption: {}, staff: 0, production: { researchAuto: 1 } } });
	const { game } = workGame({ mission, data: gameData, items: ["autoLab"] });
	game.enqueue("medicine");
	game.advanceTurn();
	const studies = buildGameView(game, gameData, studiesPointer("medicine")).studies;
	assert.deepEqual(studies.queue, [{ id: "medicine", progress: 1, points: 4, percent: 25, turnsLeft: 3 }]);
	assert.deepEqual(studies.info, {
		id: "medicine",
		image: "images/illustrations/Medicine.png",
		status: "queued",
		points: 4,
		progress: 1,
		turnsLeft: 3,
		costPerPoint: { researchAuto: 1 },
		requires: { studies: [...data.studies.medicine.requires.studies], discoveries: [] },
		unlocks: { buildings: [{ item: "medicalStructure", image: "images/buildings/medical_structure.gif" }], recipes: [] }
	});
	assert.deepEqual(studies.labs, [{ unit: "researchAuto", produced: 1, used: 1, active: 1, stopped: 0, idle: 0 }]);
});
