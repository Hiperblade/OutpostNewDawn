/**
 * La vista della partita (docs/ui/ui.md, "Viste"): i dati pronti da mostrare, ricavati solo
 * da ciò che la Partita fa leggere. Le viste ricevono questo e nient'altro.
 */

import { OK, partsOf, deploymentsOf } from "../../core/map/placement.js";
import { isRobot } from "../../core/robots/robots.js";
import { LAYERS } from "../../core/map/site-generator.js";
import { buildingImage, robotImage, resourceImage } from "../shared/images.js";
import { TOOLS, toolsForLayer } from "../shared/tools.js";
import { stepLayer } from "./keys.js";

/**
 * Le immagini di un edificio, una per parte nello strato `shown`. Un cantiere ha l'immagine del cantiere
 * sulla parte di sopra; un condotto quella dei suoi lati collegati.
 */
function spritesOf(data, item, tile, layer, shown, { underConstruction = false, sides = "" } = {})
{
	const { placement, construction } = data.buildings[item];
	return partsOf(data, item, tile, layer)
		.map((part, index) => ({ part, image: underConstruction && part.top ? construction.image : placement.parts[index].image }))
		.filter(({ part }) => part.layer === shown)
		.map(({ part, image }) => ({ x: part.x, y: part.y, image: buildingImage(image, sides) }));
}

/**
 * Dove porta un clic su un passaggio fra strati (`verticalPassage`) visto nello strato `shown`: dalla parte
 * di sopra si scende, da quella di sotto si sale. Per gli altri edifici niente.
 */
function passageOf(data, building, shown)
{
	if(!data.buildings[building.building].verticalPassage)
	{
		return {};
	}
	return { passage: building.layer === shown ? stepLayer(shown, 1) : building.layer };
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
			...spritesOf(data, item, tile, layer, layer),
			...deploymentsOf(data, item, tile).flatMap((deployment) => spritesOf(data, deployment.building, deployment.tile, layer, layer))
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

/**
 * Che cosa si sta piazzando: prima dell'atterraggio il Modulo, poi lo strumento scelto, se lavora nello strato
 * che si guarda. Il Modulo si piazza nel suo strato: l'anteprima si vede solo lì.
 */
function placementOf(game, data, { hover, tool, lineStart }, layer)
{
	const landing = game.getLandingItem();
	const item = TOOLS[tool]?.items[layer];
	const placement = landing ? { ...landing, mode: "single" } : item && { item, layer, mode: TOOLS[tool].mode };
	if(!placement || placement.layer !== layer)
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
 * @param {{ layer?: string, hover?: object, tool?: string, lineStart?: object }} [pointer] lo strato che si guarda
 *   (la superficie se manca), la casella sotto il puntatore, lo strumento scelto (una chiave di TOOLS) e,
 *   mentre si traccia una linea, la casella dove è cominciata
 */
export function buildGameView(game, data, pointer = {})
{
	const state = game.getState();
	const layer = pointer.layer ?? LAYERS[0];
	const planet = data.planets.planets.find((candidate) => candidate.id === state.site.planet);
	const network = game.getNetwork();
	const landed = !game.getLandingItem();
	const enabledTools = landed ? toolsForLayer(layer) : [];
	return {
		turn: state.turn,
		map: {
			terrain: planet.type,
			layer,
			size: state.site.size,
			cells: state.site.layers[layer],
			// Gli indici delle caselle rivelate; null in superficie, dove lo sono tutte.
			revealed: layer === LAYERS[0] ? null : state.site.revealed[layer]
		},
		// In superficie, finché non c'è la minimappa, i giacimenti rilevati; sotto, le risorse delle caselle rivelate.
		resources: (layer === LAYERS[0] ? game.getDetectedResources() : game.getRevealedResources())
			.filter((resource) => resource.layer === layer && data.resources[resource.type].image)
			.map((resource) => ({ x: resource.x, y: resource.y, image: resourceImage(data.resources[resource.type].image) })),
		buildings: state.buildings.flatMap((building) =>
		{
			const underConstruction = Boolean(building.construction);
			const link = network[building.id];
			return spritesOf(data, building.building, building, building.layer, layer, { underConstruction, sides: link?.sides })
				.map((sprite) => ({
					id: building.id,
					...sprite,
					site: underConstruction,
					disconnected: link ? !link.connected : false,
					...passageOf(data, building, layer)
				}));
		}),
		robots: state.robots
			.filter((robot) => robot.layer === layer)
			.map((robot) => ({ x: robot.x, y: robot.y, image: robotImage(robot.type) })),
		tool: enabledTools.includes(pointer.tool) ? pointer.tool : null,
		enabledTools,
		placement: placementOf(game, data, pointer, layer),
		// Prima dell'atterraggio la mappa mostra dove conviene atterrare.
		landingZones: landed ? [] : game.getLandingZones().map((zone) => ({ ...zone, radius: data.rules.landingZones.radius }))
	};
}
