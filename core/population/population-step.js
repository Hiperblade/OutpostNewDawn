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
import { subsist } from "./subsistence.js";
import { endOfLife } from "./aging.js";
import { measureHappiness } from "./happiness.js";
import { recoveryFactor } from "../events/events.js";

export function populationStep(state, context)
{
	const { data, report, random } = context;
	const addFact = (fact) => report.facts.push(fact);

	const schooling = teach(state, data);
	const { housing, medical, healthCover, wellness } = wellnessOf(state, data);
	const cured = cure(state, data, report.work ?? {});
	const illness = sicken(state, data, random, wellness, recoveryFactor(state));
	if(illness.died > 0)
	{
		addFact({ type: "illnessDeaths", count: illness.died });
	}
	if(illness.newlySick > 0)
	{
		addFact({ type: "colonistsSick", count: illness.newlySick });
	}
	const sustenance = subsist(state, context, addFact);
	const lifeEnds = endOfLife(state, data, random, healthCover, addFact);
	const { recreation, goods, happiness } = measureHappiness(state, data, schooling);

	Object.assign(state.population, { subsistence: sustenance.subsistence, wellness, happiness });
	report.population = {
		...sustenance,
		wellness,
		happiness,
		needs: { habitat: sustenance.habitat, housing, medical, ...schooling, recreation, goods },
		cured,
		illness,
		deaths: { ...sustenance.deaths, retirees: lifeEnds.retirees, clones: lifeEnds.clones }
	};
}
