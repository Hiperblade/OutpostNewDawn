/**
 * La felicità (docs/core/population.md, "Condizioni di vita"): 1 − il più grande fra istruzione mancante, università
 * mancante e svago mancante (`recreationalUnit` per persona, cloni compresi). I beni ne consumano uno ogni
 * `goods.peoplePerGood` persone dalle scorte e aggiungono fino a `goods.happinessBonus`, in proporzione a quanti se ne
 * consumano; la felicità resta al massimo 1. Senza nessuno è 0.
 */

import { removeStock } from "../colony/stock.js";
import { census } from "./census.js";
import { missingShare } from "./conditions.js";

/** Se la felicità basta per i Coloni contenti (`happyThreshold`). */
export const isHappy = (happiness, data) => happiness >= data.population.happyThreshold;

/**
 * La felicità del turno; consuma i beni.
 * @param {{ education: { needed, available }, university: { needed, available } }} schooling l'istruzione del turno
 * @returns {{ recreation: { needed, available }, goods: { needed, available }, happiness: number }}
 */
export function measureHappiness(state, data, schooling)
{
	const { people } = census(state, data);
	const rules = data.population.goods;
	const recreation = { needed: people, available: state.stock.recreationalUnit ?? 0 };
	const goods = { needed: Math.ceil(people / rules.peoplePerGood), available: state.stock.goods ?? 0 };
	if(people === 0)
	{
		return { recreation, goods, happiness: 0 };
	}
	const used = Math.min(goods.needed, goods.available);
	if(used > 0)
	{
		removeStock(state, { goods: used });
	}
	const base = 1 - Math.max(missingShare(schooling.education), missingShare(schooling.university), missingShare(recreation));
	return { recreation, goods, happiness: Math.min(1, base + rules.happinessBonus * used / goods.needed) };
}
