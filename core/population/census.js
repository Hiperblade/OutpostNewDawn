/**
 * Il censimento (docs/core/population.md): il solo modulo che conta le persone. Gli altri moduli non le contano mai da soli.
 */

import { LIFE_PHASES, batchesOf, phaseOf, isClone } from "./people.js";

/**
 * I conteggi della colonia, con i nomi del glossario.
 * @returns {{ colonists: number, clones: number, people: number, phases: Record<string, number>, sick: number,
 *   labor: number, adults: number, potentialWorkers: number, activeWorkers: number, foodNeed: number }}
 *   `phases` conta i coloni per fase di vita, senza i cloni; `labor` è la Manodopera in punti; `foodNeed` il fabbisogno di cibo
 */
export function census(state, data)
{
	const rules = data.population;
	const phases = Object.fromEntries(LIFE_PHASES.map((phase) => [phase, 0]));
	const healthy = Object.fromEntries(LIFE_PHASES.map((phase) => [phase, 0]));
	let clones = 0;
	let healthyClones = 0;
	let sick = 0;
	for(const batch of batchesOf(state))
	{
		sick += batch.sick;
		if(isClone(batch))
		{
			clones += batch.count;
			healthyClones += batch.count - batch.sick;
			continue;
		}
		const phase = phaseOf(state, rules, batch);
		phases[phase] += batch.count;
		healthy[phase] += batch.count - batch.sick;
	}
	const colonists = LIFE_PHASES.reduce((total, phase) => total + phases[phase], 0);
	const { work, food } = rules;
	return {
		colonists,
		clones,
		people: colonists + clones,
		phases,
		sick,
		labor: healthy.worker * work.worker + healthy.retiree * work.retiree + healthyClones * work.clone,
		adults: phases.worker + clones,
		// Lavoratori, Pensionati, cloni e i giovani che cresceranno: tutti, anche malati.
		potentialWorkers: colonists + clones,
		activeWorkers: healthy.worker,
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
