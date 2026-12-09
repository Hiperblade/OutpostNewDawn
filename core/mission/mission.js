/**
 * La missione (docs/core/mission.md, "Regole della missione"): il solo modulo che legge il file della missione campo
 * per campo. Risponde alle domande sulle tappe, sugli obiettivi in gioco e sul limite di turni, e controlla il file.
 *
 * Un obiettivo si riconosce dalla sua posizione: "<tappa>.<indice>" per quelli di una tappa, "always.<indice>" per
 * quelli sempre attivi, "turnLimit" per il limite di turni tradotto in condizione di sconfitta.
 */

import { MEASURES } from "./measures/index.js";

export const COMPARES = ["atLeast", "atMost"];
export const OUTCOMES = ["none", "victory", "defeat"];

/** La chiave del limite di turni fra gli obiettivi. */
export const TURN_LIMIT = "turnLimit";

/** Un obiettivo con i valori predefiniti al posto di quelli che mancano. */
export function withDefaults(objective)
{
	const { defaults } = MEASURES[objective.measure];
	return {
		measure: objective.measure,
		params: { ...defaults.params, ...objective.params },
		compare: objective.compare ?? "atLeast",
		value: objective.value ?? defaults.value,
		forTurns: objective.forTurns ?? 1,
		outcome: objective.outcome ?? "none",
		showSteps: objective.showSteps ?? false
	};
}

/** La chiave di un obiettivo: "<tappa>.<indice>", oppure "always.<indice>" per quelli sempre attivi (`stage` null). */
const objectiveKey = (stage, index) => `${stage ?? "always"}.${index}`;

/** Gli obiettivi di una tappa (null: quelli sempre attivi) con chiave e valori predefiniti. */
const keyedObjectives = (objectives, stage) => objectives.map((objective, i) => ({ key: objectiveKey(stage, i), stage, ...withDefaults(objective) }));

/** Le tappe della missione. */
const stagesOf = (mission) => mission.stages ?? [];

/** La tappa in corso, { index, count, title, text }, o null se sono finite o la colonia prosegue dopo la vittoria. */
export function currentStage(mission, state)
{
	const stages = stagesOf(mission);
	const index = state.outcome.stage;
	if(state.outcome.continued || index >= stages.length)
	{
		return null;
	}
	const { title, text } = stages[index];
	return { index, count: stages.length, title, text };
}

/**
 * Gli obiettivi in gioco, con i valori predefiniti: quelli della tappa in corso, quelli sempre attivi e il limite di
 * turni. Dopo la vittoria, se la colonia prosegue, nessuno.
 * @returns {{ key: string, stage: number | null, ...objective }[]}
 */
export function activeObjectives(mission, state)
{
	if(state.outcome.continued)
	{
		return [];
	}
	const stage = currentStage(mission, state);
	const inStage = stage ? keyedObjectives(stagesOf(mission)[stage.index].objectives, stage.index) : [];
	const always = keyedObjectives(mission.always ?? [], null);
	// Il limite di turni N: se alla fine del turno N la partita non è vinta, è persa.
	const limit = mission.turnLimit ? [{ key: TURN_LIMIT, stage: null, ...withDefaults({ measure: "turn", value: mission.turnLimit, outcome: "defeat" }) }] : [];
	return [...inStage, ...always, ...limit];
}

/** I turni rimasti prima del limite, o null se non c'è limite o la colonia prosegue dopo la vittoria. */
export function turnsLeft(mission, state)
{
	return mission.turnLimit && !state.outcome.continued ? Math.max(0, mission.turnLimit - state.turn) : null;
}

/** Se la tappa ha raggiunto tutti i suoi obiettivi con esito "niente". */
export function isStageComplete(mission, state, stage)
{
	return keyedObjectives(stagesOf(mission)[stage].objectives, stage)
		.filter((objective) => objective.outcome === "none")
		.every((objective) => state.outcome.reached.includes(objective.key));
}

/** Se la missione ha finito le tappe. */
export const allStagesDone = (mission, state) => state.outcome.stage >= stagesOf(mission).length;

/**
 * Il controllo del file della missione (lo usa anche l'editor): l'elenco degli errori, vuoto se va tutto bene.
 * Ogni errore dice dove sta e cosa non va.
 */
export function validateMission(mission, data)
{
	const errors = [];
	const report = (where, problem) => errors.push(`${where}: ${problem}`);
	if(mission.turnLimit !== undefined && !(Number.isInteger(mission.turnLimit) && mission.turnLimit > 0))
	{
		report("turnLimit", `${mission.turnLimit} non è un numero di turni`);
	}
	stagesOf(mission).forEach((stage, index) =>
	{
		if(typeof stage.title !== "string" || typeof stage.text !== "string")
		{
			report(`stages.${index}`, "una tappa ha un titolo e un testo");
		}
		const objectives = Array.isArray(stage.objectives) ? stage.objectives : [];
		// Una tappa si completa con i suoi obiettivi senza esito: senza, si chiuderebbe da sola al primo turno.
		if(!objectives.some((objective) => (objective.outcome ?? "none") === "none"))
		{
			report(`stages.${index}`, "una tappa ha almeno un obiettivo senza esito");
		}
		objectives.forEach((objective, i) => checkObjective(`stages.${index}.objectives.${i}`, objective, data, report));
	});
	(mission.always ?? []).forEach((objective, i) => checkObjective(`always.${i}`, objective, data, report));
	(mission.choosableCargo ?? []).filter((category) => !(category in data.cargo))
		.forEach((category) => report("choosableCargo", `la categoria del carico "${category}" non esiste`));
	if(mission.events !== undefined && typeof mission.events !== "boolean")
	{
		report("events", "gli eventi sono tutti accesi (true) o tutti spenti (false)");
	}
	return errors;
}

function checkObjective(where, objective, data, report)
{
	const measure = MEASURES[objective.measure];
	if(!measure)
	{
		report(where, `la misura "${objective.measure}" non esiste`);
		return;
	}
	Object.entries(measure.defaults.params).filter(([param, value]) => value === null && objective.params?.[param] === undefined)
		.forEach(([param]) => report(where, `manca il parametro "${param}"`));
	for(const [param, value] of Object.entries(objective.params ?? {}))
	{
		const kind = measure.kinds[param];
		if(kind === undefined)
		{
			report(where, `la misura "${objective.measure}" non ha il parametro "${param}"`);
		}
		else if(Array.isArray(kind) ? !kind.includes(value) : kind === "share" ? !(value >= 0 && value <= 1) : !(value in data[kind]))
		{
			report(where, `"${value}" non va bene per "${param}"`);
		}
	}
	if(objective.compare !== undefined && !COMPARES.includes(objective.compare))
	{
		report(where, `il confronto "${objective.compare}" non esiste`);
	}
	if(objective.value !== undefined && typeof objective.value !== "number")
	{
		report(where, `il valore "${objective.value}" non è un numero`);
	}
	if(objective.forTurns !== undefined && !(Number.isInteger(objective.forTurns) && objective.forTurns > 0))
	{
		report(where, `forTurns ${objective.forTurns} non è un numero di turni`);
	}
	if(objective.outcome !== undefined && !OUTCOMES.includes(objective.outcome))
	{
		report(where, `l'esito "${objective.outcome}" non esiste`);
	}
}
