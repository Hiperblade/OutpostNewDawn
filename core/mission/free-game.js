/**
 * La partita libera (docs/core/mission.md, "Partita libera"): una missione costruita dalle scelte del giocatore.
 * Gli obiettivi finali sono le preimpostazioni di data/objectives.json, tutti sempre attivi: ne basta uno per vincere,
 * senza nessuno la partita non si vince mai. Niente tappe, niente presentazione, niente limite di turni.
 */

/** L'id della missione della partita libera. */
export const FREE_GAME = "free";

/**
 * @param {{ planet: string, site: string, objectives: string[], events: boolean }} choices
 *   `objectives`: gli id delle preimpostazioni; `events`: gli eventi standard tutti accesi o tutti spenti
 * @param {object} data i dati, per le preimpostazioni e le categorie del carico
 * @returns {object} la missione; il carico scelto si passa a createGame
 */
export function freeGameMission(data, { planet, site, objectives = [], events = true })
{
	const unknown = objectives.filter((id) => !(id in data.objectives));
	if(unknown.length > 0)
	{
		throw new Error(`obiettivi finali sconosciuti: ${unknown.join(", ")}`);
	}
	return {
		id: FREE_GAME,
		planet,
		site,
		always: objectives.map((id) => structuredClone(data.objectives[id])),
		events,
		cargo: {},
		cargoRules: Object.fromEntries(Object.keys(data.cargo).map((category) => [category, { choosable: true }]))
	};
}
