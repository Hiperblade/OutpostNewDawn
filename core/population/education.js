/**
 * L'istruzione (docs/core/population.md, "Condizioni di vita"). Ogni turno uno Studente sano consuma 1 `educationUnit`
 * e un Universitario sano 1 `highEducationUnit`; chi li riceve sale di un livello. Se non bastano imparano prima i più
 * avanti; chi non impara resta dov'è. Malati e Bambini non studiano.
 */

import { removeStock } from "../colony/stock.js";
import { cohortsOf, phaseOf, isClone, healthyOf, educate } from "./people.js";
import { NEED_MATERIALS, needOf } from "./needs.js";

/** Le fasi che studiano e il bisogno che le fa studiare. */
const SCHOOLS = { student: "education", universityStudent: "university" };

/**
 * Fa studiare chi può con le unità prodotte nel turno.
 * @returns {{ education: { needed, available }, university: { needed, available } }} gli studenti sani e le unità
 */
export function teach(state, data)
{
	const rules = data.population;
	const result = {};
	for(const [phase, need] of Object.entries(SCHOOLS))
	{
		const unit = NEED_MATERIALS[need];
		const learners = cohortsOf(state)
			.filter((cohort) => !isClone(cohort) && phaseOf(state, rules, cohort) === phase && healthyOf(cohort) > 0)
			.sort((a, b) => b.education - a.education);
		result[need] = needOf(state, need, learners.reduce((total, cohort) => total + healthyOf(cohort), 0));
		let left = Math.min(result[need].needed, result[need].available);
		if(left > 0)
		{
			removeStock(state, { [unit]: left });
		}
		for(const cohort of learners)
		{
			const count = Math.min(left, healthyOf(cohort));
			left -= count;
			educate(state, cohort, count);
		}
	}
	return result;
}
