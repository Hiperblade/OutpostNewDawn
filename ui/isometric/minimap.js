/**
 * La minimappa della partita (docs/ui/ui.md, "Minimappa"), come in OutpostTLH: il sito dall'alto con la sua foto, i
 * segnalatori delle risorse dello strato e gli edifici (ui/shared/site-map.js); sulla mappa orbitale il pianeta con i
 * posti e gli oggetti. Il contorno verde è la parte che la mappa isometrica mostra; un clic porta la vista lì.
 */

import { worldToTile } from "./coordinates.js";
import { siteMapLayout, tileToSiteMap, siteMapToTile, drawSiteMap } from "../shared/site-map.js";
import { INTERFACE_GREEN } from "../shared/icons.js";

/**
 * Il contorno della parte visibile sulla minimappa: i quattro angoli della finestra, in caselle frazionarie. La
 * finestra isometrica, vista dall'alto, è un rombo.
 */
export function viewportOutline(layout, camera, viewport)
{
	const { x, y, zoom } = camera;
	const corners = [[0, 0], [viewport.width, 0], [viewport.width, viewport.height], [0, viewport.height]];
	return corners.map(([dx, dy]) => tileToSiteMap(layout, worldToTile({ x: x + dx / zoom, y: y + dy / zoom })));
}

/**
 * @param {HTMLElement} element
 * @param {{ images: Map<string, CanvasImageSource> }} context le immagini caricate
 * @param {(tile: { x: number, y: number }) => void} onCenter un clic: la casella da mettere al centro
 */
export function mountMinimap(element, { images }, onCenter)
{
	const canvas = document.createElement("canvas");
	canvas.className = "game-minimap";
	element.append(canvas);
	let layout = null;

	canvas.addEventListener("click", (event) =>
	{
		if(layout)
		{
			const rect = canvas.getBoundingClientRect();
			onCenter(siteMapToTile(layout, { x: event.clientX - rect.left, y: event.clientY - rect.top }));
		}
	});

	return {
		/**
		 * Disegna la minimappa della vista e il contorno della parte visibile.
		 * @param {{ size, background: string | null, planet, markers, buildings }} minimap le immagini come indirizzi
		 */
		draw(minimap, camera, viewport)
		{
			const ratio = window.devicePixelRatio || 1;
			layout = siteMapLayout(minimap.size, canvas.clientWidth, canvas.clientHeight);
			canvas.width = Math.round(layout.width * ratio);
			canvas.height = Math.round(layout.height * ratio);
			const ctx = canvas.getContext("2d");
			ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
			const image = (path) => (path && images.get(path)) || null;
			const planet = minimap.planet && image(minimap.planet.image) ? { ...minimap.planet, image: image(minimap.planet.image) } : null;
			drawSiteMap(ctx, layout, { ...minimap, background: image(minimap.background), planet });
			ctx.beginPath();
			viewportOutline(layout, camera, viewport).forEach(({ x, y }, index) => ctx[index === 0 ? "moveTo" : "lineTo"](x, y));
			ctx.closePath();
			ctx.strokeStyle = INTERFACE_GREEN;
			ctx.lineWidth = 1;
			ctx.stroke();
		},
		unmount()
		{
			canvas.remove();
		}
	};
}
