/**
 * I giacimenti conosciuti e ciò che la mappa mostra (GLOSSARY.md, "Giacimento conosciuto", "Giacimento rilevato",
 * "Punto di interesse"): in superficie si conoscono i giacimenti vicini agli edifici, sotto quelli rivelati.
 */

import { LAYERS } from "./site-generator.js";
import { tileIndex } from "./tiles.js";
import { detectedResources, revealedResources, discoverResources } from "./reveal.js";
import { pointsOfInterest } from "./points-of-interest.js";

/**
 * I giacimenti conosciuti (GLOSSARY.md): in superficie quelli che la colonia ha avuto vicino (`state.site.known`),
 * sotto quelli sulle caselle rivelate.
 * @returns {{ type: string, layer: string, x: number, y: number }[]}
 */
export function knownResources(state)
{
	const { size, known } = state.site;
	return [
		...state.site.resources.filter((resource) => resource.layer === LAYERS[0] && known.includes(tileIndex(size, resource.x, resource.y))),
		...revealedResources(state)
	];
}

/**
 * I giacimenti di superficie entro `rules.knownDepositDistance` caselle da un edificio o un cantiere diventano
 * conosciuti, e restano tali; ogni tipo mai visto è una scoperta. Si chiama alla chiusura del turno.
 * @param {(fact: object) => void} addFact
 */
export function learnSurfaceDeposits(state, data, addFact)
{
	const { size, known } = state.site;
	const near = (resource) => state.buildings.some((building) =>
		Math.max(Math.abs(building.x - resource.x), Math.abs(building.y - resource.y)) <= data.rules.knownDepositDistance);
	const tiles = state.site.resources
		.filter((resource) => resource.layer === LAYERS[0] && data.resources[resource.type].category === "deposit")
		.filter((resource) => !known.includes(tileIndex(size, resource.x, resource.y)) && near(resource));
	tiles.forEach((resource) => known.push(tileIndex(size, resource.x, resource.y)));
	discoverResources(state, data, tiles, LAYERS[0], addFact);
}

/**
 * Le risorse che la mappa dello strato mostra: in superficie i giacimenti rilevati dai satelliti e quelli conosciuti,
 * una volta sola per casella, e i punti di interesse con l'aspetto del tipo di pianeta (`aspect`) ed `explored`;
 * sotto i giacimenti conosciuti.
 * @returns {{ type: string, layer: string, x: number, y: number, aspect?: string, explored?: boolean }[]}
 */
export function mapResources(state, data, layer)
{
	const known = knownResources(state).filter((resource) => resource.layer === layer);
	if(layer !== LAYERS[0])
	{
		return known;
	}
	const deposits = [...detectedResources(state, data).filter((resource) => resource.layer === layer), ...known]
		.filter((resource, index, all) => all.findIndex((each) => each.x === resource.x && each.y === resource.y) === index);
	const planet = data.planets.planets.find((each) => each.id === state.site.planet);
	const aspect = data.planets.planetTypes[planet.type].pointOfInterestAspect;
	return [...deposits, ...pointsOfInterest(state).map((point) => ({ ...point, aspect }))];
}
