/**
 * La misura `happyColonists`: tutti i coloni, se la sussistenza è piena e la felicità arriva a `happiness`;
 * altrimenti 0 (docs/core/population.md, "Coloni contenti").
 */

import { census } from "../../population/census.js";

export const defaults = { params: { happiness: 0.75 }, value: 200 };

export const kinds = { happiness: "share" };

/** Le condizioni dei Coloni contenti, per i requisiti. */
export function conditions(state, { happiness })
{
	const { subsistence, happiness: current } = state.population;
	return [
		{ step: "subsistence", current: subsistence, value: 1, done: subsistence >= 1 },
		{ step: "happiness", current, value: happiness, done: current >= happiness }
	];
}

export function measure(state, { happiness }, data)
{
	const { subsistence, happiness: current } = state.population;
	return subsistence >= 1 && current >= happiness ? census(state, data).colonists : 0;
}
