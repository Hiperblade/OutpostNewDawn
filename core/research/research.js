/**
 * La ricerca (docs/core/research.md): stato degli studi, coda di ricerca, sblocchi e scoperte.
 * Lo stato sta in `state.studies` = { completed, removed, excluded, queue, progress }: gli studi completati e
 * rimossi, gli edifici e le ricette rimossi dalla missione `{ buildings, recipes }`, la coda in ordine e i punti già
 * fatti di ogni studio cominciato, che restano anche se lo studio esce dalla coda.
 */

import { OK } from "../map/placement.js";
import { payPoints, addAmounts } from "../production/queues.js";
import { missingFor } from "../production/facilities.js";

/** Dove ogni tipo di voce sta negli sblocchi di uno studio. */
const UNLOCK_LISTS = { building: "buildings", recipe: "recipes" };

/** La categoria dei materiali che sono unità di ricerca (data/materials.json). */
export const RESEARCH_CATEGORY = "research";

/** Il costo per punto di uno studio: le unità di ricerca per ogni punto, mai vuoto (lo controlla il caricamento). */
const costOf = (data, study) => data.studies[study].costPerPoint;

/** Gli stati iniziali che la missione può dare a uno studio (`mission.studies`). */
export const START_STATES = ["completed", "available", "removed"];

/** Lo stato iniziale di uno studio: quello della missione, altrimenti quello dei dati, altrimenti disponibile. */
const startStateOf = (data, mission, study) => mission.studies?.[study] ?? data.studies[study].startState ?? "available";

/**
 * Gli studi di inizio partita: completati e rimossi secondo lo stato iniziale (la missione prima dei dati), gli
 * edifici e le ricette che la missione rimuove, coda vuota.
 */
export function initialStudies(data, mission)
{
	const inState = (startState) => Object.keys(data.studies).filter((study) => startStateOf(data, mission, study) === startState);
	return {
		completed: inState("completed"),
		removed: inState("removed"),
		excluded: { buildings: [...mission.excluded?.buildings ?? []], recipes: [...mission.excluded?.recipes ?? []] },
		queue: [],
		progress: {}
	};
}

/**
 * Lo stato di partenza di ogni studio per la missione, per l'editor: `completed`, `available`, `removed`, oppure
 * `unreachable` se richiede, anche attraverso altri studi, uno studio rimosso.
 * @returns {Record<string, "completed" | "available" | "removed" | "unreachable">}
 */
export function startStatuses(data, mission)
{
	const statuses = {};
	const statusOf = (study) =>
	{
		if(!(study in statuses))
		{
			const start = startStateOf(data, mission, study);
			const blocked = start === "available" && data.studies[study].requires.studies.some((required) => ["removed", "unreachable"].includes(statusOf(required)));
			statuses[study] = blocked ? "unreachable" : start;
		}
		return statuses[study];
	};
	Object.keys(data.studies).forEach(statusOf);
	return statuses;
}

/**
 * Lo stato di uno studio: `completed`, `removed` (la missione lo esclude), `locked` (requisiti mancanti) o `available`.
 * Uno studio in coda è `available`.
 */
export function studyStatus(state, data, study)
{
	const { requires } = data.studies[study];
	if(state.studies.completed.includes(study))
	{
		return "completed";
	}
	if(state.studies.removed.includes(study))
	{
		return "removed";
	}
	const ready = requires.studies.every((required) => state.studies.completed.includes(required))
		&& requires.discoveries.every((discovery) => state.discoveries.includes(discovery));
	return ready ? "available" : "locked";
}

/** Se la missione ha rimosso la voce. @param {"building" | "recipe"} kind */
const isExcluded = (state, kind, id) => state.studies.excluded[UNLOCK_LISTS[kind]].includes(id);

/**
 * Se uno studio completato sblocca la voce, e la missione non l'ha rimossa.
 * @param {"building" | "recipe"} kind
 */
export function isUnlocked(state, data, kind, id)
{
	return !isExcluded(state, kind, id) && state.studies.completed.some((study) => data.studies[study].unlocks[UNLOCK_LISTS[kind]].includes(id));
}

/**
 * Se la voce si può costruire o produrre: sempre disponibile (solo gli edifici) o sbloccata; mai se la missione l'ha
 * rimossa. @param {"building" | "recipe"} kind
 */
export function isAvailable(state, data, kind, id)
{
	return !isExcluded(state, kind, id) && ((kind === "building" && data.buildings[id].alwaysAvailable) || isUnlocked(state, data, kind, id));
}

/** Gli edifici e le ricette che producono il materiale, nell'ordine dei dati. @returns {{ kind: "building" | "recipe", id: string }[]} */
export const producersOf = (data, material) => [
	...Object.keys(data.buildings).filter((id) => data.buildings[id].operation?.production?.[material]).map((id) => ({ kind: "building", id })),
	...Object.keys(data.recipes).filter((id) => data.recipes[id].result[material]).map((id) => ({ kind: "recipe", id }))
];

/** Gli studi che sbloccano la voce, nell'ordine dei dati. @param {"building" | "recipe"} kind */
export const unlockedBy = (data, kind, id) => Object.keys(data.studies).filter((study) => data.studies[study].unlocks[UNLOCK_LISTS[kind]].includes(id));

/**
 * Registra una scoperta, se non c'è già.
 * @returns {boolean} se la scoperta è nuova
 */
export function addDiscovery(state, id)
{
	if(state.discoveries.includes(id))
	{
		return false;
	}
	state.discoveries.push(id);
	return true;
}

/** Mettere uno studio in coda: "ok" oppure i motivi `unknownStudy`, `studyNotAvailable`, `alreadyQueued`. */
export function checkEnqueue(state, data, study)
{
	if(!(study in data.studies))
	{
		return { reason: "unknownStudy", data: { study } };
	}
	if(studyStatus(state, data, study) !== "available")
	{
		return { reason: "studyNotAvailable", data: { study } };
	}
	return state.studies.queue.includes(study) ? { reason: "alreadyQueued", data: { study } } : OK;
}

/** Mette uno studio in fondo alla coda. */
export function enqueue(state, study)
{
	state.studies.queue.push(study);
}

/** Togliere uno studio dalla coda: "ok" oppure il motivo `notQueued`. */
export const checkDequeue = (state, study) => (state.studies.queue.includes(study) ? OK : { reason: "notQueued", data: { study } });

/** Toglie uno studio dalla coda; i punti fatti restano. */
export function dequeue(state, study)
{
	state.studies.queue = state.studies.queue.filter((each) => each !== study);
}

/** Le unità che chiedono gli studi in coda: i laboratori che le producono non stanno a riposo. */
export function researchDemand(state, data)
{
	return new Set(state.studies.queue.flatMap((study) => Object.keys(costOf(data, study))));
}

/**
 * L'avanzamento della coda, con le unità in magazzino (quelle prodotte nel turno): ogni studio, in ordine, avanza di
 * tanti punti quante volte paga il costo per punto, senza limite per turno, fino ai suoi punti. Uno studio finito
 * diventa completato ed esce dalla coda (fatto `studyCompleted`); le unità avanzate passano a quelli dopo.
 * @param {(fact: object) => void} addFact
 * @returns {{ advanced: Record<string, number>, used: Record<string, number> }} i punti fatti da ogni studio in coda
 *   e le unità usate
 */
export function advanceResearch(state, data, addFact)
{
	const advanced = {};
	const used = {};
	for(const study of [...state.studies.queue])
	{
		const { points } = data.studies[study];
		const costPerPoint = costOf(data, study);
		const done = state.studies.progress[study] ?? 0;
		const { gained, cost } = payPoints(state, costPerPoint, points - done);
		advanced[study] = gained;
		addAmounts(used, cost);
		state.studies.progress[study] = done + gained;
		if(done + gained >= points)
		{
			completeStudy(state, study);
			addFact({ type: "studyCompleted", study });
		}
	}
	return { advanced, used };
}

/** Completa uno studio: esce dalla coda e perde l'avanzamento. Uno già completato resta com'è. */
export function completeStudy(state, study)
{
	if(state.studies.completed.includes(study))
	{
		return;
	}
	state.studies.completed.push(study);
	delete state.studies.progress[study];
	dequeue(state, study);
}

/**
 * Gli studi come li vede il giocatore, nell'ordine dei dati: { id, status, progress, points, costPerPoint, advance,
 * turnsLeft, missing }. `status` è quello di studyStatus, ma "queued" per uno studio in coda; `advance` sono i punti fatti
 * nel turno di `report` (il turno previsto) e `turnsLeft` i turni stimati a quel ritmo, null se lo studio non avanza;
 * `missing` i laboratori che mancano (missingFor), solo per gli studi disponibili o in coda.
 */
export function studiesProgress(state, data, report)
{
	const advanced = report.research?.advanced ?? {};
	const missing = missingFor(state, data, RESEARCH_CATEGORY);
	return Object.entries(data.studies).map(([id, study]) =>
	{
		const progress = state.studies.progress[id] ?? 0;
		const advance = advanced[id] ?? 0;
		const status = state.studies.queue.includes(id) ? "queued" : studyStatus(state, data, id);
		return {
			id,
			status,
			progress,
			points: study.points,
			costPerPoint: costOf(data, id),
			advance,
			turnsLeft: advance > 0 ? Math.ceil((study.points - progress) / advance) : null,
			// Che cosa manca conta solo per ciò che si può studiare.
			missing: status === "available" || status === "queued" ? missing(costOf(data, id)) : []
		};
	});
}
