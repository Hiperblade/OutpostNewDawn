/**
 * La ricerca (docs/core/research.md). Per ora sblocchi e scoperte: gli studi completati a inizio partita
 * li mette la Partita, la coda di ricerca e le rimozioni della missione arrivano con i loro ticket.
 */

/** Dove ogni tipo di voce sta negli sblocchi di uno studio. */
const UNLOCK_LISTS = { building: "buildings", recipe: "recipes" };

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
