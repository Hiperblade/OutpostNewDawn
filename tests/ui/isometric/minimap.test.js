import { test } from "node:test";
import assert from "node:assert/strict";
import { centerOn } from "../../../ui/isometric/coordinates.js";
import { siteMapLayout, tileToSiteMap } from "../../../ui/shared/site-map.js";
import { viewportOutline } from "../../../ui/isometric/minimap.js";

test("il contorno verde della minimappa è centrato sulla casella al centro della mappa isometrica", () =>
{
	const layout = siteMapLayout({ x: 150, y: 300 }, 300);
	const viewport = { width: 1000, height: 600 };
	const tile = { x: 40, y: 120 };
	const outline = viewportOutline(layout, centerOn(tile, viewport, 0.5), viewport);
	assert.equal(outline.length, 4);
	const center = { x: outline.reduce((sum, p) => sum + p.x, 0) / 4, y: outline.reduce((sum, p) => sum + p.y, 0) / 4 };
	const expected = tileToSiteMap(layout, tile);
	assert.ok(Math.abs(center.x - expected.x) < 1e-9 && Math.abs(center.y - expected.y) < 1e-9, JSON.stringify({ center, expected }));
});
