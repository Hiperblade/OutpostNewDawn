/**
 * La griglia del sito vista dall'alto, uno strato alla volta: morfologia, risorse dello strato
 * e zona d'atterraggio. La usano lo strumento dei siti e la scheda Mappa dell'editor delle missioni.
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
			canvas.width = site.size.x * cellSize;
			canvas.height = site.size.y * cellSize;
			const draw = canvas.getContext("2d");
			const cells = site.layers[layer];
			for(let y = 0; y < site.size.y; y++)
			{
				for(let x = 0; x < site.size.x; x++)
				{
					draw.fillStyle = COLORS[cells[x + y * site.size.x]];
					draw.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
				}
			}
			// Ogni risorsa occupa la sua casella; un alone tenue intorno la rende visibile anche a caselle piccole.
			for(const resource of site.resources.filter((item) => item.layer === layer))
			{
				draw.fillStyle = view.resources[resource.type].color;
				draw.globalAlpha = 0.35;
				draw.fillRect((resource.x - 1) * cellSize, (resource.y - 1) * cellSize, cellSize * 3, cellSize * 3);
				draw.globalAlpha = 1;
				draw.fillRect(resource.x * cellSize, resource.y * cellSize, cellSize, cellSize);
			}
			// La zona d'atterraggio, esatta, con un contorno largo una casella tutto intorno.
			if(site.landing && layer === "surface")
			{
				draw.strokeStyle = "#ff3030";
				draw.lineWidth = cellSize;
				draw.strokeRect((site.landing.x - 0.5) * cellSize, (site.landing.y - 0.5) * cellSize,
					(view.landingArea + 1) * cellSize, (view.landingArea + 1) * cellSize);
			}
		},

		unmount()
		{
			canvas.remove();
		}
	};
}
