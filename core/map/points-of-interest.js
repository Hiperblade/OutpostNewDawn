/**
 * I punti di interesse (GLOSSARY.md): risorse di superficie visibili fin dall'inizio, che si esplorano col Robot
 * Esploratore. Quelli della missione hanno nome, testo e contenuto propri (core/mission/mission-map.js); senza
 * contenuto vale quello del tipo di pianeta (`pointOfInterestContent` in planets.json). Lo stato ricorda quali sono
 * esplorati, in `state.site.explored`, come indici delle caselle.
 */

import { tileIndex } from "./tiles.js";
import { completeStudy } from "../research/research.js";

/** Il punto di interesse nella casella di superficie, o undefined. */
export const pointOfInterestAt = (state, tile) => state.site.resources.find((resource) => resource.type === "pointOfInterest"
	&& resource.x === tile.x && resource.y === tile.y);

/** Se il punto di interesse della casella è esplorato. */
export const isExplored = (state, tile) => state.site.explored.includes(tileIndex(state.site.size, tile.x, tile.y));

/** I punti di interesse del sito, ciascuno con `explored`. */
export const pointsOfInterest = (state) => state.site.resources.filter((resource) => resource.type === "pointOfInterest")
	.map((resource) => ({ ...resource, explored: isExplored(state, resource) }));

/** Il contenuto del punto di interesse della casella: il suo o quello del tipo di pianeta. { materials, studies } */
function contentOf(state, data, tile)
{
	const planet = data.planets.planets.find((each) => each.id === state.site.planet);
	const content = pointOfInterestAt(state, tile)?.content ?? data.planets.planetTypes[planet.type].pointOfInterestContent;
	return { materials: { ...content?.materials }, studies: [...(content?.studies ?? [])] };
}

/**
 * Segna esplorato il punto di interesse della casella; gli studi del contenuto diventano completati.
 * @returns {{ name?: string, text?: string, materials: Record<string, number>, studies: string[] }} il nome e il
 *   testo del punto, se li ha, e il contenuto: i materiali vanno consegnati
 */
export function explore(state, data, tile)
{
	state.site.explored.push(tileIndex(state.site.size, tile.x, tile.y));
	const { name, text } = pointOfInterestAt(state, tile);
	const content = contentOf(state, data, tile);
	content.studies.forEach((study) => completeStudy(state, study));
	return { ...(name ? { name } : {}), ...(text ? { text } : {}), ...content };
}
