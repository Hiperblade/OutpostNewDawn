import { test } from "node:test";
import assert from "node:assert/strict";
import { toScreen } from "../../../editor/ui/site-grid.js";

const SIZE = { x: 150, y: 300 };

test("la griglia mostra il sito sdraiato, come la minimappa: y in orizzontale, x che cresce verso l'alto", () =>
{
	assert.deepEqual(toScreen(0, 0, SIZE), { column: 0, row: 149 });
	assert.deepEqual(toScreen(149, 0, SIZE), { column: 0, row: 0 });
	assert.deepEqual(toScreen(0, 299, SIZE), { column: 299, row: 149 });
	assert.deepEqual(toScreen(10, 20, SIZE), { column: 20, row: 139 });
});
