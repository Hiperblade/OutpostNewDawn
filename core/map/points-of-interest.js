/**
 * I punti di interesse (GLOSSARY.md): risorse di superficie visibili fin dall'inizio, che si esplorano col Robot
 * Esploratore. Per ora il contenuto è quello del tipo di pianeta (`pointOfInterestContent` in planets.json);
 * quello proprio della missione arriva con la missione. Lo stato ricorda solo quali sono esplorati, in
 * `state.site.explored`, come indici delle caselle.
 */

import { tileIndex } from "./tiles.js";

/** Il punto di interesse nella casella di superficie, o undefined. */
export const pointOfInterestAt = (state, tile) => state.site.resources.find((resource) => resource.type === "pointOfInterest"
	&& resource.x === tile.x && resource.y === tile.y);

/** Se il punto di interesse della casella è esplorato. */
export const isExplored = (state, tile) => state.site.explored.includes(tileIndex(state.site.size, tile.x, tile.y));

/** I punti di interesse del sito, ciascuno con `explored`. */
export const pointsOfInterest = (state) => state.site.resources.filter((resource) => resource.type === "pointOfInterest")
	.map((resource) => ({ ...resource, explored: isExplored(state, resource) }));

/** Il contenuto di un punto di interesse: { materials }. */
export function contentOf(state, data)
{
	const planet = data.planets.planets.find((each) => each.id === state.site.planet);
	return { materials: { ...data.planets.planetTypes[planet.type].pointOfInterestContent?.materials } };
}

/** Segna esplorato il punto di interesse della casella; @returns il suo contenuto */
export function explore(state, data, tile)
{
	state.site.explored.push(tileIndex(state.site.size, tile.x, tile.y));
	return contentOf(state, data);
}
