/**
 * Il carico iniziale (docs/ui/ui.md, "Carico"; GLOSSARY.md, "Carico iniziale"): le categorie di data/cargo.json, ciascuna
 * con il suo peso massimo e le sue voci (peso fisso, passo, minimo, massimo e quantità proposta). La missione dà il
 * carico fisso (`cargo`) e le regole del Carico (`cargoRules`): per categoria se il giocatore la sceglie e, per voce, se
 * è disponibile e minimo, massimo e quantità proposta al posto di quelli dei dati. I conti del peso si fanno solo qui.
 */

import { OK } from "../map/placement.js";

const choosable = (mission, category) => mission.cargoRules?.[category]?.choosable ?? false;

/** Se la missione lascia scegliere al giocatore almeno una categoria del carico (e quindi passa dal Carico). */
export const choosesCargo = (mission) => Object.values(mission.cargoRules ?? {}).some((rules) => rules.choosable);

/** Le regole di una voce per la missione: quelle dei dati con sopra quelle della missione. */
function rulesOf(data, mission, category, item)
{
	const { available = true, ...own } = mission.cargoRules?.[category]?.items?.[item] ?? {};
	return { ...data.cargo[category].items[item], ...own, available };
}

/** La categoria di una voce del carico, o undefined se non è nel carico dei dati. */
const categoryOf = (data, item) => Object.keys(data.cargo).find((each) => item in data.cargo[each].items);

/** La categoria e le regole di una voce del carico per la missione, o null se non è nel carico dei dati. */
function entryOf(data, mission, item)
{
	const category = categoryOf(data, item);
	return category ? { category, ...rulesOf(data, mission, category, item) } : null;
}

/** Il minimo di una voce per la missione: il carico fisso della missione, se c'è, non si toglie. */
const minimumOf = (mission, item, min) => Math.max(min, mission.cargo?.[item] ?? 0);

/** Se la quantità sta fra minimo e massimo della voce, a passi interi. */
const inRange = ({ step, min, max }, amount) => amount >= min && amount <= max && amount % step === 0;

/** Il peso usato e il massimo di una categoria. */
const weightOf = (data, cargo, category) => cargoWeights(data, cargo).find((each) => each.category === category);

/** Se il giocatore può avere la voce: della categoria che sceglie e disponibile. */
const choosableEntry = (mission, entry) => entry !== null && choosable(mission, entry.category) && entry.available;

/**
 * Le categorie del carico per la missione, nell'ordine dei dati, con le voci disponibili.
 * @returns {{ category: string, maxWeight: number, choosable: boolean,
 *   items: { item: string, weight: number, step: number, min: number, max: number, amount: number }[] }[]}
 */
export function cargoOptions(data, mission)
{
	return Object.entries(data.cargo).map(([category, { maxWeight, items }]) => ({
		category,
		maxWeight,
		choosable: choosable(mission, category),
		items: Object.keys(items).map((item) => ({ item, ...rulesOf(data, mission, category, item) }))
			.filter(({ available }) => available)
			.map(({ item, weight, step, min, max, amount }) => ({ item, weight, step, min: minimumOf(mission, item, min), max, amount }))
	}));
}

/**
 * Le regole del Carico come le scrive la missione, per l'editor: per categoria se si sceglie e, per ogni voce dei dati,
 * le regole proprie della missione (`own`, solo i campi che dà) e quelle dei dati (`base`).
 * @returns {{ category: string, choosable: boolean, items: { item: string, own: { available?, min?, max?, amount? },
 *   base: { min: number, max: number, amount: number } }[] }[]}
 */
export function cargoRulesOf(data, mission)
{
	return Object.entries(data.cargo).map(([category, { items }]) => ({
		category,
		choosable: choosable(mission, category),
		items: Object.entries(items).map(([item, { min, max, amount }]) => ({
			item,
			own: { ...mission.cargoRules?.[category]?.items?.[item] },
			base: { min, max, amount }
		}))
	}));
}

/** Il carico proposto: le quantità proposte nelle categorie che il giocatore sceglie, con sopra il carico fisso della missione. */
export function defaultCargo(data, mission)
{
	const proposed = cargoOptions(data, mission).filter((each) => each.choosable)
		.flatMap(({ items }) => items.map(({ item, amount }) => [item, amount]));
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
 * diversa dal carico fisso fuori dalle categorie che il giocatore sceglie o non disponibile; `outOfRange` { item }: una quantità fuori da
 * minimo e massimo o non a passi (il carico fisso di una categoria scelta fa da minimo); `tooHeavy` { category }: una categoria scelta oltre il suo peso massimo.
 */
export function checkCargo(data, mission, cargo)
{
	const fixed = mission.cargo ?? {};
	for(const item of new Set([...Object.keys(cargo), ...Object.keys(fixed)]))
	{
		if(!choosableEntry(mission, entryOf(data, mission, item)) && (cargo[item] ?? 0) !== (fixed[item] ?? 0))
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
	const { step } = data.cargo[categoryOf(data, item)].items[item];
	return { ...cargo, [item]: Math.max(0, (cargo[item] ?? 0) + direction * step) };
}

/** Se il giocatore può cambiare la voce di un passo: voce disponibile di una categoria da scegliere, dentro minimo e massimo e il peso massimo. */
export function canStepCargo(data, mission, cargo, item, direction)
{
	const entry = entryOf(data, mission, item);
	if(!choosableEntry(mission, entry))
	{
		return false;
	}
	const next = stepCargo(data, cargo, item, direction);
	const weight = weightOf(data, next, entry.category);
	return inRange({ ...entry, min: minimumOf(mission, item, entry.min) }, next[item]) && (direction < 0 || weight.used <= weight.max);
}

/** I campi delle regole di una voce che sono quantità intere. */
const AMOUNTS = ["min", "max", "amount"];

/**
 * Controlla le regole del Carico della missione (`cargoRules`); i problemi vanno a `report(where, problem)`.
 */
export function checkCargoRules(mission, data, report)
{
	for(const [category, rules] of Object.entries(mission.cargoRules ?? {}))
	{
		const where = `cargoRules.${category}`;
		if(!(category in data.cargo))
		{
			report(where, "la categoria del carico non esiste");
			continue;
		}
		if(rules.choosable !== undefined && typeof rules.choosable !== "boolean")
		{
			report(where, "choosable è vero o falso");
		}
		for(const [item, own] of Object.entries(rules.items ?? {}))
		{
			const at = `${where}.${item}`;
			if(!(item in data.cargo[category].items))
			{
				report(at, "la voce non è della categoria");
				continue;
			}
			const wrong = AMOUNTS.filter((field) => own[field] !== undefined && !(Number.isInteger(own[field]) && own[field] >= 0));
			wrong.forEach((field) => report(at, `${own[field]} non è una quantità`));
			if(own.available !== undefined && typeof own.available !== "boolean")
			{
				report(at, "available è vero o falso");
			}
			else if(own.available === false && (mission.cargo?.[item] ?? 0) > 0)
			{
				report(at, "la voce è nel carico fisso");
			}
			if(wrong.length > 0)
			{
				continue;
			}
			const { min, max, amount, step } = rulesOf(data, mission, category, item);
			["min", "max"].filter((field) => own[field] !== undefined && own[field] % step !== 0)
				.forEach((field) => report(at, `${own[field]} non è a passi di ${step}`));
			if(min > max)
			{
				report(at, "il minimo supera il massimo");
			}
			else if(!inRange({ step, min, max }, amount))
			{
				report(at, `la proposta ${amount} non sta fra minimo e massimo`);
			}
		}
	}
}

/**
 * La missione con le regole del Carico al posto delle categorie da scegliere dei file vecchi (`choosableCargo`); una
 * missione che le ha già resta com'è. La usano i salvataggi vecchi e l'editor.
 */
export function withCargoRules(mission)
{
	if(!("choosableCargo" in mission))
	{
		return mission;
	}
	const { choosableCargo, ...rest } = mission;
	return { ...rest, cargoRules: Object.fromEntries(choosableCargo.map((category) => [category, { choosable: true }])) };
}
