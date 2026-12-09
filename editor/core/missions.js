/**
 * Le missioni nuove e duplicate dell'editor, e la scheda dove sta un errore del controllo del core.
 */

/** Le schede dell'editor di una missione, in ordine. */
export const TABS = ["general", "stages", "studies", "events", "environment", "map", "cargo"];

/** La scheda di ogni campo della missione; gli altri campi stanno in Generale. */
const TAB_OF_FIELD = {
	stages: "stages", always: "stages",
	missionEvents: "events", events: "events",
	environment: "environment",
	orbitSlots: "map",
	cargo: "cargo", choosableCargo: "cargo",
	studies: "studies", excluded: "studies"
};

/** La scheda dove si corregge un errore "<dove>: <problema>", dal primo campo di "dove". */
export function tabOfError(error)
{
	const field = error.split(/[.:]/)[0];
	return TAB_OF_FIELD[field] ?? "general";
}

/** Il primo id libero fra `ids` a partire da `base`: base, base-2, base-3... */
export function freeId(base, ids)
{
	let id = base;
	for(let n = 2; ids.includes(id); n += 1)
	{
		id = `${base}-${n}`;
	}
	return id;
}

/** Una missione nuova che passa il controllo: il primo pianeta e il suo primo sito, una tappa con un obiettivo. */
export function newMission(data, id)
{
	const [planet] = data.planets.planets;
	return {
		id,
		title: "",
		presentation: "",
		planet: planet.id,
		site: planet.sites[0],
		cargo: {},
		stages: [{ title: "", text: "", objectives: [{ measure: "buildings", params: { state: "built" }, value: 1 }] }]
	};
}

/** La copia di una missione con un altro id. */
export const duplicateMission = (mission, id) => ({ ...structuredClone(mission), id });
