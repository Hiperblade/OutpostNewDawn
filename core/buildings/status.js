/**
 * Lo stato degli edifici piazzati (docs/core/map.md, "core/buildings"). Per ora cantiere, attivo o scollegato:
 * fermo, a riposo e spento arrivano con lavoro ed energia.
 */

import { networkOf } from "../map/network.js";

/** @returns {"construction" | "active" | "disconnected"} */
export function buildingStatus(state, data, building)
{
	if(networkOf(state, data)[building.id]?.connected === false)
	{
		return "disconnected";
	}
	return building.construction ? "construction" : "active";
}
