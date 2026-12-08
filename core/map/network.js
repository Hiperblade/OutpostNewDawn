/**
 * Le reti dei condotti (docs/core/map.md, "Condotti"): chi è collegato a chi e a un Headquarter.
 *
 * Due edifici vicini nello stesso strato sono collegati se le loro porte (`network.ports`) si fronteggiano.
 * Lati: nord = x+1, est = y+1, sud = x−1, ovest = y−1, come in OutpostTLH. I cantieri conducono come gli
 * edifici finiti e un Headquarter lo è anche da cantiere. Il collegamento non si salva: si ricalcola dallo stato.
 */

import { partsOf } from "./placement.js";

const SIDES = [
	{ side: "n", dx: 1, dy: 0, opposite: "s" },
	{ side: "e", dx: 0, dy: 1, opposite: "w" },
	{ side: "s", dx: -1, dy: 0, opposite: "n" },
	{ side: "w", dx: 0, dy: -1, opposite: "e" }
];

const cellKey = (layer, x, y) => `${layer}:${x}:${y}`;

/**
 * Per ogni edificio: se è collegato a un Headquarter e quali lati sono collegati, nell'ordine n, e, s, w.
 * Gli edifici indistruttibili risultano sempre collegati. Gli edifici senza `network` non ci sono.
 * @returns {Record<number, { connected: boolean, sides: string }>}
 */
export function networkOf(state, data)
{
	const members = state.buildings.filter((building) => data.buildings[building.building].network);
	const byCell = new Map();
	for(const building of members)
	{
		for(const part of partsOf(data, building.building, building, building.layer))
		{
			byCell.set(cellKey(part.layer, part.x, part.y), building);
		}
	}

	// Union-find sugli id degli edifici.
	const parent = new Map(members.map((building) => [building.id, building.id]));
	const find = (id) => (parent.get(id) === id ? id : find(parent.get(id)));
	const sides = new Map(members.map((building) => [building.id, new Set()]));
	for(const building of members)
	{
		const ports = data.buildings[building.building].network.ports ?? "";
		for(const part of partsOf(data, building.building, building, building.layer))
		{
			for(const { side, dx, dy, opposite } of SIDES)
			{
				const other = byCell.get(cellKey(part.layer, part.x + dx, part.y + dy));
				if(other && other !== building && ports.includes(side) && (data.buildings[other.building].network.ports ?? "").includes(opposite))
				{
					sides.get(building.id).add(side);
					parent.set(find(building.id), find(other.id));
				}
			}
		}
	}

	const withHeadquarter = new Set(members
		.filter((building) => data.buildings[building.building].network.headquarter)
		.map((building) => find(building.id)));
	return Object.fromEntries(members.map((building) => [building.id, {
		connected: withHeadquarter.has(find(building.id)) || Boolean(data.buildings[building.building].indestructible),
		sides: SIDES.map(({ side }) => side).filter((side) => sides.get(building.id).has(side)).join("")
	}]));
}

