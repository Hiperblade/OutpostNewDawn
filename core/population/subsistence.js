/**
 * La sussistenza (docs/core/population.md), con ciò che è stato prodotto in questo turno.
 *
 * - Qualità dell'aria: l'habitat prodotto sul fabbisogno degli edifici completati e collegati (`operation.habitat`),
 *   al massimo 1; senza fabbisogno è piena.
 * - Il fabbisogno di cibo del censimento si mangia dalle scorte, finché ce n'è.
 * - Sussistenza: la più bassa fra la parte di cibo mangiata e la Qualità dell'aria.
 * - Muoiono persone × (1 − resilienza − sussistenza), per difetto: di fame se manca di più il cibo, altrimenti
 *   soffocati. Muoiono prima i Pensionati, poi i cloni, i Lavoratori, gli Universitari, gli Studenti e per ultimi
 *   i Bambini; nella stessa fase prima i malati, poi a caso.
 * - Se il cibo cala e le scorte bastano per meno di `rules.warnings.foodTurns` turni, l'avviso `foodShortage`.
 */

import { networkOf } from "../map/network.js";
import { removeStock, capacity } from "../colony/stock.js";
import { movements } from "../colony/balance.js";
import { census } from "./census.js";
import { missingShare } from "./conditions.js";
import { cohortsOf, phaseOf, isClone, removeOne } from "./people.js";

/** L'ordine di chi muore di fame o soffocato: le fasi di vita, con i cloni come fase a parte. */
const DEATH_ORDER = ["retiree", "clone", "worker", "universityStudent", "student", "infant"];

/** Margine per gli errori di arrotondamento dei decimali prima di arrotondare per difetto. */
const EPSILON = 1e-9;

/** L'habitat che serve agli edifici completati e collegati, e quello prodotto in questo turno. */
export function habitatOf(state, data)
{
	const network = networkOf(state, data);
	const needed = state.buildings
		.filter((building) => !building.construction && network[building.id]?.connected !== false)
		.reduce((total, building) => total + (data.buildings[building.building].operation?.habitat ?? 0), 0);
	return { needed, available: state.stock.habitatUnit ?? 0 };
}

/** La Qualità dell'aria: l'habitat prodotto sul fabbisogno degli edifici, al massimo 1. */
export const airQualityOf = (habitat) => 1 - missingShare(habitat);

/** La fase per l'ordine di morte di un insieme di persone uguali. */
const deathPhase = (state, rules, cohort) => (isClone(cohort) ? "clone" : phaseOf(state, rules, cohort));

/** Toglie `count` persone nell'ordine di morte. */
function starve(state, rules, random, count)
{
	let left = count;
	for(const phase of DEATH_ORDER)
	{
		while(left > 0)
		{
			const cohorts = cohortsOf(state).filter((cohort) => deathPhase(state, rules, cohort) === phase);
			if(cohorts.length === 0)
			{
				break;
			}
			removeOne(state, cohorts, random);
			left -= 1;
		}
	}
}

/** I turni per cui bastano le scorte di cibo con quel saldo del turno; null se il cibo non cala. */
const turnsOfFood = (stock, net) => (net < 0 ? Math.floor(stock / -net) : null);

/** Se le scorte di cibo bastano per meno dei turni di avviso (`rules.warnings.foodTurns`). */
const isFoodShort = (turnsLeft, data) => turnsLeft !== null && turnsLeft < data.rules.warnings.foodTurns;

/** L'avviso sul cibo: se nel turno è calato (prodotto meno consumato e mangiato) e le scorte bastano per poco. */
function warnAboutFood(state, data, { opening, deliveries }, addFact)
{
	const stock = state.stock.food ?? 0;
	// Il saldo del turno: ciò che è cambiato nelle scorte, senza ciò che è arrivato senza essere prodotto.
	const turnsLeft = turnsOfFood(stock, stock - (opening.food ?? 0) - (deliveries.food ?? 0));
	if(isFoodShort(turnsLeft, data))
	{
		addFact({ type: "foodShortage", turns: turnsLeft });
	}
}

/**
 * Si mangia, si respira e chi non ce la fa muore.
 * @returns {{ foodNeed, foodEaten, habitat: { needed, available }, airQuality, subsistence, deaths: { starvation, suffocation } }}
 */
export function subsist(state, context, addFact)
{
	const { data, random, ledger } = context;
	const rules = data.population;
	const { people, foodNeed } = census(state, data);

	const foodEaten = Math.min(foodNeed, state.stock.food ?? 0);
	if(foodEaten > 0)
	{
		removeStock(state, { food: foodEaten });
	}
	const food = foodNeed > 0 ? foodEaten / foodNeed : 1;
	const habitat = habitatOf(state, data);
	const airQuality = airQualityOf(habitat);
	const subsistence = Math.min(food, airQuality);

	const dying = Math.max(0, Math.floor(people * (1 - rules.resilience - subsistence) + EPSILON));
	const deaths = { starvation: 0, suffocation: 0 };
	if(dying > 0)
	{
		const starving = food < airQuality;
		starve(state, rules, random, dying);
		deaths[starving ? "starvation" : "suffocation"] = dying;
		addFact({ type: starving ? "starvationDeaths" : "suffocationDeaths", count: dying });
	}
	warnAboutFood(state, data, ledger, addFact);
	return { foodNeed, foodEaten, habitat, airQuality, subsistence, deaths };
}

/**
 * Il cibo del turno per il Report: produzione e consumo degli edifici, con chi lo fa, il consumo di coloni e cloni
 * (le persone di inizio turno), la scorta e la capacità alla fine del turno, il saldo e i turni di autonomia
 * (null se il cibo non cala), e `short` se bastano per meno dei turni di avviso, come per l'avviso `foodShortage`.
 * @param {object} start lo stato all'inizio del turno
 * @param {object} end lo stato alla fine del turno
 * @param {object} report il resoconto del turno
 */
export function foodBalance(start, end, data, report)
{
	const { production, consumption, producers, consumers } = movements(end, report.work ?? {}, "food");
	const { colonists, clones } = census(start, data);
	const { foodNeed, foodEaten } = report.population;
	const stock = end.stock.food ?? 0;
	const net = production - consumption - foodEaten;
	const turnsLeft = turnsOfFood(stock, net);
	return {
		production,
		consumption,
		colonists: colonists * data.population.food.colonist,
		clones: clones * data.population.food.clone,
		need: foodNeed,
		eaten: foodEaten,
		stock,
		capacity: capacity(end, data, "food"),
		net,
		turnsLeft,
		short: isFoodShort(turnsLeft, data),
		producers,
		consumers
	};
}
