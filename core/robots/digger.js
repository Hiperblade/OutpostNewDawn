/**
 * La Scavatrice: nel sottosuolo e in profondità, su una casella rivelata e libera con almeno una vicina nascosta.
 * A ogni turno rivela la prima delle 8 vicine ancora nascoste, in ordine fisso (N, NE, E, SE, S, SO, O, NO), e ne
 * scopre le risorse; torna libera quando non ne restano.
 */

import { freeTileProblem, occupiedTiles } from "../map/placement.js";
import { LAYERS } from "../map/site-generator.js";
import { isRevealed, revealTiles, discoverResources } from "../map/reveal.js";

/** Le vicine, in ordine: N, NE, E, SE, S, SO, O, NO; i lati come in docs/core/map.md (nord x+1, est y+1). */
export const NEIGHBORS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

/** Le vicine ancora nascoste della casella, dentro il sito, in ordine. */
function hiddenNeighbors(state, { x, y }, layer)
{
	const { size } = state.site;
	return NEIGHBORS.map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
		.filter((tile) => tile.x >= 0 && tile.y >= 0 && tile.x < size.x && tile.y < size.y && !isRevealed(state, tile.x, tile.y, layer));
}

export function check(state, data, tile, layer)
{
	const where = { x: tile.x, y: tile.y, layer };
	if(layer === LAYERS[0])
	{
		return { reason: "wrongLayer", data: { item: "digger", layer: LAYERS[1] } };
	}
	const problem = freeTileProblem(state, occupiedTiles(state, data), where);
	if(problem)
	{
		return problem;
	}
	return hiddenNeighbors(state, tile, layer).length === 0 ? { reason: "nothingToReveal", data: where } : null;
}

export function place(state, data, tile, layer)
{
	state.robots.push({ type: "digger", x: tile.x, y: tile.y, layer });
}

export const taskOf = () => "reveal";

/** @returns se ha finito */
export function work(state, data, robot, { addFact })
{
	const [next] = hiddenNeighbors(state, robot, robot.layer);
	if(next)
	{
		const tiles = revealTiles(state, next, 0, robot.layer);
		addFact({ type: "tilesRevealed", layer: robot.layer, tiles });
		discoverResources(state, data, tiles, robot.layer, addFact);
	}
	return hiddenNeighbors(state, robot, robot.layer).length === 0;
}
