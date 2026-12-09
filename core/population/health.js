/**
 * Salute e benessere (docs/core/population.md, "Condizioni di vita"). I cloni non si ammalano e non contano per le cure.
 *
 * - Benessere: 1 − il più grande fra il sovraffollamento (alloggi `residentialUnit` per persona, cloni compresi) e
 *   le cure mancanti (`medicalUnit` per colono); pieno se non c'è nessuno.
 * - Cure: ogni Struttura Medica che ha lavorato cura `cures` × rendimento malati, per difetto, un Kit Medico a cura:
 *   prima i Lavoratori, poi Universitari, Studenti, Bambini e per ultimi i Pensionati.
 * - Ogni malato guarisce da solo con probabilità `illness.recovery` e muore con `illness.death`
 *   (`illness.retireeDeath` se Pensionato); ogni colono sano si ammala con probabilità `illness.rate` × (1 − benessere).
 */

import { removeStock } from "../colony/stock.js";
import { census } from "./census.js";
import { cohortsOf, phaseOf, isClone, healthyOf, removeFrom } from "./people.js";
import { countChances } from "../random.js";
import { missingShare } from "./conditions.js";

/** Chi si cura per primo. */
const CURE_ORDER = ["worker", "universityStudent", "student", "infant", "retiree"];

/**
 * Alloggi e cure mediche del turno e il benessere che ne viene.
 * @returns {{ housing: { needed, available }, medical: { needed, available }, wellness: number }}
 */
export function wellnessOf(state, data)
{
	const { people, colonists } = census(state, data);
	const housing = { needed: people * data.population.housing, available: state.stock.residentialUnit ?? 0 };
	const medical = { needed: colonists, available: state.stock.medicalUnit ?? 0 };
	return { housing, medical, wellness: 1 - Math.max(missingShare(housing), missingShare(medical)) };
}

/** I coloni malati, nell'ordine delle cure. */
const sickInCureOrder = (state, rules) => CURE_ORDER.flatMap((phase) => cohortsOf(state)
	.filter((cohort) => !isClone(cohort) && cohort.sick > 0 && phaseOf(state, rules, cohort) === phase));

/** Le Strutture Mediche curano i malati che possono, finché ci sono Kit Medici. @returns quanti ne hanno curati */
export function cure(state, data, work)
{
	const capacity = state.buildings
		.filter((building) => data.buildings[building.building].operation?.cures && work[building.id]?.efficiency > 0)
		.reduce((total, building) => total + Math.floor(data.buildings[building.building].operation.cures * work[building.id].efficiency), 0);
	let left = Math.min(capacity, state.stock.mediKit ?? 0);
	let cured = 0;
	for(const cohort of sickInCureOrder(state, data.population))
	{
		const count = Math.min(left, cohort.sick);
		cohort.sick -= count;
		left -= count;
		cured += count;
	}
	if(cured > 0)
	{
		removeStock(state, { mediKit: cured });
	}
	return cured;
}

/**
 * Il decorso dei malati e i nuovi malati.
 * @returns {{ recovered: number, died: number, newlySick: number }} guariti da soli, morti, nuovi malati
 */
export function sicken(state, data, random, wellness)
{
	const { illness } = data.population;
	const result = { recovered: 0, died: 0, newlySick: 0 };
	for(const cohort of [...cohortsOf(state)].filter((each) => !isClone(each)))
	{
		const deathChance = phaseOf(state, data.population, cohort) === "retiree" ? illness.retireeDeath : illness.death;
		const died = countChances(random, cohort.sick, deathChance);
		const recovered = countChances(random, cohort.sick - died, illness.recovery);
		const newlySick = countChances(random, healthyOf(cohort), illness.rate * (1 - wellness));
		cohort.sick += newlySick - recovered;
		removeFrom(state, cohort, 0, died);
		Object.assign(result, { recovered: result.recovered + recovered, died: result.died + died, newlySick: result.newlySick + newlySick });
	}
	return result;
}
