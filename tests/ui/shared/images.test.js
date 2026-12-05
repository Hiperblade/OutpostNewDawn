import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { imageList } from "../../../ui/shared/images.js";
import { loadData } from "../../../core/data/load.js";
import { readData, ROOT } from "../../helpers/files.js";

test("l'elenco delle immagini si ricava da edifici, risorse e pianeti", () =>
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
		planets: { planets: [{ id: "ignis", image: "planet_volcanic.png" }] },
		sites: { "ignis-caldera": { photo: "site_volcanic_1.png" } }
	};
	assert.deepEqual(imageList(data).sort(), [
		"images/buildings/park.gif",
		"images/buildings/pipe.gif",
		"images/buildings/pipe_ns.gif",
		"images/buildings/site.gif",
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
