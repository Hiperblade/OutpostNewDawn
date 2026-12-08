/**
 * Le caselle rivelate (GLOSSARY.md, "Casella rivelata"): la superficie lo è tutta, sottosuolo e profondità
 * a poco a poco. Rivelare mostra ciò che il generatore aveva già deciso e registra le scoperte.
 */

import { addDiscovery } from "../research/research.js";
import { LAYERS } from "./site-generator.js";
import { tileIndex } from "./tiles.js";

/** Se la casella è rivelata: la superficie sempre, sottosuolo e profondità solo le caselle elencate. */
export function isRevealed(state, x, y, layer)
{
	return layer === LAYERS[0] || state.site.revealed[layer].includes(tileIndex(state.site.size, x, y));
}

/**
 * I giacimenti rilevati (GLOSSARY.md): quelli dei tipi che i satelliti in orbita rilevano, in tutti gli strati.
 * @returns {{ type: string, layer: string, x: number, y: number }[]}
 */
export function detectedResources(state, data)
{
	const detected = new Set(state.orbit.satellites.flatMap((satellite) => data.buildings[satellite.building]?.operation?.detects ?? []));
	return state.site.resources.filter((resource) => detected.has(resource.type));
}

/**
 * Le risorse sulle caselle rivelate del sottosuolo e della profondità: lì sono giacimenti conosciuti.
 * Quelli di superficie, vicini agli edifici, arrivano con il ticket delle miniere.
 * @returns {{ type: string, layer: string, x: number, y: number }[]}
 */
export function revealedResources(state)
{
	return state.site.resources.filter((resource) => resource.layer !== LAYERS[0] && isRevealed(state, resource.x, resource.y, resource.layer));
}

/**
 * Rivela il quadrato di raggio `radius` intorno a `center` nello strato `layer`, dentro il sito.
 * @returns {{ x: number, y: number }[]} le caselle rivelate ora, non quelle che lo erano già
 */
export function revealTiles(state, center, radius, layer)
{
	const { size, revealed } = state.site;
	const tiles = [];
	for(let y = Math.max(0, center.y - radius); y <= Math.min(size.y - 1, center.y + radius); y++)
	{
		for(let x = Math.max(0, center.x - radius); x <= Math.min(size.x - 1, center.x + radius); x++)
		{
			const index = tileIndex(size, x, y);
			if(!revealed[layer].includes(index))
			{
				revealed[layer].push(index);
				tiles.push({ x, y });
			}
		}
	}
	return tiles;
}

/**
 * Le risorse sulle caselle appena rivelate: ogni tipo mai visto diventa una scoperta (`discovery` della risorsa).
 * @param {(fact: object) => void} addFact
 */
export function discoverResources(state, data, tiles, layer, addFact)
{
	const shown = new Set(tiles.map((tile) => `${tile.x}:${tile.y}`));
	for(const resource of state.site.resources.filter((r) => r.layer === layer && shown.has(`${r.x}:${r.y}`)))
	{
		const id = data.resources[resource.type].discovery;
		if(id && addDiscovery(state, id))
		{
			addFact({ type: "discovery", id });
		}
	}
}
