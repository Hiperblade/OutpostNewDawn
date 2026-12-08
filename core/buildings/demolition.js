/**
 * La demolizione (docs/core/game.md, `demolish`): un cantiere si annulla subito e i materiali pagati si perdono;
 * un edificio lo demolisce una Ruspa, nel passo dei robot, e intanto non lavora. Non si demoliscono gli edifici
 * indistruttibili né il Modulo d'Atterraggio (sempre disponibile). La demolizione non restituisce materiali.
 */

/** Se una Ruspa sta già demolendo l'edificio. */
export const isBeingDemolished = (state, building) => state.robots.some((robot) => robot.demolish === building.id);

/** Il problema per demolire l'edificio, o null. */
export function demolitionProblem(state, data, building)
{
	const { indestructible, alwaysAvailable } = data.buildings[building.building];
	if(indestructible || alwaysAvailable)
	{
		return { reason: "indestructible", data: { id: building.id, item: building.building } };
	}
	if(isBeingDemolished(state, building))
	{
		return { reason: "alreadyDemolishing", data: { id: building.id, item: building.building } };
	}
	return null;
}

/** Toglie l'edificio, con tutte le sue parti: dopo demolitionProblem. */
export function removeBuilding(state, building)
{
	state.buildings.splice(state.buildings.indexOf(building), 1);
}
