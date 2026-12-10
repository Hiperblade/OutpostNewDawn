/**
 * Le Macerie (GLOSSARY.md, "Macerie"): ciò che resta di un edificio distrutto, una per parte, nell'elenco
 * `state.site.debris` come `{ building, x, y, layer }`. Occupano la casella, non lavorano e non si riparano;
 * le toglie una Ruspa, che lascia il terreno spianato.
 */

import { partsOf } from "./placement.js";

/** Le Macerie nella casella dello strato, o undefined. */
export const debrisAt = (state, tile, layer) => state.site.debris.find((each) => each.x === tile.x && each.y === tile.y && each.layer === layer);

/** Le Macerie di uno strato. */
export const debrisOn = (state, layer) => state.site.debris.filter((each) => each.layer === layer);

/** Se una Ruspa sta già togliendo le Macerie della casella: il motivo `alreadyDemolishing`, altrimenti null. */
export function clearingProblem(state, tile, layer)
{
	const busy = state.robots.some((robot) => robot.x === tile.x && robot.y === tile.y && robot.layer === layer);
	return busy ? { reason: "alreadyDemolishing", data: { x: tile.x, y: tile.y, layer } } : null;
}

/** Un edificio distrutto lascia le Macerie su ogni sua parte. */
export function leaveDebris(state, data, building)
{
	for(const { x, y, layer } of partsOf(data, building.building, building, building.layer))
	{
		state.site.debris.push({ building: building.building, x, y, layer });
	}
}

/** Toglie le Macerie dalle caselle che soddisfano `where(debris)`. */
export function clearDebris(state, where)
{
	state.site.debris = state.site.debris.filter((each) => !where(each));
}
