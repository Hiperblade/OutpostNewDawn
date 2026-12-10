/**
 * Il RoboMiner: su un giacimento conosciuto apre subito il cantiere della sua miniera e si consuma. Le miniere
 * (`placement.robot: "miner"`) si piazzano solo così; la miniera deve essere sbloccata da uno studio.
 * Non resta al lavoro, quindi non usa unità di controllo.
 */

import { checkPlacement, OK } from "../map/placement.js";
import { placeItem } from "../map/lifecycle.js";
import { knownResources } from "../map/deposits.js";
import { removeStock } from "../colony/stock.js";

/** La miniera che si apre su quel tipo di giacimento in quello strato, o undefined. */
const mineFor = (data, type, layer) => Object.keys(data.buildings).find((item) =>
{
	const { placement } = data.buildings[item];
	return placement.robot === "miner" && placement.requires === type && placement.layer === layer;
});

/** Il giacimento conosciuto nella casella dello strato, o undefined. */
const depositAt = (state, data, tile, layer) => knownResources(state).find((resource) => resource.layer === layer
	&& resource.x === tile.x && resource.y === tile.y && data.resources[resource.type].category === "deposit");

export function check(state, data, tile, layer)
{
	const deposit = depositAt(state, data, tile, layer);
	if(!deposit)
	{
		return { reason: "noDeposit", data: { x: tile.x, y: tile.y, layer } };
	}
	const mine = mineFor(data, deposit.type, layer);
	if(!mine)
	{
		return { reason: "noMine", data: { resource: deposit.type } };
	}
	const problem = checkPlacement(state, data, mine, tile, layer, { robot: "miner" });
	return problem === OK ? null : problem;
}

export function place(state, data, tile, layer)
{
	const deposit = depositAt(state, data, tile, layer);
	removeStock(state, { miner: 1 });
	placeItem(state, data, mineFor(data, deposit.type, layer), tile, layer);
}

/** Non resta mai al lavoro. */
export const work = () => true;

export const taskOf = () => "mine";
