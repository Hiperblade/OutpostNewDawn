import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { buildGameView } from "../../../ui/game/game-view.js";
import { createPointer, withPageToggled } from "../../../ui/game/pointer.js";
import { noticeLevel, noticesOf, noticeText } from "../../../ui/shared/notices.js";
import { readData } from "../../helpers/files.js";
import { landedGame } from "../../helpers/game.js";

const data = await loadData(readData);
const trial = await readData("missions/trial");

/** Un evento duraturo che parte di sicuro alla fine del turno `turn`, e un conto alla rovescia visibile. */
const missionEvents = {
	gust: {
		duration: 2, trigger: { probability: 1, once: true, conditions: [{ measure: "turn", value: 1 }] },
		effects: [{ effect: "modifyEnvironment", modifier: "troposphere", change: 10 }]
	},
	solarFlare: {
		duration: 3, trigger: { probability: 1, once: true, conditions: [{ measure: "turn", value: 50, visible: true }] },
		effects: [{ effect: "modifyEnvironment", modifier: "ionosphere", value: 0 }]
	}
};

const reportOf = (game) => buildGameView(game, data, withPageToggled(createPointer(), "report")).report;

test("la tabella dei fatti: pericoli, avvisi, informazioni; i pericoli per primi", () =>
{
	assert.deepEqual(["eventStarted", "eventHappened", "eventDamage", "buildingCompleted"].map(noticeLevel), ["danger", "danger", "warning", "info"]);
	const facts = [{ type: "buildingCompleted", item: "agridome" }, { type: "eventStarted", event: "gust", turns: 2 }, { type: "tilesRevealed" }];
	assert.deepEqual(noticesOf(facts).map(({ level, fact }) => [level, fact.type]), [["danger", "eventStarted"], ["info", "buildingCompleted"]]);
	const getText = (id, values) => `${id}:${values.event}`;
	assert.equal(noticeText({ type: "eventHappened", event: "meltdown" }, getText), "eventHappened:meltdown");
});

test("Report: Eventi in corso con i turni rimasti e i conti alla rovescia; Notifiche dell'ultimo turno giocato; avvisi brevi dei pericoli", () =>
{
	const { game } = landedGame({ mission: { ...trial, events: false, missionEvents }, data });
	assert.deepEqual(reportOf(game).events, { active: [], countdowns: [{ event: "solarFlare", turns: 49 }] });
	const before = buildGameView(game, data, createPointer()).notices;
	const report = game.advanceTurn();
	assert.ok(report.facts.some((fact) => fact.type === "eventStarted"));

	const view = reportOf(game);
	assert.deepEqual(view.events.active, [{ event: "gust", turnsLeft: 2 }]);
	assert.deepEqual(view.notifications[0], { level: "danger", fact: { type: "eventStarted", event: "gust", turns: 2 } });
	const notices = buildGameView(game, data, createPointer()).notices;
	assert.notEqual(notices.turn, before.turn, "un turno nuovo: gli avvisi si mostrano di nuovo");
	assert.deepEqual(notices.items.map(({ fact }) => fact.type), ["eventStarted"]);

	const calm = landedGame({ mission: { ...trial, events: false }, data }).game;
	assert.equal(reportOf(calm).events, null, "senza eventi la sezione non c'è");
});
