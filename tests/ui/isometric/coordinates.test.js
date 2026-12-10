import { test } from "node:test";
import assert from "node:assert/strict";
import { TILE, toScreen, toTile, toWorld, visibleTiles, zoomAt, maxZoom } from "../../../ui/isometric/coordinates.js";

const origin = { x: 0, y: 0, zoom: 1 };

test("come in OutpostTLH, la x sale verso destra e la y scende verso destra, mezza casella per passo", () =>
{
	assert.deepEqual(toScreen({ x: 0, y: 0 }, origin), { x: 0, y: 0 });
	assert.deepEqual(toScreen({ x: 1, y: 0 }, origin), { x: 53, y: -23 });
	assert.deepEqual(toScreen({ x: 0, y: 1 }, origin), { x: 53, y: 23 });
	assert.deepEqual(TILE, { width: 106, height: 46 });
});

test("da casella a punto e ritorno, con la telecamera spostata e lo zoom", () =>
{
	const camera = { x: 1234, y: -567, zoom: 0.5 };
	for(const tile of [{ x: 0, y: 0 }, { x: 10, y: 3 }, { x: 149, y: 299 }, { x: 75, y: 150 }])
	{
		assert.deepEqual(toTile(toScreen(tile, camera), camera), tile);
	}
});

test("un clic dentro il rombo di una casella, anche vicino ai suoi angoli, dà quella casella", () =>
{
	const camera = { x: 200, y: 100, zoom: 2 };
	const center = toScreen({ x: 5, y: 7 }, camera);
	const halfWidth = TILE.width / 2 * camera.zoom;
	const halfHeight = TILE.height / 2 * camera.zoom;
	for(const [dx, dy] of [[0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9], [0.4, 0.4]])
	{
		assert.deepEqual(toTile({ x: center.x + dx * halfWidth, y: center.y + dy * halfHeight }, camera), { x: 5, y: 7 });
	}
	assert.deepEqual(toTile({ x: center.x + 1.1 * halfWidth, y: center.y }, camera), { x: 6, y: 8 });
});

test("le caselle visibili coprono tutta la finestra e restano dentro il sito", () =>
{
	const size = { x: 150, y: 300 };
	const viewport = { width: 800, height: 600 };
	const camera = { x: 3000, y: -300, zoom: 1 };
	const range = visibleTiles(camera, viewport, size);
	for(const point of [{ x: 0, y: 0 }, { x: 800, y: 0 }, { x: 0, y: 600 }, { x: 800, y: 600 }, { x: 400, y: 300 }])
	{
		const tile = toTile(point, camera);
		assert.ok(tile.x >= range.x0 && tile.x <= range.x1 && tile.y >= range.y0 && tile.y <= range.y1, JSON.stringify(tile));
	}
	const all = visibleTiles({ x: -10000, y: -10000, zoom: 0.01 }, viewport, size);
	assert.deepEqual(all, { x0: 0, x1: 149, y0: 0, y1: 299 });
});

test("lo zoom intorno a un punto lascia fermo il punto del sito sotto il puntatore", () =>
{
	const camera = { x: 500, y: 40, zoom: 1 };
	const pointer = { x: 320, y: 210 };
	const zoomed = zoomAt(camera, pointer, 2);
	assert.equal(zoomed.zoom, 2);
	const before = toWorld(pointer, camera);
	const after = toWorld(pointer, zoomed);
	assert.ok(Math.abs(after.x - before.x) < 1e-9 && Math.abs(after.y - before.y) < 1e-9);
});

test("lo zoom massimo lascia le immagini alle dimensioni reali: un pixel dell'immagine per pixel dello schermo", () =>
{
	assert.equal(maxZoom(1), 1);
	assert.equal(maxZoom(2), 0.5, "su uno schermo ad alta densità si ferma prima");
});
