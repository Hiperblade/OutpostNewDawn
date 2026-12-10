/**
 * Ciò che l'editor crea (missioni, obiettivi, eventi, campagne) e la scheda dove sta un errore del controllo del core.
 */

import { MEASURES } from "../../core/editor.js";

/** La misura di un obiettivo nuovo. */
const NEW_MEASURE = "buildings";

/** Le schede dell'editor di una missione, in ordine. */
export const TABS = ["general", "stages", "studies", "events", "environment", "map", "cargo"];

/** La scheda di ogni campo della missione; gli altri campi stanno in Generale. */
const TAB_OF_FIELD = {
	stages: "stages", always: "stages",
	missionEvents: "events", events: "events",
	environment: "environment",
	orbitSlots: "map",
	cargo: "cargo", cargoRules: "cargo",
	siteResources: "map", pointsOfInterest: "map",
	studies: "studies", excluded: "studies"
};

/** La scheda dove si corregge un errore "<dove>: <problema>", dal primo campo di "dove". */
export function tabOfError(error)
{
	const field = error.split(/[.:]/)[0];
	return TAB_OF_FIELD[field] ?? "general";
}

/** Il primo id libero fra `ids` a partire da `base`: base, base-2, base-3... (`separator` fra base e numero). */
export function freeId(base, ids, separator = "-")
{
	let id = base;
	for(let n = 2; ids.includes(id); n += 1)
	{
		id = `${base}${separator}${n}`;
	}
	return id;
}

/** Un obiettivo nuovo con la misura indicata e i suoi parametri predefiniti (gli obbligatori vuoti). */
export function newObjective(measure = NEW_MEASURE)
{
	const { params } = MEASURES[measure].defaults;
	return { measure, params: Object.fromEntries(Object.entries(params).filter(([, value]) => value !== null)) };
}

/** Una tappa nuova, con un obiettivo. */
export const newStage = () => ({ title: "", text: "", objectives: [newObjective()] });

/** Un evento della missione nuovo: da completare nel suo JSON. */
export const newEvent = () => ({ duration: [1, 1], trigger: { probability: 0.01 }, effects: [] });

/** Una campagna nuova, con un id libero fra quelli di `campaigns` (gli id delle campagne non hanno trattini). */
export const newCampaign = (campaigns) => ({ id: freeId("campaign", campaigns.map((each) => each.id), ""), title: "", missions: [] });

/** La missione su un altro pianeta, con il primo sito del pianeta. */
export const withPlanet = (mission, data, planet) => ({ ...mission, planet, site: data.planets.planets.find((each) => each.id === planet).sites[0] });

/** Una missione nuova che passa il controllo: il primo pianeta e il suo primo sito, una tappa con un obiettivo. */
export const newMission = (data, id) =>
	withPlanet({ id, title: "", presentation: "", cargo: {}, stages: [newStage()] }, data, data.planets.planets[0].id);

/** La copia di una missione con un altro id. */
export const duplicateMission = (mission, id) => ({ ...structuredClone(mission), id });
