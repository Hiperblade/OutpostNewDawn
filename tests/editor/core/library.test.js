import { test } from "node:test";
import assert from "node:assert/strict";
import { loadLibrary, savedMission, deletedMission, savedCampaigns, commit, toJson } from "../../../editor/core/library.js";

/** Un archivio in memoria, come la cartella data/. */
function folder(files)
{
	const texts = Object.fromEntries(Object.entries(files).map(([path, value]) => [path, toJson(value)]));
	return {
		texts,
		read: async (path) => texts[path] ?? null,
		write: async (path, text) => { texts[path] = text; },
		remove: async (path) => { delete texts[path]; }
	};
}

const files = () => folder({
	"missions/index.json": ["tutorial", "trial"],
	"campaigns.json": [{ id: "firstSteps", title: "Primi passi", missions: ["tutorial", "trial", "secret"] }],
	"missions/tutorial.json": { id: "tutorial" },
	"missions/trial.json": { id: "trial" },
	"missions/secret.json": { id: "secret" }
});

test("i file si leggono: l'elenco, le campagne e le missioni di entrambi", async () =>
{
	const library = await loadLibrary(files());
	assert.deepEqual(Object.keys(library.missions), ["tutorial", "trial", "secret"]);
});

test("salvare una missione nuova la mette in fondo all'elenco; una che c'è già scrive solo il suo file", async () =>
{
	const storage = files();
	const library = await loadLibrary(storage);
	const added = savedMission(library, { id: "desert", title: "Deserto" }, null);
	assert.deepEqual(added.writes.map((write) => write.path), ["missions/desert.json", "missions/index.json"]);
	const after = await commit(storage, added);
	assert.deepEqual(JSON.parse(storage.texts["missions/index.json"]), ["tutorial", "trial", "desert"]);
	assert.deepEqual(after.missions.desert, { id: "desert", title: "Deserto" });
	assert.deepEqual(savedMission(after, { id: "trial", title: "Nuovo" }).writes.map((write) => write.path), ["missions/trial.json"]);
});

test("cambiare l'id di una missione rinomina il file e la cambia nell'elenco e nelle campagne", async () =>
{
	const storage = files();
	const after = await commit(storage, savedMission(await loadLibrary(storage), { id: "trial-two" }, "trial"));
	assert.ok(!("missions/trial.json" in storage.texts));
	assert.deepEqual(after.index, ["tutorial", "trial-two"]);
	assert.deepEqual(JSON.parse(storage.texts["campaigns.json"])[0].missions, ["tutorial", "trial-two", "secret"]);
});

test("eliminare una missione la toglie dai file, dall'elenco e dalle campagne", async () =>
{
	const storage = files();
	const after = await commit(storage, deletedMission(await loadLibrary(storage), "tutorial"));
	assert.ok(!("missions/tutorial.json" in storage.texts));
	assert.deepEqual(JSON.parse(storage.texts["missions/index.json"]), ["trial"]);
	assert.deepEqual(after.campaigns[0].missions, ["trial", "secret"]);
});

test("salvare le campagne scrive campaigns.json", async () =>
{
	const storage = files();
	await commit(storage, savedCampaigns(await loadLibrary(storage), [{ id: "other", title: "Altra", missions: ["trial"] }]));
	assert.equal(JSON.parse(storage.texts["campaigns.json"])[0].id, "other");
});

test("una campagna che resta senza missioni sparisce con l'ultima", async () =>
{
	const storage = folder({
		"missions/index.json": ["solo"],
		"campaigns.json": [{ id: "alone", title: "Sola", missions: ["solo"] }],
		"missions/solo.json": { id: "solo" }
	});
	const after = await commit(storage, deletedMission(await loadLibrary(storage), "solo"));
	assert.deepEqual(after.campaigns, []);
});
