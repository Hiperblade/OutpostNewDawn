/**
 * Le statistiche di un sito (docs/editor/editor.md, docs/ui/ui.md "Partita libera"): terreno per tipo in ogni strato,
 * risorse per tipo e regole dei siti giocabili rispettate. Le regole sono quelle del core.
 */

import { LEVELING, checkPlayable } from "./site-generator.js";

const MORPHOLOGIES = ["clear", "rough", "impervious", "inaccessible"];

/**
 * @param {object} site il risultato di generateSite
 * @param {{ landingArea: number, metalWithin: number, resourceBorder: number }} playableSite rules.playableSite
 */
export function siteStats(site, playableSite)
{
	const terrain = {};
	for(const [layer, cells] of Object.entries(site.layers))
	{
		terrain[layer] = Object.fromEntries(MORPHOLOGIES.map((name) =>
			[name, cells.filter((cell) => cell === LEVELING[name]).length]));
	}

	return { seed: site.seed, terrain, resources: countByType(site.resources), playable: checkPlayable(site, playableSite) };
}

/** Quante risorse ci sono per tipo. */
function countByType(resources)
{
	const counts = {};
	resources.forEach(({ type }) => counts[type] = (counts[type] ?? 0) + 1);
	return counts;
}

/**
 * L'anteprima di un sito generato, per la minimappa della partita libera: la superficie (`layer`) con le quote per
 * casella, le risorse visibili e i conteggi del terreno e delle risorse.
 */
export function surfacePreview(site, layer)
{
	const resources = site.resources.filter((resource) => resource.layer === layer).map(({ type, x, y }) => ({ type, x, y }));
	const cells = site.layers[layer];
	return {
		size: site.size,
		leveling: Array.from(cells),
		resources,
		terrain: Object.fromEntries(MORPHOLOGIES.map((name) => [name, cells.filter((cell) => cell === LEVELING[name]).length])),
		resourceCounts: countByType(resources)
	};
}
