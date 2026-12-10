import { test } from "node:test";
import assert from "node:assert/strict";
import { tileToWorld } from "../../../ui/isometric/coordinates.js";
import { minimapLayout, worldToMinimap, minimapToWorld } from "../../../ui/isometric/minimap.js";

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`);

test("la minimappa è un rombo come la mappa: la casella (0, 0) a sinistra, a metà altezza; l'angolo opposto a destra", () =>
{
	const layout = minimapLayout({ x: 10, y: 10 }, 200);
	close(layout.height, 200 * 46 / 106);
	// Il centro della casella (0, 0) e quello della casella (9, 9): mezza casella dentro dai due angoli del rombo.
	const left = worldToMinimap(layout, tileToWorld({ x: 0, y: 0 }));
	const right = worldToMinimap(layout, tileToWorld({ x: 9, y: 9 }));
	close(left.x, 10);
	close(left.y, layout.height / 2);
	close(right.x, 190);
	close(right.y, layout.height / 2);
	// Lo stesso punto con la trasformazione dell'immagine dall'alto (centro della casella = punto + 0,5).
	const [a, b, c, d, e, f] = layout.matrix;
	const top = { x: 9.5, y: 0.5 };
	const mapped = worldToMinimap(layout, tileToWorld({ x: 9, y: 0 }));
	close(a * top.x + c * top.y + e, mapped.x);
	close(b * top.x + d * top.y + f, mapped.y);
});

test("un clic sulla minimappa porta al punto del mondo che lì si vede", () =>
{
	const layout = minimapLayout({ x: 30, y: 20 }, 220);
	const world = tileToWorld({ x: 12, y: 7 });
	const back = minimapToWorld(layout, worldToMinimap(layout, world));
	close(back.x, world.x);
	close(back.y, world.y);
});
