/**
 * La vista della partita (docs/ui/ui.md, "Viste"): i dati pronti da mostrare, ricavati solo
 * da ciò che la Partita fa leggere. Le viste ricevono questo e nient'altro.
 */

import { OK, partsOf, deploymentsOf } from "../../core/map/placement.js";
import { buildingImage } from "../shared/images.js";

const SHOWN_LAYER = "surface";

/** Le immagini di un edificio, una per parte visibile nello strato mostrato; un cantiere ha l'immagine del cantiere. */
function spritesOf(data, item, tile, layer, underConstruction)
{
	const { placement, construction } = data.buildings[item];
	return partsOf(data, item, tile, layer)
		.map((part, index) => ({ part, image: underConstruction ? construction.image : placement.parts[index].image }))
		.filter(({ part }) => part.top && part.layer === SHOWN_LAYER)
		.map(({ part, image }) => ({ x: part.x, y: part.y, image: buildingImage(image) }));
}

/** L'anteprima del piazzamento sotto il puntatore: caselle verdi o rosse, immagini e il primo motivo. */
function previewOf(game, data, { item, layer }, tile)
{
	const result = game.canPlace(item, tile, layer);
	return {
		tiles: game.previewPlacement(item, tile, layer).map((part) => ({ x: part.x, y: part.y, ok: !part.problem })),
		problem: result === OK ? null : result,
		sprites: [
			...spritesOf(data, item, tile, layer, false),
			...deploymentsOf(data, item, tile).flatMap((deployment) => spritesOf(data, deployment.building, deployment.tile, layer, false))
		]
	};
}

/**
 * @param {object} game la Partita
 * @param {object} data i dati caricati
 * @param {{ hover?: { x: number, y: number } }} [pointer] la casella sotto il puntatore, se c'è
 */
export function buildGameView(game, data, { hover } = {})
{
	const state = game.getState();
	const planet = data.planets.planets.find((candidate) => candidate.id === state.site.planet);
	const landing = game.getLandingItem();
	return {
		turn: state.turn,
		map: {
			terrain: planet.type,
			layer: SHOWN_LAYER,
			size: state.site.size,
			cells: state.site.layers[SHOWN_LAYER]
		},
		buildings: state.buildings.flatMap((building) =>
			spritesOf(data, building.building, building, building.layer, Boolean(building.construction))
				.map((sprite) => ({ id: building.id, ...sprite, site: Boolean(building.construction) }))
		),
		// Prima dell'atterraggio la mappa piazza il Modulo d'Atterraggio e mostra dove conviene.
		placement: landing ? { ...landing, preview: hover ? previewOf(game, data, landing, hover) : null } : null,
		landingZones: landing ? game.getLandingZones().map((zone) => ({ ...zone, radius: data.rules.landingZones.radius })) : []
	};
}
