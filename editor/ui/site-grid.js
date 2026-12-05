/**
 * La griglia del sito vista dall'alto, uno strato alla volta: morfologia, risorse dello strato
 * e zona d'atterraggio. La usano lo strumento dei siti e la scheda Mappa dell'editor delle missioni.
 *
 * Il sito si mostra sdraiato, come la minimappa del gioco (docs/ui/ui.md): la y corre in orizzontale
 * e la x cresce verso l'alto, così un sito 150×300 appare largo 300 e alto 150.
 */

import { LEVELING } from "../../core/map/site-generator.js";

const COLORS = {
	[LEVELING.levelled]: "#e8dcb8",
	[LEVELING.clear]: "#cbb98a",
	[LEVELING.rough]: "#9f8a5a",
	[LEVELING.impervious]: "#6b5636",
	[LEVELING.inaccessible]: "#2b2118"
};

/**
 * Dove va sullo schermo la casella (x, y) del sito: colonna e riga, contate in caselle.
 * @param {number} x
 * @param {number} y
 * @param {{ x: number, y: number }} size
 * @returns {{ column: number, row: number }}
 */
export function toScreen(x, y, size)
{
	return { column: y, row: size.x - 1 - x };
}

/**
 * @param {HTMLElement} element dove mettere la griglia
 * @param {{ cellSize?: number }} [context]
 */
export function mount(element, context = {})
{
	const cellSize = context.cellSize ?? 3;
	const canvas = document.createElement("canvas");
	canvas.className = "site-grid";
	element.append(canvas);

	return {
		/**
		 * @param {{ site: object, layer: string, resources: object, landingArea: number }} view
		 *   il sito generato, lo strato da mostrare, data.resources e il lato della zona d'atterraggio
		 */
		update(view)
		{
			const { site, layer } = view;
			canvas.width = site.size.y * cellSize;
			canvas.height = site.size.x * cellSize;
			const draw = canvas.getContext("2d");
			/** Riempie un quadrato di `side` caselle che ha l'angolo (x, y) più vicino all'origine del sito. */
			const fillCells = (x, y, side) =>
			{
				const corner = toScreen(x + side - 1, y, site.size);
				draw.fillRect(corner.column * cellSize, corner.row * cellSize, side * cellSize, side * cellSize);
			};

			const cells = site.layers[layer];
			for(let y = 0; y < site.size.y; y++)
			{
				for(let x = 0; x < site.size.x; x++)
				{
					draw.fillStyle = COLORS[cells[x + y * site.size.x]];
					fillCells(x, y, 1);
				}
			}
			// Ogni risorsa occupa la sua casella; un alone tenue intorno la rende visibile anche a caselle piccole.
			for(const resource of site.resources.filter((item) => item.layer === layer))
			{
				draw.fillStyle = view.resources[resource.type].color;
				draw.globalAlpha = 0.35;
				fillCells(resource.x - 1, resource.y - 1, 3);
				draw.globalAlpha = 1;
				fillCells(resource.x, resource.y, 1);
			}
			// La zona d'atterraggio, esatta, con un contorno largo una casella tutto intorno.
			if(site.landing && layer === "surface")
			{
				const side = view.landingArea;
				const corner = toScreen(site.landing.x + side - 1, site.landing.y, site.size);
				draw.strokeStyle = "#ff3030";
				draw.lineWidth = cellSize;
				draw.strokeRect((corner.column - 0.5) * cellSize, (corner.row - 0.5) * cellSize,
					(side + 1) * cellSize, (side + 1) * cellSize);
			}
		},

		unmount()
		{
			canvas.remove();
		}
	};
}
