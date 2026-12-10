import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { imageList, terrainImage, buildingImage } from "../../../ui/shared/images.js";
import { loadData } from "../../../core/data/load.js";
import { readData, ROOT } from "../../helpers/files.js";

test("l'elenco delle immagini si ricava da edifici, risorse, pianeti e studi, più le Macerie e i cantieri delle parti di sotto", () =>
{
	const data = {
		buildings: {
			pipe: {
				placement: { parts: [{ dx: 0, dy: 0, layer: 0, image: { default: "pipe.gif", ns: "pipe_ns.gif" } }] },
				construction: { image: "site.gif" }
			},
			park: { placement: { parts: [{ dx: 0, dy: 0, layer: 0, image: "park.gif" }] } }
		},
		resources: { metal: { image: "metal.gif" }, pointOfInterest: { aspects: { meteorite: "crater.gif" } } },
		planets: { planets: [{ id: "ignis", type: "volcanic", image: "planet_volcanic.png" }] },
		sites: { "ignis-caldera": { photo: "site_volcanic_1.png" } },
		studies: { physics: { image: "Physics.png" }, civilEngineering: {} }
	};
	assert.deepEqual(imageList(data).filter((path) => !path.includes("/terrains/") && !path.includes("/interface/")).sort(), [
		"images/buildings/park.gif",
		"images/buildings/pipe.gif",
		"images/buildings/pipe_ns.gif",
		// Le Macerie, una per strato, ci sono sempre.
		"images/buildings/ruin_deep.gif",
		"images/buildings/ruin_surface.gif",
		"images/buildings/ruin_underground.gif",
		"images/buildings/site.gif",
		// Il cantiere delle parti di sotto, per strato.
		"images/buildings/site_deep.gif",
		"images/buildings/site_underground.gif",
		"images/illustrations/Physics.png",
		"images/planets/planet_volcanic.png",
		"images/planets/sites/site_volcanic_1.png",
		"images/resources/crater.gif",
		"images/resources/metal.gif"
	]);
});

test("ogni immagine citata dai dati esiste", async () =>
{
	const data = await loadData(readData);
	const missing = imageList(data).filter((path) => !existsSync(join(ROOT, path)));
	assert.deepEqual(missing, []);
});

test("per ogni tipo di pianeta ci sono le immagini del terreno: tre strati, cinque spianature; più il terreno stellato dell'orbita", () =>
{
	const data = { buildings: {}, resources: {}, sites: {}, planets: { planets: [
		{ id: "ignis", type: "volcanic", image: "planet_volcanic.png" },
		{ id: "vulcan", type: "volcanic", image: "planet_volcanic.png" }
	] } };
	const terrains = imageList(data).filter((path) => path.includes("/terrains/"));
	assert.equal(terrains.length, 16);
	assert.ok(terrains.includes("images/planets/terrains/terrain_orbit.png"));
	assert.ok(terrains.includes("images/planets/terrains/terrain_volcanic_deep_inaccessible.png"));
	assert.equal(terrainImage("volcanic", "surface", 0), "images/planets/terrains/terrain_volcanic_surface_levelled.png");
	assert.equal(terrainImage("ice", "underground", 4), "images/planets/terrains/terrain_ice_underground_impervious.png");
});

test("l'immagine di un condotto è la variante dei suoi lati collegati, se c'è; altrimenti quella di base", () =>
{
	const image = { ns: "pipe_ns.gif", ew: "pipe_ew.gif", default: "pipe_nesw.gif" };
	assert.equal(buildingImage(image, "ns"), "images/buildings/pipe_ns.gif");
	assert.equal(buildingImage(image, "n"), "images/buildings/pipe_ns.gif", "la fine di una linea nord-sud");
	assert.equal(buildingImage(image, "w"), "images/buildings/pipe_ew.gif", "la fine di una linea est-ovest");
	assert.equal(buildingImage(image, "ne"), "images/buildings/pipe_nesw.gif", "un angolo non ha un'immagine sua");
	assert.equal(buildingImage(image, "nes"), "images/buildings/pipe_nesw.gif");
	assert.equal(buildingImage(image), "images/buildings/pipe_nesw.gif");
	assert.equal(buildingImage("module.gif", "ns"), "images/buildings/module.gif");
});

test("le spianature intermedie, lasciate dalla Ruspa, hanno l'immagine della loro fascia", () =>
{
	assert.equal(terrainImage("desert", "surface", 3), terrainImage("desert", "surface", 4));
	assert.equal(terrainImage("desert", "surface", 6), terrainImage("desert", "surface", 8));
});
