/**
 * La ricerca (docs/core/research.md): stato degli studi, coda di ricerca, sblocchi e scoperte.
 * Lo stato sta in `state.studies` = { completed, queue, progress }: gli studi completati, la coda in ordine e i punti
 * già fatti di ogni studio cominciato, che restano anche se lo studio esce dalla coda.
 * Le rimozioni di edifici e ricette della missione arrivano con il loro ticket.
 */

import { OK } from "../map/placement.js";
import { removeStock } from "../colony/stock.js";

/** Dove ogni tipo di voce sta negli sblocchi di uno studio. */
const UNLOCK_LISTS = { building: "buildings", recipe: "recipes" };

/** L'unica coda di ricerca; la coda di produzione arriva con il suo ticket. */
export const RESEARCH_QUEUE = "research";

/** La categoria dei materiali che sono unità di ricerca (data/materials.json). */
export const RESEARCH_CATEGORY = "research";

/** Il costo per punto di uno studio: le unità di ricerca per ogni punto, mai vuoto (lo controlla il caricamento). */
const costOf = (data, study) => data.studies[study].costPerPoint;

/** Gli studi di inizio partita: completati quelli con `startState` "completed", coda vuota. */
export function initialStudies(data)
{
	return {
		completed: Object.keys(data.studies).filter((study) => data.studies[study].startState === "completed"),
		queue: [],
		progress: {}
	};
}

/**
 * Lo stato di uno studio: `completed`, `removed` (la missione lo esclude), `locked` (requisiti mancanti) o `available`.
 * Uno studio in coda è `available`.
 */
export function studyStatus(state, data, study)
{
	const { startState, requires } = data.studies[study];
	if(state.studies.completed.includes(study))
	{
		return "completed";
	}
	if(startState === "removed")
	{
		return "removed";
	}
	const ready = requires.studies.every((required) => state.studies.completed.includes(required))
		&& requires.discoveries.every((discovery) => state.discoveries.includes(discovery));
	return ready ? "available" : "locked";
}

/**
 * Se uno studio completato sblocca la voce.
 * @param {"building" | "recipe"} kind
 */
export function isUnlocked(state, data, kind, id)
{
	return state.studies.completed.some((study) => data.studies[study].unlocks[UNLOCK_LISTS[kind]].includes(id));
}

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

/**
 * Riordinare una coda: "ok" oppure i motivi `unknownQueue` e `invalidOrder` (l'ordine deve avere esattamente gli
 * studi della coda).
 */
export function checkReorder(state, queue, order)
{
	if(queue !== RESEARCH_QUEUE)
	{
		return { reason: "unknownQueue", data: { queue } };
	}
	const current = state.studies.queue;
	const same = Array.isArray(order) && order.length === current.length && new Set(order).size === order.length
		&& order.every((study) => current.includes(study));
	return same ? OK : { reason: "invalidOrder", data: { queue } };
}

/** Mette la coda nel nuovo ordine, già controllato da checkReorder. */
export function reorder(state, order)
{
	state.studies.queue = [...order];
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
		const affordable = Math.min(...Object.entries(costPerPoint).map(([unit, amount]) => Math.floor((state.stock[unit] ?? 0) / amount)));
		const gained = Math.min(points - done, affordable);
		advanced[study] = gained;
		if(gained > 0)
		{
			const cost = Object.fromEntries(Object.entries(costPerPoint).map(([unit, amount]) => [unit, amount * gained]));
			removeStock(state, cost);
			Object.entries(cost).forEach(([unit, amount]) => { used[unit] = (used[unit] ?? 0) + amount; });
		}
		state.studies.progress[study] = done + gained;
		if(done + gained >= points)
		{
			state.studies.completed.push(study);
			delete state.studies.progress[study];
			dequeue(state, study);
			addFact({ type: "studyCompleted", study });
		}
	}
	return { advanced, used };
}

/**
 * Gli studi come li vede il giocatore, nell'ordine dei dati: { id, status, progress, points, costPerPoint, advance,
 * turnsLeft }. `status` è quello di studyStatus, ma "queued" per uno studio in coda; `advance` sono i punti fatti nel
 * turno di `report` (il turno previsto) e `turnsLeft` i turni stimati a quel ritmo, null se lo studio non avanza.
 */
export function studiesProgress(state, data, report)
{
	const advanced = report.research?.advanced ?? {};
	return Object.entries(data.studies).map(([id, study]) =>
	{
		const progress = state.studies.progress[id] ?? 0;
		const advance = advanced[id] ?? 0;
		return {
			id,
			status: state.studies.queue.includes(id) ? "queued" : studyStatus(state, data, id),
			progress,
			points: study.points,
			costPerPoint: costOf(data, id),
			advance,
			turnsLeft: advance > 0 ? Math.ceil((study.points - progress) / advance) : null
		};
	});
}
