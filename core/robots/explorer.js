/**
 * Il Robot Esploratore (GLOSSARY.md): si manda su un punto di interesse non esplorato. Parte dall'Headquarter
 * collegato più vicino e viaggia in linea retta, 2 caselle a turno (una casella impervia o inaccessibile ne vale 2);
 * resta `EXPLORING_TURNS` turni sul punto di interesse e torna per la stessa strada. Al rientro il punto è esplorato
 * e la colonia riceve il suo contenuto (fatto `pointExplored`); l'Esploratore torna libero.
 *
 * Al lavoro è { type, x, y, layer, path, position, phase, turns }: x e y sono il punto di interesse, `path` le caselle
 * dall'Headquarter al punto, `position` l'indice della casella dove si trova, `phase` "going", "exploring" o "returning".
 */

import { completeStudy } from "../research/research.js";
import { LAYERS, morphology } from "../map/site-generator.js";
import { networkOf } from "../map/network.js";
import { tileIndex } from "../map/tiles.js";
import { pointOfInterestAt, isExplored, explore } from "../map/points-of-interest.js";

/** I turni passati sul punto di interesse. */
const EXPLORING_TURNS = 3;

/** I punti di viaggio di un turno. */
const SPEED = 2;

/** Gli Headquarter completati e collegati. */
function headquarters(state, data)
{
	const network = networkOf(state, data);
	return state.buildings.filter((building) => !building.construction && data.buildings[building.building].network?.headquarter
		&& network[building.id]?.connected);
}

/** Le caselle in linea retta da `from` a `to`, estremi compresi. */
function straightPath(from, to)
{
	const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
	return Array.from({ length: steps + 1 }, (_, i) => ({
		x: from.x + Math.round((to.x - from.x) * i / Math.max(steps, 1)),
		y: from.y + Math.round((to.y - from.y) * i / Math.max(steps, 1))
	}));
}

/** La distanza in caselle, contando le diagonali come un passo. */
const tileDistance = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export function check(state, data, tile, layer)
{
	const where = { x: tile.x, y: tile.y, layer };
	if(layer !== LAYERS[0])
	{
		return { reason: "wrongLayer", data: { item: "explorer", layer: LAYERS[0] } };
	}
	if(!pointOfInterestAt(state, tile))
	{
		return { reason: "noPointOfInterest", data: where };
	}
	if(isExplored(state, tile) || state.robots.some((robot) => robot.type === "explorer" && robot.x === tile.x && robot.y === tile.y))
	{
		return { reason: "alreadyExplored", data: where };
	}
	return headquarters(state, data).length === 0 ? { reason: "noHeadquarter", data: where } : null;
}

export function place(state, data, tile, layer)
{
	const start = headquarters(state, data).reduce((best, each) => (tileDistance(each, tile) < tileDistance(best, tile) ? each : best));
	state.robots.push({ type: "explorer", x: tile.x, y: tile.y, layer, path: straightPath(start, tile), position: 0, phase: "going", turns: 0 });
}

/** Quanti punti di viaggio costa entrare nella casella. */
function travelCost(state, { x, y })
{
	const shape = morphology(state.site.layers[LAYERS[0]][tileIndex(state.site.size, x, y)]);
	return shape === "impervious" || shape === "inaccessible" ? 2 : 1;
}

/** Avanza di un turno lungo la strada verso `target` (un indice di `path`); @returns se ci è arrivato */
function travel(state, robot, target)
{
	const direction = Math.sign(target - robot.position);
	let points = SPEED;
	while(robot.position !== target && travelCost(state, robot.path[robot.position + direction]) <= points)
	{
		robot.position += direction;
		points -= travelCost(state, robot.path[robot.position]);
	}
	return robot.position === target;
}

export const taskOf = () => "explore";

/** La casella lungo la strada dove si trova. */
export const positionOf = (robot) => ({ ...robot.path[robot.position] });

/** @returns se ha finito */
export function work(state, data, robot, { addFact, deliver })
{
	if(robot.phase === "going")
	{
		if(travel(state, robot, robot.path.length - 1))
		{
			robot.phase = "exploring";
		}
		return false;
	}
	if(robot.phase === "exploring")
	{
		robot.turns++;
		if(robot.turns >= EXPLORING_TURNS)
		{
			robot.phase = "returning";
		}
		return false;
	}
	if(!travel(state, robot, 0))
	{
		return false;
	}
	const { materials, ...found } = explore(state, data, robot);
	deliver(materials);
	found.studies.forEach((study) => completeStudy(state, study));
	addFact({ type: "pointExplored", x: robot.x, y: robot.y, ...found, materials });
	return true;
}
