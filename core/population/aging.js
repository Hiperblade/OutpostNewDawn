/**
 * La fine della vita (docs/core/population.md): ogni Pensionato muore di vecchiaia con probabilità `retireeDeathRate`,
 * ridotta dalle cure mediche (× (1 − `medicalDeathReduction` × copertura delle cure)); i cloni che arrivano all'età
 * della pensione muoiono tutti insieme (`clonesExpired`), e il turno prima arriva l'avviso `clonesExpiring`.
 */

import { cohortsOf, phaseOf, ageOf, isClone, removeOne, removeFrom, healthyOf } from "./people.js";
import { countChances } from "../random.js";

/** I Pensionati che muoiono di vecchiaia. @param {number} healthCover la parte di cure mediche coperta @returns quanti */
function oldAge(state, rules, random, healthCover)
{
	const chance = rules.retireeDeathRate * (1 - rules.medicalDeathReduction * healthCover);
	let deaths = 0;
	for(const cohort of [...cohortsOf(state)].filter((each) => !isClone(each) && phaseOf(state, rules, each) === "retiree"))
	{
		const dying = countChances(random, cohort.count, chance);
		for(let person = 0; person < dying; person++)
		{
			removeOne(state, [cohort], random);
		}
		deaths += dying;
	}
	return deaths;
}

/** I cloni alla fine della vita lavorativa muoiono; quelli che ci arrivano al prossimo turno danno l'avviso. @returns quanti muoiono */
function expireClones(state, rules, addFact)
{
	const clones = cohortsOf(state).filter(isClone);
	const expired = clones.filter((cohort) => ageOf(state, cohort) >= rules.retireAfter);
	const expiring = clones.filter((cohort) => ageOf(state, cohort) === rules.retireAfter - 1);
	const total = (list) => list.reduce((sum, cohort) => sum + cohort.count, 0);
	const count = total(expired);
	expired.forEach((cohort) => removeFrom(state, cohort, healthyOf(cohort), cohort.sick));
	if(count > 0)
	{
		addFact({ type: "clonesExpired", count });
	}
	if(expiring.length > 0)
	{
		addFact({ type: "clonesExpiring", count: total(expiring) });
	}
	return count;
}

/** @returns {{ retirees: number, clones: number }} i Pensionati morti di vecchiaia e i cloni arrivati a fine vita */
export function endOfLife(state, data, random, healthCover, addFact)
{
	const rules = data.population;
	const retirees = oldAge(state, rules, random, healthCover);
	if(retirees > 0)
	{
		addFact({ type: "retireeDeaths", count: retirees });
	}
	return { retirees, clones: expireClones(state, rules, addFact) };
}
