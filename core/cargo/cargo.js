/**
 * Il carico iniziale (docs/ui/ui.md, "Carico"; GLOSSARY.md, "Carico iniziale"): le categorie di data/cargo.json, ciascuna
 * con il suo peso massimo e le sue voci (peso fisso, passo, minimo e massimo). La missione dà il carico fisso (`cargo`)
 * e le categorie che il giocatore sceglie (`choosableCargo`); i conti del peso si fanno solo qui.
 */

import { OK } from "../map/placement.js";

const choosable = (mission, category) => (mission.choosableCargo ?? []).includes(category);

/**
 * Le categorie del carico per la missione, nell'ordine dei dati.
 * @returns {{ category: string, maxWeight: number, choosable: boolean, items: { item: string, weight: number, step: number, min: number, max: number }[] }[]}
 */
export function cargoOptions(data, mission)
{
	return Object.entries(data.cargo).map(([category, { maxWeight, items }]) => ({
		category,
		maxWeight,
		choosable: choosable(mission, category),
		items: Object.entries(items).map(([item, { weight, step, min, max }]) => ({ item, weight, step, min, max }))
	}));
}

/** Il carico proposto: le quantità dei dati nelle categorie che il giocatore sceglie, con sopra il carico fisso della missione. */
export function defaultCargo(data, mission)
{
	const proposed = Object.entries(data.cargo)
		.filter(([category]) => choosable(mission, category))
		.flatMap(([, { items }]) => Object.entries(items).map(([item, { amount }]) => [item, amount]));
	return Object.fromEntries([...proposed, ...Object.entries(mission.cargo ?? {})].filter(([, amount]) => amount > 0));
}

/** Il peso usato e il massimo di ogni categoria. @returns {{ category: string, used: number, max: number }[]} */
export function cargoWeights(data, cargo)
{
	return Object.entries(data.cargo).map(([category, { maxWeight, items }]) => ({
		category,
		used: Object.entries(items).reduce((total, [item, { weight }]) => total + weight * (cargo[item] ?? 0), 0),
		max: maxWeight
	}));
}

/**
 * Se il carico va bene per la missione: "ok" oppure il primo motivo che trova. `notChoosable` { item }: una voce
 * diversa dal carico fisso fuori dalle categorie che il giocatore sceglie; `outOfRange` { item }: una quantità fuori da
 * minimo e massimo o non a passi; `tooHeavy` { category }: una categoria scelta oltre il suo peso massimo.
 */
export function checkCargo(data, mission, cargo)
{
	const fixed = mission.cargo ?? {};
	const categoryOf = (item) => Object.keys(data.cargo).find((category) => item in data.cargo[category].items);
	for(const item of new Set([...Object.keys(cargo), ...Object.keys(fixed)]))
	{
		const category = categoryOf(item);
		if((!category || !choosable(mission, category)) && (cargo[item] ?? 0) !== (fixed[item] ?? 0))
		{
			return { reason: "notChoosable", data: { item } };
		}
	}
	for(const { category, items } of cargoOptions(data, mission).filter((each) => each.choosable))
	{
		const wrong = items.find(({ item, step, min, max }) =>
		{
			const amount = cargo[item] ?? 0;
			return amount < min || amount > max || amount % step !== 0;
		});
		if(wrong)
		{
			return { reason: "outOfRange", data: { item: wrong.item } };
		}
		const weight = cargoWeights(data, cargo).find((each) => each.category === category);
		if(weight.used > weight.max)
		{
			return { reason: "tooHeavy", data: { category } };
		}
	}
	return OK;
}
