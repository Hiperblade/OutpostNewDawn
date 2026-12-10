/**
 * Le code della colonia (docs/core/production.md, "Code di produzione e di ricerca"): la coda di ricerca e la lista
 * di produzione. Qui ciò che è uguale per tutte e due, il riordino e il pagamento dei punti; ogni coda possiede il resto.
 */

import { OK } from "../map/placement.js";
import { removeStock } from "../colony/stock.js";

/** Nei costi per punto la manodopera non è un materiale delle scorte: la paga la manodopera rimasta. */
export const LABOR = "labor";

/** I nomi delle code, per reorder. */
export const RESEARCH_QUEUE = "research";
export const PRODUCTION_QUEUE = "production";

/** Dove sta l'ordine di ogni coda nello stato. */
const ORDERS = {
	[RESEARCH_QUEUE]: { get: (state) => state.studies.queue, set: (state, order) => { state.studies.queue = order; } },
	[PRODUCTION_QUEUE]: { get: (state) => state.production.order, set: (state, order) => { state.production.order = order; } }
};

/**
 * Riordinare una coda: "ok" oppure i motivi `unknownQueue` e `invalidOrder` (l'ordine deve avere esattamente gli
 * elementi della coda).
 */
export function checkReorder(state, queue, order)
{
	if(!(queue in ORDERS))
	{
		return { reason: "unknownQueue", data: { queue } };
	}
	const current = ORDERS[queue].get(state);
	const same = Array.isArray(order) && order.length === current.length && new Set(order).size === order.length
		&& order.every((item) => current.includes(item));
	return same ? OK : { reason: "invalidOrder", data: { queue } };
}

/**
 * Fa avanzare un elemento di una coda di quanti più punti può, fino a `wanted`, pagando ogni punto con le scorte
 * (e la manodopera `labor`, se il costo la chiede). Toglie i materiali dalle scorte.
 * @returns {{ gained: number, cost: Record<string, number> }} i punti fatti e ciò che sono costati, manodopera compresa
 */
export function payPoints(state, costPerPoint, wanted, labor = 0)
{
	const available = (material) => (material === LABOR ? labor : state.stock[material] ?? 0);
	const affordable = Math.min(...Object.entries(costPerPoint).map(([material, amount]) => Math.floor(available(material) / amount)));
	const gained = Math.max(0, Math.min(wanted, affordable));
	const cost = gained > 0 ? Object.fromEntries(Object.entries(costPerPoint).map(([material, amount]) => [material, amount * gained])) : {};
	const { [LABOR]: _, ...materials } = cost;
	removeStock(state, materials);
	return { gained, cost };
}

/** Aggiunge le quantità di `amounts` a `total`. */
export function addAmounts(total, amounts)
{
	Object.entries(amounts).forEach(([material, amount]) => { total[material] = (total[material] ?? 0) + amount; });
}

/** Mette la coda nel nuovo ordine, già controllato da checkReorder. */
export function reorder(state, queue, order)
{
	ORDERS[queue].set(state, [...order]);
}
