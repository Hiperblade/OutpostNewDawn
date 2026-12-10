/**
 * La minimappa di un sito vista dall'alto, una casella per punto, più scura quanto più è difficile da spianare, con i
 * segnalatori nel loro colore: nella partita libera e nell'editor (`minimap`), e come immagine di partenza della
 * minimappa della partita (`paintSite`, ui/isometric/minimap.js).
 */

import { LEVELING } from "../../core/game/game.js";

/** La luminosità di ogni spianatura, da sgombra a inaccessibile. */
const SHADES = { [LEVELING.levelled]: 200, [LEVELING.clear]: 170, [LEVELING.rough]: 125, [LEVELING.impervious]: 80, [LEVELING.inaccessible]: 35 };

/**
 * Dipinge il sito su un contesto grande quanto il sito: le caselle nascoste (`isShown` falso) o senza spianatura
 * (null) restano nere.
 * @param {CanvasRenderingContext2D} context
 * @param {{ size: { x: number, y: number }, leveling: number[], markers: { x: number, y: number, color: string }[],
 *   isShown?: (index: number) => boolean }} site
 */
export function paintSite(context, { size, leveling, markers, isShown = () => true })
{
	const image = context.createImageData(size.x, size.y);
	leveling.forEach((value, index) =>
	{
		const shade = isShown(index) ? SHADES[value] ?? 0 : 0;
		image.data.set([shade, Math.round(shade * 0.85), Math.round(shade * 0.6), 255], index * 4);
	});
	context.putImageData(image, 0, 0);
	for(const { x, y, color } of markers)
	{
		context.fillStyle = color;
		context.fillRect(x - 1, y - 1, 3, 3);
	}
}

/**
 * La minimappa della partita libera e dell'editor.
 * @param {{ size: { x: number, y: number }, leveling: number[], resources: { type: string, x: number, y: number }[] }} preview sitePreview
 * @param {object} data i dati, per i colori delle risorse
 * @returns {HTMLCanvasElement}
 */
export function minimap({ size, leveling, resources }, data)
{
	const canvas = document.createElement("canvas");
	canvas.className = "minimap";
	canvas.width = size.x;
	canvas.height = size.y;
	const markers = resources.map(({ type, x, y }) => ({ x, y, color: data.resources[type].color }));
	paintSite(canvas.getContext("2d"), { size, leveling, markers });
	return canvas;
}
