/**
 * La vista della partita (docs/ui/ui.md, "Viste"): i dati pronti da mostrare, ricavati solo
 * da ciò che la Partita fa leggere. Le viste ricevono questo e nient'altro.
 */

import { OK, partsOf, deploymentsOf } from "../../core/map/placement.js";
import { isRobot } from "../../core/robots/robots.js";
import { buildingImage, robotImage } from "../shared/images.js";
import { TOOLS } from "../shared/tools.js";

const SHOWN_LAYER = "surface";

/**
 * Le immagini di un edificio, una per parte visibile nello strato mostrato.
 * Un cantiere ha l'immagine del cantiere; un condotto quella dei suoi lati collegati.
 */
function spritesOf(data, item, tile, layer, { underConstruction = false, sides = "" } = {})
{
	const { placement, construction } = data.buildings[item];
	return partsOf(data, item, tile, layer)
		.map((part, index) => ({ part, image: underConstruction ? construction.image : placement.parts[index].image }))
		.filter(({ part }) => part.top && part.layer === SHOWN_LAYER)
		.map(({ part, image }) => ({ x: part.x, y: part.y, image: buildingImage(image, sides) }));
}

/** Le caselle da `from` a `to` lungo l'asse dove il trascinamento è più lungo. */
function lineTiles(from, to)
{
	const horizontal = Math.abs(to.x - from.x) >= Math.abs(to.y - from.y);
	const length = horizontal ? to.x - from.x : to.y - from.y;
	const step = Math.sign(length);
	return Array.from({ length: Math.abs(length) + 1 }, (_, i) =>
		(horizontal ? { x: from.x + i * step, y: from.y } : { x: from.x, y: from.y + i * step }));
}

/** L'anteprima di un piazzamento in una casella: caselle verdi o rosse, immagini e il motivo. */
function previewAt(game, data, { item, layer }, tile)
{
	const result = game.canPlace(item, tile, layer);
	const tiles = game.previewPlacement(item, tile, layer).map((part) => ({ x: part.x, y: part.y, ok: !part.problem }));
	if(isRobot(data, item))
	{
		return { tiles, problem: result === OK ? null : result, sprites: [{ ...tile, image: robotImage(item) }] };
	}
	return {
		tiles,
		problem: result === OK ? null : result,
		sprites: [
			...spritesOf(data, item, tile, layer),
			...deploymentsOf(data, item, tile).flatMap((deployment) => spritesOf(data, deployment.building, deployment.tile, layer))
		]
	};
}

/** L'anteprima di una linea di condotti: una casella per elemento, il primo motivo. */
function previewLine(game, data, placement, from, to)
{
	const previews = lineTiles(from, to).map((tile) => previewAt(game, data, placement, tile));
	return {
		tiles: previews.flatMap((preview) => preview.tiles),
		problem: previews.find((preview) => preview.problem)?.problem ?? null,
		sprites: previews.flatMap((preview) => preview.sprites)
	};
}

/** Che cosa si sta piazzando: prima dell'atterraggio il Modulo, poi lo strumento scelto, se c'è. */
function placementOf(game, data, { hover, tool, lineStart })
{
	const landing = game.getLandingItem();
	const chosen = TOOLS[tool];
	const placement = landing ? { ...landing, mode: "single" } : chosen && { item: chosen.item, layer: chosen.layer, mode: chosen.mode };
	if(!placement)
	{
		return null;
	}
	let preview = null;
	if(placement.mode === "line" && lineStart && hover)
	{
		preview = previewLine(game, data, placement, lineStart, hover);
	}
	else if(hover)
	{
		preview = previewAt(game, data, placement, hover);
	}
	return { ...placement, preview };
}

/**
 * @param {object} game la Partita
 * @param {object} data i dati caricati
 * @param {{ hover?: object, tool?: string, lineStart?: object }} [pointer] la casella sotto il puntatore,
 *   lo strumento scelto (una chiave di TOOLS) e, mentre si traccia una linea, la casella dove è cominciata
 */
export function buildGameView(game, data, pointer = {})
{
	const state = game.getState();
	const planet = data.planets.planets.find((candidate) => candidate.id === state.site.planet);
	const network = game.getNetwork();
	const landed = !game.getLandingItem();
	return {
		turn: state.turn,
		map: {
			terrain: planet.type,
			layer: SHOWN_LAYER,
			size: state.site.size,
			cells: state.site.layers[SHOWN_LAYER]
		},
		buildings: state.buildings.flatMap((building) =>
		{
			const underConstruction = Boolean(building.construction);
			const link = network[building.id];
			return spritesOf(data, building.building, building, building.layer, { underConstruction, sides: link?.sides })
				.map((sprite) => ({ id: building.id, ...sprite, site: underConstruction, disconnected: link ? !link.connected : false }));
		}),
		robots: state.robots
			.filter((robot) => robot.layer === SHOWN_LAYER)
			.map((robot) => ({ x: robot.x, y: robot.y, image: robotImage(robot.type) })),
		tool: landed ? pointer.tool ?? null : null,
		toolsEnabled: landed,
		placement: placementOf(game, data, pointer),
		// Prima dell'atterraggio la mappa mostra dove conviene atterrare.
		landingZones: landed ? [] : game.getLandingZones().map((zone) => ({ ...zone, radius: data.rules.landingZones.radius }))
	};
}
