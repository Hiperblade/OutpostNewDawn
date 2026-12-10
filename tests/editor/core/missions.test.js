import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { validateMission } from "../../../core/editor.js";
import { tabOfError, freeId, newMission, duplicateMission, newCampaign, withPlanet } from "../../../editor/core/missions.js";
import { readData } from "../../helpers/files.js";

const data = await loadData(readData);

test("un errore porta alla scheda del suo campo; i campi generali e quelli sconosciuti a Generale", () =>
{
	assert.equal(tabOfError("stages.0.objectives.1: la misura \"x\" non esiste"), "stages");
	assert.equal(tabOfError("always.0: ..."), "stages");
	assert.equal(tabOfError("missionEvents.storm: ..."), "events");
	assert.equal(tabOfError("events: ..."), "events");
	assert.equal(tabOfError("environment.temperature: ..."), "environment");
	assert.equal(tabOfError("orbitSlots.orbitMicrowave: ..."), "map");
	assert.equal(tabOfError("cargo.teleporter: ..."), "cargo");
	assert.equal(tabOfError("cargoRules.robots: ..."), "cargo");
	assert.equal(tabOfError("studies.magic: ..."), "studies");
	assert.equal(tabOfError("excluded.buildings: ..."), "studies");
	assert.equal(tabOfError("site: ..."), "general");
	assert.equal(tabOfError("turnLimit: ..."), "general");
});

test("una missione nuova passa il controllo del core; la copia ha un id libero", () =>
{
	const id = freeId("missione", ["missione", "missione-2"]);
	assert.equal(id, "missione-3");
	assert.deepEqual(validateMission(newMission(data, id), data), []);
	const copy = duplicateMission(newMission(data, "a"), "b");
	assert.equal(copy.id, "b");
});

test("una campagna nuova ha un id libero; cambiare pianeta prende il suo primo sito", () =>
{
	assert.equal(newCampaign([{ id: "campaign" }, { id: "campaign2" }]).id, "campaign3");
	const planet = data.planets.planets[1];
	assert.equal(withPlanet(newMission(data, "a"), data, planet.id).site, planet.sites[0]);
});
