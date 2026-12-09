import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { validateCampaigns, startStatuses, validateMission } from "../../../core/editor.js";
import { readData } from "../../helpers/files.js";

const data = await loadData(readData);

test("le campagne si controllano: id unico, titolo, immagine di un pianeta, missioni dell'elenco e non ripetute", async () =>
{
	const campaigns = await readData("campaigns");
	const index = await readData("missions/index");
	assert.deepEqual(validateCampaigns(campaigns, index, data), []);
	const errors = validateCampaigns([
		{ id: "uno", title: "Uno", image: "arida", missions: ["trial"] },
		{ id: "uno", title: "", image: "vulcan", missions: ["trial", "ghost", "trial"] },
		{ id: "due due", title: "Due", missions: [] }
	], index, data);
	for(const expected of [/^campaigns\.1.*già/, /^campaigns\.1.*titolo/, /^campaigns\.1.*vulcan/, /^campaigns\.1.*ghost/,
		/^campaigns\.1.*trial.*ripetuta/, /^campaigns\.2.*id/, /^campaigns\.2.*almeno una missione/])
	{
		assert.ok(errors.some((error) => expected.test(error)), `manca ${expected}: ${errors.join(" | ")}`);
	}
	assert.ok(!errors.some((error) => /^campaigns\.0/.test(error)));
});

test("gli stati di partenza degli studi: quelli della missione prima dei dati; chi richiede uno studio rimosso è irraggiungibile", () =>
{
	const statuses = startStatuses(data, { studies: { deepDrilling: "available", electricalEngineering: "removed" } });
	assert.equal(statuses.engineering, "completed");
	assert.equal(statuses.deepDrilling, "available");
	assert.equal(statuses.electricalEngineering, "removed");
	assert.equal(statuses.electrostaticEnergy, "unreachable");
	assert.equal(startStatuses(data, {}).deepDrilling, "removed", "lo stato dei dati");
});

test("il controllo della missione è lo stesso del gioco", async () =>
{
	assert.deepEqual(validateMission(await readData("missions/trial"), data), []);
	assert.ok(validateMission({ id: "x", planet: "arida", site: "arida-canyon", turnLimit: -1 }, data).some((error) => /^turnLimit/.test(error)));
});
