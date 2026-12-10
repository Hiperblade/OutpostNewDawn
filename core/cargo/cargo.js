/**
 * Il carico iniziale (docs/ui/ui.md, "Carico"; GLOSSARY.md, "Carico iniziale"): le categorie di data/cargo.json, ciascuna
 * con il suo peso massimo e le sue voci (peso fisso, passo, minimo e massimo). La missione dà il carico fisso (`cargo`)
 * e le categorie che il giocatore sceglie (`choosableCargo`); i conti del peso si fanno solo qui.
 */

import { OK } from "../map/placement.js";

const choosable = (mission, category) => (mission.choosableCargo ?? []).includes(category);

/** Se la missione lascia scegliere al giocatore almeno una categoria del carico (e quindi passa dal Carico). */
export const choosesCargo = (mission) => (mission.choosableCargo ?? []).length > 0;

/** La categoria e le regole di una voce del carico, o null se non è nel carico dei dati. */
function entryOf(data, item)
{
	const category = Object.keys(data.cargo).find((each) => item in data.cargo[each].items);
	return category ? { category, ...data.cargo[category].items[item] } : null;
}

/** Il minimo di una voce per la missione: il carico fisso della missione, se c'è, non si toglie. */
const minimumOf = (mission, item, min) => Math.max(min, mission.cargo?.[item] ?? 0);

/** Se la quantità sta fra minimo e massimo della voce, a passi interi. */
const inRange = ({ step, min, max }, amount) => amount >= min && amount <= max && amount % step === 0;

/** Il peso usato e il massimo di una categoria. */
const weightOf = (data, cargo, category) => cargoWeights(data, cargo).find((each) => each.category === category);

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
		items: Object.entries(items).map(([item, { weight, step, min, max }]) => ({ item, weight, step, min: minimumOf(mission, item, min), max }))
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
 * minimo e massimo o non a passi (il carico fisso di una categoria scelta fa da minimo); `tooHeavy` { category }: una categoria scelta oltre il suo peso massimo.
 */
export function checkCargo(data, mission, cargo)
{
	const fixed = mission.cargo ?? {};
	for(const item of new Set([...Object.keys(cargo), ...Object.keys(fixed)]))
	{
		const entry = entryOf(data, item);
		if((!entry || !choosable(mission, entry.category)) && (cargo[item] ?? 0) !== (fixed[item] ?? 0))
		{
			return { reason: "notChoosable", data: { item } };
		}
	}
	for(const { category, items } of cargoOptions(data, mission).filter((each) => each.choosable))
	{
		const wrong = items.find((entry) => !inRange(entry, cargo[entry.item] ?? 0));
		if(wrong)
		{
			return { reason: "outOfRange", data: { item: wrong.item } };
		}
		const weight = weightOf(data, cargo, category);
		if(weight.used > weight.max)
		{
			return { reason: "tooHeavy", data: { category } };
		}
	}
	return OK;
}

/** Il carico con una voce cambiata di un passo: `direction` 1 aggiunge, −1 toglie. */
export function stepCargo(data, cargo, item, direction)
{
	const { step } = entryOf(data, item);
	return { ...cargo, [item]: Math.max(0, (cargo[item] ?? 0) + direction * step) };
}

/** Se il giocatore può cambiare la voce di un passo: categoria da scegliere, dentro minimo e massimo e il peso massimo. */
export function canStepCargo(data, mission, cargo, item, direction)
{
	const entry = entryOf(data, item);
	if(!entry || !choosable(mission, entry.category))
	{
		return false;
	}
	const next = stepCargo(data, cargo, item, direction);
	const weight = weightOf(data, next, entry.category);
	return inRange({ ...entry, min: minimumOf(mission, item, entry.min) }, next[item]) && (direction < 0 || weight.used <= weight.max);
}
