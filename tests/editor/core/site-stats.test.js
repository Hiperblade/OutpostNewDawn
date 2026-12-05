import { test } from "node:test";
import assert from "node:assert/strict";
import { siteStats } from "../../../editor/core/site-stats.js";
import { LEVELING } from "../../../core/map/site-generator.js";

const { clear, rough, impervious, inaccessible } = LEVELING;
const RULES = { landingArea: 1, metalWithin: 2, resourceBorder: 1 };

/** Un sito 4×3 scritto a mano, con tutti gli strati uguali. */
function generated(resources, landing = { x: 1, y: 0 })
{
	const cells = Uint8Array.from([
		clear, clear, rough, inaccessible,
		clear, impervious, rough, clear,
		clear, clear, clear, clear
	]);
	return {
		seed: 4, size: { x: 4, y: 3 }, landing, resources,
		layers: { surface: cells, underground: cells, deep: cells }
	};
}

test("le statistiche contano il terreno per tipo in ogni strato e le risorse per tipo", () =>
{
	const stats = siteStats(generated([{ type: "metal", layer: "surface", x: 2, y: 1 }]), RULES);
	assert.deepEqual(stats.terrain.surface, { clear: 8, rough: 2, impervious: 1, inaccessible: 1 });
	assert.deepEqual(stats.resources, { metal: 1 });
});

test("le statistiche dicono quali regole dei siti giocabili sono rispettate", () =>
{
	const good = siteStats(generated([{ type: "metal", layer: "surface", x: 2, y: 1 }]), RULES);
	assert.deepEqual(good.playable, { landing: true, metalNear: true, noResourceOnBorder: true });
	const bad = siteStats(generated([{ type: "metal", layer: "surface", x: 3, y: 1 }], null), RULES);
	assert.deepEqual(bad.playable, { landing: false, metalNear: false, noResourceOnBorder: false });
});
