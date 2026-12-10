import { test } from "node:test";
import assert from "node:assert/strict";
import { siteMapLayout, tileToSiteMap, siteMapToTile } from "../../../ui/shared/site-map.js";

test("la mappa del sito è la foto di OutpostTLH: la x sale verso l'alto, la y va a destra", () =>
{
	// Un sito di 150 × 300 caselle in una mappa larga 300 pixel: un pixel per casella.
	const layout = siteMapLayout({ x: 150, y: 300 }, 300);
	assert.equal(layout.height, 150);
	assert.deepEqual(tileToSiteMap(layout, { x: 0, y: 0 }), { x: 0.5, y: 149.5 }, "in basso a sinistra");
	assert.deepEqual(tileToSiteMap(layout, { x: 149, y: 299 }), { x: 299.5, y: 0.5 }, "in alto a destra");
});

test("un clic sulla mappa sceglie la casella che lì si vede", () =>
{
	const layout = siteMapLayout({ x: 150, y: 300 }, 600);
	for(const tile of [{ x: 0, y: 0 }, { x: 37, y: 212 }, { x: 149, y: 299 }])
	{
		assert.deepEqual(siteMapToTile(layout, tileToSiteMap(layout, tile)), tile);
	}
});

test("in un riquadro più alto che largo la mappa sta al centro, intera", () =>
{
	// La mappa orbitale è quadrata: in un riquadro 220 × 110 è alta 110 e larga 110, con 55 pixel liberi per parte.
	const layout = siteMapLayout({ x: 24, y: 24 }, 220, 110);
	assert.deepEqual(tileToSiteMap(layout, { x: 23, y: 0 }), { x: 55 + 110 / 48, y: 110 / 48 });
	assert.deepEqual(siteMapToTile(layout, { x: 164, y: 109 }), { x: 0, y: 23 });
});
