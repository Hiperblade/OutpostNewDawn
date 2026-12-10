/**
 * Le coordinate della mappa isometrica (docs/ui/ui.md, "Mappa isometrica"): matematica pura.
 *
 * Il "mondo" è il piano della mappa in pixel a zoom 1, con il centro della casella (0, 0) nell'origine.
 * Come in OutpostTLH la x sale verso destra e la y scende verso destra, mezza casella per passo.
 * La telecamera è il punto del mondo nell'angolo in alto a sinistra dello schermo, più lo zoom:
 * schermo = (mondo − telecamera) × zoom.
 */

/** Il rombo di una casella, in pixel a zoom 1 (le immagini del terreno sono larghe 106-107 px). */
export const TILE = { width: 106, height: 46 };

const HALF_WIDTH = TILE.width / 2;
const HALF_HEIGHT = TILE.height / 2;

/** Il centro di una casella nel mondo. Accetta anche caselle frazionarie. */
export function tileToWorld(tile)
{
	return { x: (tile.x + tile.y) * HALF_WIDTH, y: (tile.y - tile.x) * HALF_HEIGHT };
}

/** La casella frazionaria sotto un punto del mondo (il centro di una casella ha coordinate intere). */
export function worldToTile(point)
{
	const sum = point.x / HALF_WIDTH;
	const difference = point.y / HALF_HEIGHT;
	return { x: (sum - difference) / 2, y: (sum + difference) / 2 };
}

/** Il punto del mondo sotto un punto dello schermo. */
export function toWorld(point, camera)
{
	return { x: point.x / camera.zoom + camera.x, y: point.y / camera.zoom + camera.y };
}

/** Il centro di una casella sullo schermo. */
export function toScreen(tile, camera)
{
	const world = tileToWorld(tile);
	return { x: (world.x - camera.x) * camera.zoom, y: (world.y - camera.y) * camera.zoom };
}

/** La casella sotto un punto dello schermo: il rombo di una casella è il quadrato di lato 1 intorno al suo centro. */
export function toTile(point, camera)
{
	const tile = worldToTile(toWorld(point, camera));
	return { x: Math.round(tile.x), y: Math.round(tile.y) };
}

/**
 * Le caselle da disegnare: il rettangolo di caselle che contiene la finestra, tagliato ai bordi del sito.
 * @returns {{ x0: number, x1: number, y0: number, y1: number }} estremi compresi
 */
export function visibleTiles(camera, viewport, size)
{
	const corners = [[0, 0], [viewport.width, 0], [0, viewport.height], [viewport.width, viewport.height]]
		.map(([x, y]) => worldToTile(toWorld({ x, y }, camera)));
	const xs = corners.map((tile) => tile.x);
	const ys = corners.map((tile) => tile.y);
	const clamp = (value, max) => Math.min(max, Math.max(0, value));
	return {
		x0: clamp(Math.floor(Math.min(...xs)), size.x - 1),
		x1: clamp(Math.ceil(Math.max(...xs)), size.x - 1),
		y0: clamp(Math.floor(Math.min(...ys)), size.y - 1),
		y1: clamp(Math.ceil(Math.max(...ys)), size.y - 1)
	};
}

/**
 * Lo zoom massimo: un pixel delle immagini diventa al più un pixel dello schermo, così non si sgranano.
 * @param {number} ratio i pixel dello schermo per pixel della pagina (`devicePixelRatio`)
 */
export const maxZoom = (ratio) => 1 / ratio;

/** La telecamera con un nuovo zoom, che lascia fermo il punto del mondo sotto `pointer`. */
export function zoomAt(camera, pointer, zoom)
{
	const world = toWorld(pointer, camera);
	return { x: world.x - pointer.x / zoom, y: world.y - pointer.y / zoom, zoom };
}

/** La telecamera che mette una casella al centro della finestra. */
export function centerOn(tile, viewport, zoom)
{
	return centerOnPoint(tileToWorld(tile), viewport, zoom);
}

/** La telecamera che mette al centro della vista un punto del mondo. */
export function centerOnPoint(world, viewport, zoom)
{
	return { x: world.x - viewport.width / 2 / zoom, y: world.y - viewport.height / 2 / zoom, zoom };
}
