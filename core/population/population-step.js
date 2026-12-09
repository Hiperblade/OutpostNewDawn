/**
 * Il passo della Popolazione (docs/core/population.md), con ciò che è stato prodotto in questo turno. L'età viene
 * dal turno, quindi invecchiare non chiede niente. In ordine:
 * istruzione, cure, decorso dei malati e nuovi malati, sussistenza, vecchiaia e fine dei cloni, felicità.
 * Sussistenza, benessere e felicità del turno restano nello stato: la Manodopera del turno dopo usa la felicità.
 *
 * Il resoconto ha in `population` { foodNeed, foodEaten, habitat, airQuality, subsistence, wellness, happiness,
 * needs: { habitat, housing, medical, education, university, recreation, goods } (ciascuno { needed, available }),
 * cured, illness: { recovered, died, newlySick }, deaths: { starvation, suffocation, retirees, clones } }.
 */

import { teach } from "./education.js";
import { wellnessOf, cure, sicken } from "./health.js";
import { missingShare } from "./conditions.js";
import { subsist } from "./subsistence.js";
import { age } from "./aging.js";
import { measureHappiness } from "./happiness.js";

export function populationStep(state, context)
{
	const { data, report, random } = context;
	const addFact = (fact) => report.facts.push(fact);

	const schooling = teach(state, data);
	const { housing, medical, wellness } = wellnessOf(state, data);
	const cured = cure(state, data, report.work ?? {});
	const illness = sicken(state, data, random, wellness);
	if(illness.died > 0)
	{
		addFact({ type: "illnessDeaths", count: illness.died });
	}
	if(illness.newlySick > 0)
	{
		addFact({ type: "colonistsSick", count: illness.newlySick });
	}
	const fed = subsist(state, context, addFact);
	const ended = age(state, data, random, 1 - missingShare(medical), addFact);
	const { recreation, goods, happiness } = measureHappiness(state, data, schooling);

	Object.assign(state.population, { subsistence: fed.subsistence, wellness, happiness });
	report.population = {
		...fed,
		wellness,
		happiness,
		needs: { habitat: fed.habitat, housing, medical, ...schooling, recreation, goods },
		cured,
		illness,
		deaths: { ...fed.deaths, retirees: ended.retirees, clones: ended.clones }
	};
}
