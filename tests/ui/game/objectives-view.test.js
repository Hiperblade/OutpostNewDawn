import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { buildGameView } from "../../../ui/game/game-view.js";
import { createPointer, withPageToggled, withStageSeen, withReportSection, cancelled } from "../../../ui/game/pointer.js";
import { readData } from "../../helpers/files.js";
import { landedGame } from "../../helpers/game.js";

const data = await loadData(readData);
const trial = await readData("missions/trial");

const missionWith = (changes) => ({ id: trial.id, planet: trial.planet, site: trial.site, ...changes });
const stage = (title, ...objectives) => ({ title, text: `Testo di ${title}`, objectives });

test("il riquadro degli obiettivi: la tappa, gli obiettivi, i requisiti fatti sul totale e i turni rimasti", () =>
{
	const mission = missionWith({
		turnLimit: 10,
		stages: [stage("Prima", { measure: "study", params: { study: "medicine" }, showSteps: true }, { measure: "turn", value: 1 })]
	});
	const { game } = landedGame({ mission, data });
	const { objectives } = buildGameView(game, data, createPointer());
	assert.deepEqual(objectives.stage, { index: 0, count: 1, title: "Prima", text: "Testo di Prima" });
	assert.equal(objectives.turnsLeft, 9);
	assert.deepEqual(objectives.objectives.map((each) => [each.key, each.reached]), [["0.0", false], ["0.1", true]]);
	// Medicina: lo studio e la misura, nessuno fatto; il turno: un requisito, fatto.
	assert.deepEqual(objectives.progress, { done: 1, total: 3 });
});

test("il riquadro non c'è quando non ha niente da mostrare, né quando la colonia prosegue dopo la vittoria", () =>
{
	const { game } = landedGame({ mission: missionWith({}), data });
	assert.equal(buildGameView(game, data, createPointer()).objectives, null);
	const { game: won } = landedGame({ mission: missionWith({ stages: [stage("Unica", { measure: "turn", value: 1 })] }), data });
	assert.equal(won.continueAfterVictory(), "ok");
	assert.equal(buildGameView(won, data, createPointer()).objectives, null);
});

test("la finestra della tappa si apre una volta per tappa; quelle di vittoria e di sconfitta restano finché si sceglie", () =>
{
	const mission = missionWith({ stages: [stage("Prima", { measure: "turn", value: 2 }), stage("Seconda", { measure: "turn", value: 3 })] });
	const { game } = landedGame({ mission, data });
	assert.deepEqual(buildGameView(game, data, createPointer()).window, { kind: "stage", index: 0, count: 2, title: "Prima", text: "Testo di Prima" });
	const seen = withStageSeen(createPointer(), 0);
	assert.equal(buildGameView(game, data, seen).window, null);
	game.advanceTurn();
	assert.equal(buildGameView(game, data, seen).window.title, "Seconda");
	game.advanceTurn();
	assert.deepEqual(buildGameView(game, data, withStageSeen(seen, 1)).window, { kind: "victory", reason: "stages", turn: 3 });
	assert.equal(game.continueAfterVictory(), "ok");
	assert.equal(buildGameView(game, data, withStageSeen(seen, 1)).window, null);

	const losing = missionWith({ turnLimit: 2, stages: [stage("Prima", { measure: "turn", value: 5 })] });
	const { game: lost } = landedGame({ mission: losing, data });
	lost.advanceTurn();
	assert.deepEqual(buildGameView(lost, data, withStageSeen(createPointer(), 0)).window, { kind: "defeat", reason: "turnLimit", objective: null, turn: 2 });
	const always = missionWith({ always: [{ measure: "material", params: { material: "roboWorker" }, value: 1, outcome: "defeat" }] });
	const { game: other } = landedGame({ mission: always, data });
	const { window } = buildGameView(other, data, createPointer());
	assert.deepEqual([window.reason, window.objective.measure], ["always.0", "material"]);
});

test("il Report ha gli obiettivi; il riquadro apre il Report con la sezione Obiettivi espansa", () =>
{
	const { game } = landedGame({ mission: missionWith({ stages: [stage("Prima", { measure: "turn", value: 9 })] }), data });
	const pointer = withReportSection(createPointer(), "objectives");
	const view = buildGameView(game, data, pointer);
	assert.deepEqual([view.page, view.reportSection], ["report", "objectives"]);
	assert.equal(view.report.objectives.stage.title, "Prima");
	assert.equal(buildGameView(game, data, withPageToggled(pointer, "report")).reportSection, null);
	assert.equal(cancelled(pointer).page, null);
});
