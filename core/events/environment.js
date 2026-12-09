/**
 * I modificatori ambientali (docs/core/events.md, "Modificatori ambientali"): sei valori da 0 a 100, 50 è normale.
 * Il tipo di pianeta dà i valori di partenza; pianeta, sito e missione possono cambiarli (campo `environment`); gli
 * eventi in corso li cambiano per la loro durata. Il fattore valore / 50 agisce su abbondanza, probabilità degli eventi
 * e produzione degli edifici con `environment`.
 */

const NORMAL = 50;

/** I modificatori di partenza di una missione: tipo di pianeta, pianeta, sito e missione, uno sopra l'altro. */
export function baseEnvironment(data, mission)
{
	const planet = data.planets.planets.find(({ id }) => id === mission.planet);
	return {
		...data.planets.planetTypes[planet.type].environment,
		...planet.environment,
		...data.sites[mission.site].environment,
		...mission.environment
	};
}

const clamp = (value) => Math.max(0, Math.min(100, value));

/**
 * Il valore di un modificatore adesso: quello di partenza (`state.environment`) cambiato dagli eventi in corso, in
 * ordine di partenza; `value` lo sostituisce, `change` gli somma, e il risultato resta fra 0 e 100.
 */
export function environment(state, modifier)
{
	return state.events.active
		.flatMap((event) => event.environment ?? [])
		.filter((change) => change.modifier === modifier)
		.reduce((value, change) => clamp(change.value ?? value + change.change), state.environment[modifier]);
}

/** Il fattore di un modificatore: valore / 50. */
export const environmentFactor = (state, modifier) => environment(state, modifier) / NORMAL;

/** Il fattore della produzione di un edificio: quello del suo modificatore, o 1 se non ne ha. */
export function productionFactor(state, data, item)
{
	const modifier = data.buildings[item].operation?.environment;
	return modifier ? environmentFactor(state, modifier) : 1;
}
