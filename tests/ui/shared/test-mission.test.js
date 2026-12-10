import { test } from "node:test";
import assert from "node:assert/strict";
import { writeTestMission, readTestMission } from "../../../ui/shared/test-mission.js";

/** Un archivio del browser in memoria. */
function browserStorage()
{
	const items = {};
	return { getItem: (key) => items[key] ?? null, setItem: (key, text) => { items[key] = text; } };
}

test("la missione in prova passa dall'archivio del browser; parte solo con ?test, senza campagna", () =>
{
	const storage = browserStorage();
	assert.equal(readTestMission("?test", storage), null, "niente in prova");
	writeTestMission(storage, { id: "prova", campaign: "firstSteps" });
	assert.deepEqual(readTestMission("?test", storage), { id: "prova" });
	assert.equal(readTestMission("", storage), null, "senza ?test il gioco parte dal menù");
});
