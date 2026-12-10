/**
 * Il censimento (docs/core/population.md): il solo modulo che conta le persone. Gli altri moduli non le contano mai da soli.
 */

import { LIFE_PHASES, cohortsOf, phaseOf, isClone, healthyOf } from "./people.js";
import { isHappy } from "./happiness.js";

/**
 * I conteggi della colonia, con i nomi del glossario.
 * @returns {{ colonists: number, clones: number, born: number, people: number, phases: Record<string, number>, sick: number,
 *   labor: number, adults: number, potentialWorkers: number, activeWorkers: number, happyColonists: number, foodNeed: number }}
 *   `phases` conta i coloni per fase di vita, senza i cloni; `labor` è la Manodopera in punti: quella dei coloni
 *   cresce con la felicità dell'ultimo turno (× (1 + `happinessLaborBonus` × felicità), per difetto), quella dei cloni no;
 *   `born` i coloni nati nella colonia; `happyColonists` sono i Coloni contenti; `foodNeed` il fabbisogno di cibo
 */
export function census(state, data)
{
	const rules = data.population;
	const phases = Object.fromEntries(LIFE_PHASES.map((phase) => [phase, 0]));
	const healthy = Object.fromEntries(LIFE_PHASES.map((phase) => [phase, 0]));
	let clones = 0;
	let born = 0;
	let healthyClones = 0;
	let sick = 0;
	for(const cohort of cohortsOf(state))
	{
		sick += cohort.sick;
		if(isClone(cohort))
		{
			clones += cohort.count;
			healthyClones += healthyOf(cohort);
			continue;
		}
		born += cohort.kind === "born" ? cohort.count : 0;
		const phase = phaseOf(state, rules, cohort);
		phases[phase] += cohort.count;
		healthy[phase] += healthyOf(cohort);
	}
	const colonists = LIFE_PHASES.reduce((total, phase) => total + phases[phase], 0);
	const { work, food } = rules;
	const { happiness, subsistence } = state.population;
	const colonistLabor = healthy.worker * work.worker + healthy.retiree * work.retiree;
	return {
		colonists,
		clones,
		born,
		people: colonists + clones,
		phases,
		sick,
		labor: Math.floor(colonistLabor * (1 + rules.happinessLaborBonus * happiness)) + healthyClones * work.clone,
		adults: phases.worker + clones,
		// Lavoratori, Pensionati, cloni e i giovani che cresceranno: tutti, anche malati.
		potentialWorkers: colonists + clones,
		activeWorkers: healthy.worker,
		happyColonists: subsistence >= 1 && isHappy(happiness, data) ? colonists : 0,
		foodNeed: Math.ceil(colonists * food.colonist + clones * food.clone)
	};
}

/**
 * Il passo della Manodopera: i punti del turno, dalle persone di inizio turno, e quelli dei RoboWorker.
 * Il resoconto ha in `labor` { people, robots }; il lavoro li usa e aggiunge quanto ne è servito.
 */
export function laborStep(state, { data, report })
{
	report.labor = {
		people: census(state, data).labor,
		robots: (state.stock.roboWorker ?? 0) * data.population.work.roboWorker
	};
}
