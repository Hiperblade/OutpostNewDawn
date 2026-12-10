/**
 * La missione (docs/core/mission.md, "Regole della missione"): il solo modulo che legge il file della missione campo
 * per campo. Risponde alle domande sulle tappe, sugli obiettivi in gioco e sul limite di turni, e controlla il file.
 *
 * Un obiettivo si riconosce dalla sua posizione: "<tappa>.<indice>" per quelli di una tappa, "always.<indice>" per
 * quelli sempre attivi, "turnLimit" per il limite di turni tradotto in condizione di sconfitta.
 */

import { checkMissionMap } from "./mission-map.js";
import { MEASURES, checkMeasure } from "./measures/index.js";
import { SCHEMAS, REQUIRED, checkSchema, checkRequired } from "../data/schema.js";
import { checkEvent, checkEnvironment } from "../events/validate.js";
import { checkOrbitSlots } from "../orbit/validate.js";
import { eventsOf } from "../events/events.js";
import { START_STATES } from "../research/research.js";

/** L'id di una missione: parole minuscole separate da trattini. */
const MISSION_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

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
	checkGeneral(mission, data, report);
	checkStudies(mission, data, report);
	checkMissionMap(mission, data, report);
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
		report("events", "gli eventi standard sono tutti accesi (true) o tutti spenti (false)");
	}
	checkEnvironment("environment", mission.environment, data, report);
	checkOrbitSlots("orbitSlots", mission.orbitSlots, data, report);
	const events = eventsOf(data, mission);
	for(const [id, event] of Object.entries(mission.missionEvents ?? {}))
	{
		const where = `missionEvents.${id}`;
		const before = errors.length;
		checkSchema(where, event, SCHEMAS.events, report);
		checkRequired(where, event, REQUIRED.events, report);
		if(errors.length === before)
		{
			checkEvent(where, event, data, events, report);
		}
	}
	return errors;
}

/** Se il sito è di quel pianeta (e il pianeta esiste). */
export const isSiteOf = (data, planet, site) => data.planets.planets.find((each) => each.id === planet)?.sites.includes(site) ?? false;

/** Id, testi, pianeta e sito (che deve essere del pianeta), carico (edifici o materiali, quantità intere). */
function checkGeneral(mission, data, report)
{
	if(typeof mission.id !== "string" || !MISSION_ID.test(mission.id))
	{
		report("id", `"${mission.id}" non è un id: parole minuscole separate da trattini`);
	}
	for(const field of ["title", "presentation"])
	{
		if(mission[field] !== undefined && typeof mission[field] !== "string")
		{
			report(field, "è un testo");
		}
	}
	const planet = data.planets.planets.find((each) => each.id === mission.planet);
	if(!planet)
	{
		report("planet", `il pianeta "${mission.planet}" non esiste`);
	}
	else if(!isSiteOf(data, mission.planet, mission.site))
	{
		report("site", `il sito "${mission.site}" non è del pianeta "${mission.planet}"`);
	}
	for(const [item, amount] of Object.entries(mission.cargo ?? {}))
	{
		if(!(item in data.buildings) && !(item in data.materials))
		{
			report(`cargo.${item}`, `"${item}" non è un edificio né un materiale`);
		}
		else if(!(Number.isInteger(amount) && amount >= 0))
		{
			report(`cargo.${item}`, `${amount} non è una quantità`);
		}
	}
}

/** Lo stato iniziale degli studi (studi esistenti, stati conosciuti) e gli edifici e le ricette rimossi. */
function checkStudies(mission, data, report)
{
	for(const [study, startState] of Object.entries(mission.studies ?? {}))
	{
		if(!(study in data.studies))
		{
			report(`studies.${study}`, `lo studio "${study}" non esiste`);
		}
		else if(!START_STATES.includes(startState))
		{
			report(`studies.${study}`, `"${startState}" non è uno stato iniziale (${START_STATES.join(", ")})`);
		}
	}
	for(const [list, kind] of [["buildings", "un edificio"], ["recipes", "una ricetta"]])
	{
		(mission.excluded?.[list] ?? []).filter((id) => !(id in data[list]))
			.forEach((id) => report(`excluded.${list}`, `"${id}" non è ${kind}`));
	}
}

function checkObjective(where, objective, data, report)
{
	checkMeasure(where, objective, data, report);
	if(objective.forTurns !== undefined && !(Number.isInteger(objective.forTurns) && objective.forTurns > 0))
	{
		report(where, `forTurns ${objective.forTurns} non è un numero di turni`);
	}
	if(objective.outcome !== undefined && !OUTCOMES.includes(objective.outcome))
	{
		report(where, `l'esito "${objective.outcome}" non esiste`);
	}
}
