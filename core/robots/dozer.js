/**
 * La Ruspa: su una casella non spianata toglie un punto di spianatura a turno e a 0 torna libera (fatto
 * `tileLevelled`); su un edificio lo demolisce nel passo dei robot (fatto `buildingDemolished`) e torna libera,
 * su un cantiere lo annulla subito; sulle Macerie le toglie nel passo dei robot e spiana la casella (fatto
 * `debrisCleared`).
 */

import { freeTileProblem, occupiedTiles, buildingAt } from "../map/placement.js";
import { LEVELING } from "../map/site-generator.js";
import { tileIndex } from "../map/tiles.js";
import { demolitionProblem, removeBuilding } from "../buildings/demolition.js";
import { debrisAt, clearDebris, clearingProblem } from "../map/debris.js";

export function check(state, data, tile, layer)
{
	const building = buildingAt(state, data, tile, layer);
	if(building)
	{
		return demolitionProblem(state, data, building);
	}
	if(debrisAt(state, tile, layer))
	{
		return clearingProblem(state, tile, layer);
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
		const task = building ? { demolish: building.id } : debrisAt(state, tile, layer) ? { clearsDebris: true } : {};
		state.robots.push({ type: "dozer", x: tile.x, y: tile.y, layer, ...task });
	}
}

/** Che cosa fa: spiana o demolisce. */
export const taskOf = (robot) => (robot.demolish || robot.clearsDebris ? "demolish" : "level");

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
	if(robot.clearsDebris)
	{
		// Le Macerie possono essere sparite nel frattempo (un cratere): allora la Ruspa non tocca la casella.
		const debris = debrisAt(state, robot, robot.layer);
		if(debris)
		{
			clearDebris(state, (each) => each === debris);
			layers[robot.layer][index] = LEVELING.levelled;
			addFact({ type: "debrisCleared", x: robot.x, y: robot.y, layer: robot.layer, item: debris.building });
		}
		return true;
	}
	layers[robot.layer][index] = Math.max(LEVELING.levelled, layers[robot.layer][index] - 1);
	if(layers[robot.layer][index] !== LEVELING.levelled)
	{
		return false;
	}
	addFact({ type: "tileLevelled", x: robot.x, y: robot.y, layer: robot.layer });
	return true;
}
