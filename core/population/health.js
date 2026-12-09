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
import { needOf, missingShare, coveredShare } from "./needs.js";

/** Chi si cura per primo. */
const CURE_ORDER = ["worker", "universityStudent", "student", "infant", "retiree"];

/**
 * Alloggi e cure mediche del turno e il benessere che ne viene.
 * @returns {{ housing: { needed, available }, medical: { needed, available }, healthCover: number, wellness: number }}
 * `healthCover` è la parte di cure mediche coperta.
 */
export function wellnessOf(state, data)
{
	const { people, colonists } = census(state, data);
	const housing = needOf(state, "housing", people * data.population.housing);
	const medical = needOf(state, "medical", colonists);
	return { housing, medical, healthCover: coveredShare(medical), wellness: 1 - Math.max(missingShare(housing), missingShare(medical)) };
}

/** I coloni malati, nell'ordine delle cure. */
const sickInCureOrder = (state, rules) => CURE_ORDER.flatMap((phase) => cohortsOf(state)
	.filter((cohort) => !isClone(cohort) && cohort.sick > 0 && phaseOf(state, rules, cohort) === phase));

/** Le Strutture Mediche curano i malati che possono, finché ci sono Kit Medici. @returns quanti ne hanno curati */
export function cure(state, data, work)
{
	const curesOf = (building) => data.buildings[building.building].operation?.cures ?? 0;
	const capacity = state.buildings
		.reduce((total, building) => total + Math.floor(curesOf(building) * (work[building.id]?.efficiency ?? 0)), 0);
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
 * Il contagio di un'epidemia: ogni colono sano si ammala con probabilità `chance`; i cloni sono immuni.
 * @returns i nuovi malati
 */
export function infect(state, random, chance)
{
	let infected = 0;
	for(const cohort of cohortsOf(state).filter((each) => !isClone(each)))
	{
		const count = countChances(random, healthyOf(cohort), chance);
		cohort.sick += count;
		infected += count;
	}
	return infected;
}

/**
 * Il decorso dei malati e i nuovi malati. `recoveryFactor` moltiplica la guarigione spontanea (dopo un'epidemia è
 * più facile guarire).
 * @returns {{ recovered: number, died: number, newlySick: number }} guariti da soli, morti, nuovi malati
 */
export function sicken(state, data, random, wellness, recoveryFactor = 1)
{
	const { illness } = data.population;
	const result = { recovered: 0, died: 0, newlySick: 0 };
	for(const cohort of [...cohortsOf(state)].filter((each) => !isClone(each)))
	{
		const deathChance = phaseOf(state, data.population, cohort) === "retiree" ? illness.retireeDeath : illness.death;
		const died = countChances(random, cohort.sick, deathChance);
		const recovered = countChances(random, cohort.sick - died, Math.min(1, illness.recovery * recoveryFactor));
		const newlySick = countChances(random, healthyOf(cohort), illness.rate * (1 - wellness));
		cohort.sick += newlySick - recovered;
		removeFrom(state, cohort, 0, died);
		result.recovered += recovered;
		result.died += died;
		result.newlySick += newlySick;
	}
	return result;
}
