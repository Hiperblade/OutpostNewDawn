/**
 * La minimappa della partita (docs/ui/ui.md, "Minimappa"): lo strato che si guarda visto dall'alto, girato come la
 * mappa isometrica (un rombo), con il riquadro della parte visibile. Un clic sposta la vista lì. La geometria è pura e
 * testata; il disegno parte dall'immagine del sito di ui/shared/minimap.js.
 */

import { TILE } from "./coordinates.js";
import { paintSite } from "../shared/minimap.js";

/** Il colore del riquadro della parte visibile, il verde dell'interfaccia. */
const FRAME_COLOR = "rgb(119, 207, 60)";

/**
 * La forma della minimappa larga `width` pixel per un sito di `size` caselle: l'altezza, la trasformazione che porta
 * l'immagine dall'alto (un punto per casella) nel rombo e la scala e lo scarto dal mondo della mappa isometrica.
 */
export function minimapLayout(size, width)
{
	const side = width / (size.x + size.y);
	const flat = TILE.height / TILE.width;
	const offsetY = side * flat * size.x;
	return {
		width,
		height: side * flat * (size.x + size.y),
		// Il punto (x, y) dell'immagine dall'alto va in (side × (x + y), side × flat × (y − x) + offsetY).
		matrix: [side, -side * flat, side, side * flat, 0, offsetY],
		// Dal mondo (il centro della casella (x, y) sta in tileToWorld) alla minimappa: una scala e uno scarto.
		scale: (2 * side) / TILE.width,
		offset: { x: side, y: offsetY }
	};
}

/** Da un punto del mondo della mappa isometrica alla minimappa. */
export const worldToMinimap = (layout, point) => ({ x: point.x * layout.scale + layout.offset.x, y: point.y * layout.scale + layout.offset.y });

/** Da un punto della minimappa al mondo della mappa isometrica. */
export const minimapToWorld = (layout, point) => ({ x: (point.x - layout.offset.x) / layout.scale, y: (point.y - layout.offset.y) / layout.scale });

/**
 * @param {HTMLElement} element
 * @param {(world: { x: number, y: number }) => void} onCenter un clic: il punto del mondo da mettere al centro
 */
export function mountMinimap(element, onCenter)
{
	const canvas = document.createElement("canvas");
	canvas.className = "game-minimap";
	element.append(canvas);
	const picture = document.createElement("canvas");
	let painted = null;
	let layout = null;

	canvas.addEventListener("click", (event) =>
	{
		if(layout)
		{
			const rect = canvas.getBoundingClientRect();
			onCenter(minimapToWorld(layout, { x: event.clientX - rect.left, y: event.clientY - rect.top }));
		}
	});

	/** L'immagine dall'alto, rifatta solo quando cambiano caselle, caselle rivelate o segnalatori. */
	function paint(minimap)
	{
		const key = [minimap.leveling, minimap.revealed, minimap.markers.length];
		if(painted && painted.every((part, index) => part === key[index]))
		{
			return;
		}
		painted = key;
		picture.width = minimap.size.x;
		picture.height = minimap.size.y;
		const revealed = minimap.revealed && new Set(minimap.revealed);
		paintSite(picture.getContext("2d"), { ...minimap, isShown: (index) => !revealed || revealed.has(index) });
	}

	return {
		/**
		 * Disegna la minimappa della vista e il riquadro della parte visibile.
		 * @param {{ size, leveling, revealed, markers }} minimap
		 * @param {{ x: number, y: number, zoom: number }} camera
		 * @param {{ width: number, height: number }} viewport
		 */
		draw(minimap, camera, viewport)
		{
			paint(minimap);
			const ratio = window.devicePixelRatio || 1;
			layout = minimapLayout(minimap.size, canvas.clientWidth);
			canvas.style.height = `${layout.height}px`;
			canvas.width = Math.round(layout.width * ratio);
			canvas.height = Math.round(layout.height * ratio);
			const ctx = canvas.getContext("2d");
			ctx.imageSmoothingEnabled = false;
			const [a, b, c, d, e, f] = layout.matrix;
			ctx.setTransform(a * ratio, b * ratio, c * ratio, d * ratio, e * ratio, f * ratio);
			ctx.drawImage(picture, 0, 0);
			ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
			const corner = worldToMinimap(layout, camera);
			const far = worldToMinimap(layout, { x: camera.x + viewport.width / camera.zoom, y: camera.y + viewport.height / camera.zoom });
			ctx.strokeStyle = FRAME_COLOR;
			ctx.lineWidth = 1;
			ctx.strokeRect(corner.x, corner.y, far.x - corner.x, far.y - corner.y);
		},
		unmount()
		{
			canvas.remove();
		}
	};
}
