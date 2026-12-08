import { test } from "node:test";
import assert from "node:assert/strict";
import { useTexts, getText } from "../../../ui/shared/texts.js";
import { readData, readTexts } from "../../helpers/files.js";

const SAMPLE = {
	names: { ironBar: "Barre di Ferro", smelter: "Fonderia" },
	descriptions: { smelter: "Fonde il metallo grezzo." },
	messages: { missingMaterial: "Mancano {amount} {material}" }
};

test("getText riempie i segnaposto e al posto degli id del gioco mette il nome", () =>
{
	useTexts(SAMPLE);
	assert.equal(getText("missingMaterial", { amount: 3, material: "ironBar" }), "Mancano 3 Barre di Ferro");
});

test("ogni id dei dati ha un nome in data/texts/it", async () =>
{
	const names = await readTexts("names");
	const planets = await readData("planets");
	const ids = [];
	for(const file of ["buildings", "resources", "materials", "studies", "recipes", "discoveries", "events", "objectives", "cargo"])
	{
		ids.push(...Object.keys(await readData(file)));
	}
	ids.push(...planets.planets.map((planet) => planet.id), ...Object.keys(planets.planetTypes));
	ids.push(...planets.planets.flatMap((planet) => planet.sites));
	ids.push("surface", "underground", "deep", "levelled", "clear", "rough", "impervious", "inaccessible");
	assert.deepEqual(ids.filter((id) => !(id in names)), []);
});

test("un segnaposto con lettere accentate si riempie lo stesso", () =>
{
	useTexts({ names: { ironBar: "Barre di Ferro" }, descriptions: {}, messages: { missing: "Mancano {quantità} {materiale}" } });
	assert.equal(getText("missing", { quantità: 2, materiale: "ironBar" }), "Mancano 2 Barre di Ferro");
});

test("ogni categoria degli edifici ha il suo nome per le schede del selettore", async () =>
{
	const messages = await readTexts("messages");
	const categories = new Set(Object.values(await readData("buildings")).map((building) => building.category));
	assert.deepEqual([...categories].filter((category) => !(`category.${category}` in messages)), []);
});
