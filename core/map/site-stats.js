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

	const resources = {};
	site.resources.forEach((resource) => resources[resource.type] = (resources[resource.type] ?? 0) + 1);

	return { seed: site.seed, terrain, resources, playable: checkPlayable(site, playableSite) };
}
