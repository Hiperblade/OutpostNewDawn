/**
 * La minimappa di un sito per la partita libera (docs/ui/ui.md, "Partita libera"): la superficie vista dall'alto, una
 * casella per punto, più scura quanto più è difficile da spianare, con le risorse di superficie nel loro colore.
 */

import { LEVELING } from "../../core/game/game.js";

/** La luminosità di ogni spianatura, da sgombra a inaccessibile. */
const SHADES = { [LEVELING.levelled]: 200, [LEVELING.clear]: 170, [LEVELING.rough]: 125, [LEVELING.impervious]: 80, [LEVELING.inaccessible]: 35 };

/**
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
	const context = canvas.getContext("2d");
	const image = context.createImageData(size.x, size.y);
	leveling.forEach((value, index) =>
	{
		const shade = SHADES[value] ?? 0;
		image.data.set([shade, Math.round(shade * 0.85), Math.round(shade * 0.6), 255], index * 4);
	});
	context.putImageData(image, 0, 0);
	for(const { type, x, y } of resources)
	{
		context.fillStyle = data.resources[type].color;
		context.fillRect(x - 1, y - 1, 3, 3);
	}
	return canvas;
}
