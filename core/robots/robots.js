/**
 * I robot di cantiere (docs/core/map.md, "core/robots"). Per ora solo la Ruspa, e solo per spianare:
 * demolizione, unità di controllo, Rimesse e gli altri robot arrivano con il ticket dei robot.
 *
 * Un robot al lavoro sta in `state.robots` come { type, x, y, layer }; quelli liberi sono le scorte
 * del suo tipo meno quelli al lavoro.
 */

import { OK, freeTileProblem, occupiedTiles, landingProblem } from "../map/placement.js";
import { LEVELING } from "../map/site-generator.js";
import { tileIndex } from "../map/tiles.js";

/** I robot che si sanno già usare. */
const WORKING_ROBOTS = ["dozer"];

/** Se `item` è un robot di cantiere (un materiale della categoria robot). */
export function isRobot(data, item)
{
	return data.materials[item]?.category === "robot";
}

/** Quanti robot di quel tipo sono liberi. */
export function availableRobots(state, type)
{
	return (state.stock[type] ?? 0) - state.robots.filter((robot) => robot.type === type).length;
}

/** "ok" oppure { reason, data }: dove si può mettere un robot. */
export function checkRobot(state, data, item, tile, layer)
{
	if(!WORKING_ROBOTS.includes(item))
	{
		return { reason: "notAvailable", data: { item } };
	}
	const notLanded = landingProblem(state, data, item);
	if(notLanded)
	{
		return notLanded;
	}
	if(availableRobots(state, item) <= 0)
	{
		return { reason: "noRobots", data: { item } };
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
	return OK;
}

/** L'anteprima di un robot: la sua sola casella, con il problema o null. */
export function previewRobot(state, data, item, tile, layer)
{
	const problem = checkRobot(state, data, item, tile, layer);
	return [{ x: tile.x, y: tile.y, layer, problem: problem === OK ? null : problem }];
}

/** Mette al lavoro un robot: dopo checkRobot. */
export function placeRobot(state, data, item, tile, layer)
{
	state.robots.push({ type: item, x: tile.x, y: tile.y, layer });
}

/** Passo del turno: ogni Ruspa toglie un punto di spianatura; a 0 la casella è spianata e la Ruspa torna libera. */
export function robotsStep(state, context)
{
	const { size, layers } = state.site;
	for(const robot of state.robots.filter((each) => each.type === "dozer"))
	{
		const index = tileIndex(size, robot.x, robot.y);
		layers[robot.layer][index] = Math.max(LEVELING.levelled, layers[robot.layer][index] - 1);
		if(layers[robot.layer][index] === LEVELING.levelled)
		{
			state.robots.splice(state.robots.indexOf(robot), 1);
			context.report.facts.push({ type: "tileLevelled", x: robot.x, y: robot.y, layer: robot.layer });
		}
	}
}
