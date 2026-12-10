/**
 * La Ruspa: su una casella non spianata toglie un punto di spianatura a turno e a 0 torna libera (fatto
 * `tileLevelled`); su un edificio lo demolisce nel passo dei robot (fatto `buildingDemolished`) e torna libera,
 * su un cantiere lo annulla subito.
 */

import { freeTileProblem, occupiedTiles, buildingAt } from "../map/placement.js";
import { LEVELING } from "../map/site-generator.js";
import { tileIndex } from "../map/tiles.js";
import { demolitionProblem, removeBuilding } from "../buildings/demolition.js";

export function check(state, data, tile, layer)
{
	const building = buildingAt(state, data, tile, layer);
	if(building)
	{
		return demolitionProblem(state, data, building);
	}
	const where = { x: tile.x, y: tile.y, layer };
	const problem = freeTileProblem(state, occupiedTiles(state, data), where);
	if(problem)
	{
		return problem;
	}
	if(state.site.layers[layer][tileIndex(state.site.size, tile.x, tile.y)] === LEVELING.levelled)
	{
		return { reason: "alreadyLevelled", data: where };
	}
	return null;
}

/** Su un cantiere la Ruspa non serve: si annulla subito, anche senza Ruspe libere né unità di controllo. */
export const needsNoRobot = (state, data, tile, layer) => Boolean(buildingAt(state, data, tile, layer)?.construction);

export function place(state, data, tile, layer)
{
	const building = buildingAt(state, data, tile, layer);
	if(building?.construction)
	{
		removeBuilding(state, building);
	}
	else
	{
		state.robots.push({ type: "dozer", x: tile.x, y: tile.y, layer, ...(building ? { demolish: building.id } : {}) });
	}
}

/** Che cosa fa: spiana o demolisce. */
export const taskOf = (robot) => (robot.demolish ? "demolish" : "level");

/** @returns se ha finito */
export function work(state, data, robot, { addFact })
{
	if(robot.demolish)
	{
		const building = state.buildings.find((each) => each.id === robot.demolish);
		if(building)
		{
			removeBuilding(state, building);
			addFact({ type: "buildingDemolished", building: building.id, item: building.building });
		}
		return true;
	}
	const { size, layers } = state.site;
	const index = tileIndex(size, robot.x, robot.y);
	layers[robot.layer][index] = Math.max(LEVELING.levelled, layers[robot.layer][index] - 1);
	if(layers[robot.layer][index] !== LEVELING.levelled)
	{
		return false;
	}
	addFact({ type: "tileLevelled", x: robot.x, y: robot.y, layer: robot.layer });
	return true;
}
