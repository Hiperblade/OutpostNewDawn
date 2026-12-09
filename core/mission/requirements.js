/**
 * I requisiti di un obiettivo con `showSteps` (docs/core/mission.md, "Obiettivi"): i passi ricavati dalla misura e dai
 * dati, calcolati dallo stato, solo da mostrare.
 * - { step: "study", study, done }: la catena di studi che porta a ciò che la misura chiede (gli studi di base esclusi),
 *   i richiesti prima di chi li richiede;
 * - le condizioni che la misura dichiara (per i Coloni contenti { step: "subsistence" | "happiness", current, value, done });
 * - { step: "measure", current, value, done } e, con forTurns, { step: "streak", streak, forTurns, done }.
 */

import { MEASURES } from "./measures/index.js";
import { isAvailable, producersOf, unlockedBy } from "../research/research.js";

/** Gli studi da completare per arrivare a `study`, compreso: i richiesti prima, senza quelli di base. */
function studyChain(data, study)
{
	const chain = [];
	const visit = (id) =>
	{
		if(chain.includes(id) || data.studies[id].startState === "completed")
		{
			return;
		}
		data.studies[id].requires.studies.forEach(visit);
		chain.push(id);
	};
	visit(study);
	return chain;
}

/** Come si sblocca una voce: true se è già sbloccata o sempre disponibile, altrimenti gli studi che la sbloccano. */
function unlockOf(state, data, kind, id)
{
	return isAvailable(state, data, kind, id) ? true : unlockedBy(data, kind, id);
}

/** Gli studi da cui si parte: quello chiesto, o lo studio che sblocca l'edificio o chi produce il materiale. */
function targetStudies(state, data, need)
{
	if(!need)
	{
		return [];
	}
	if(need.study)
	{
		return [need.study];
	}
	const unlocks = need.building
		? [unlockOf(state, data, "building", need.building)]
		: producersOf(data, need.material).map(({ kind, id }) => unlockOf(state, data, kind, id));
	if(unlocks.includes(true))
	{
		return [];
	}
	// Fra le strade possibili, quella con meno studi.
	const shortest = unlocks.flat().reduce((best, study) => (!best || studyChain(data, study).length < studyChain(data, best).length ? study : best), null);
	return shortest ? [shortest] : [];
}

/**
 * I requisiti da mostrare per un obiettivo (con i valori predefiniti), o null se non li mostra.
 * @param {number} current il valore attuale della misura; `streak` i turni consecutivi già fatti
 */
export function objectiveSteps(objective, state, data, { current, streak, met })
{
	if(!objective.showSteps)
	{
		return null;
	}
	const need = MEASURES[objective.measure].needs?.(objective.params);
	const studies = targetStudies(state, data, need).flatMap((study) => studyChain(data, study))
		.map((study) => ({ step: "study", study, done: state.studies.completed.includes(study) }));
	const conditions = MEASURES[objective.measure].conditions?.(state, objective.params) ?? [];
	const streakStep = objective.forTurns > 1 ? [{ step: "streak", streak, forTurns: objective.forTurns, done: streak >= objective.forTurns }] : [];
	return [...studies, ...conditions, { step: "measure", current, value: objective.value, done: met }, ...streakStep];
}
