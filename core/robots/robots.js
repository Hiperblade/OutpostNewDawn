/**
 * I robot di cantiere (docs/core/map.md, "core/robots"): Ruspa, Scavatrice, RoboMiner e Robot Esploratore.
 *
 * Un robot al lavoro sta in `state.robots` come { type, x, y, layer, ... }, in ordine di invio; quelli liberi sono
 * le scorte del suo tipo meno quelli al lavoro. Un robot resta nelle scorte anche mentre lavora, quindi tiene il suo
 * posto in Rimessa; il RoboMiner si consuma subito e non resta al lavoro.
 *
 * Ogni robot al lavoro usa un'unità di controllo a turno: se non bastano, gli ultimi inviati stanno fermi.
 * Un nuovo robot si manda solo se le unità del turno previsto superano i robot già al lavoro.
 */

import { OK, landingProblem } from "../map/placement.js";
import { removeStock } from "../colony/stock.js";
import * as dozer from "./dozer.js";
import * as digger from "./digger.js";
import * as miner from "./miner.js";
import * as explorer from "./explorer.js";

/**
 * Per ogni robot: `check(state, data, tile, layer)` dà il problema della casella o null, `place` lo manda al lavoro,
 * `work(state, data, robot, turn)` lo fa lavorare un turno e dice se ha finito, `taskOf(robot)` dice che cosa fa,
 * `positionOf(robot)`, se c'è, dove si trova quando non è sulla sua casella; `needsNoRobot`, se c'è, dice quando
 * il comando non usa il robot (la Ruspa su un cantiere). `controlUnit`: se al lavoro usa
 * un'unità di controllo.
 */
const ROBOTS = {
	dozer: { ...dozer, controlUnit: true },
	digger: { ...digger, controlUnit: true },
	miner: { ...miner, controlUnit: false },
	explorer: { ...explorer, controlUnit: true }
};

/** I tipi dei robot di cantiere, nell'ordine della barra. */
export const ROBOT_TYPES = Object.keys(ROBOTS);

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

/**
 * "ok" oppure { reason, data }: dove si può mandare un robot.
 * @param {{ controlUnits: number }} turn le unità di controllo del turno previsto
 */
export function checkRobot(state, data, item, tile, layer, { controlUnits })
{
	const robot = ROBOTS[item];
	if(!robot)
	{
		return { reason: "notAvailable", data: { item } };
	}
	const notLanded = landingProblem(state, data, item);
	if(notLanded)
	{
		return notLanded;
	}
	if(robot.needsNoRobot?.(state, data, tile, layer))
	{
		return robot.check(state, data, tile, layer) ?? OK;
	}
	if(availableRobots(state, item) <= 0)
	{
		return { reason: "noRobots", data: { item } };
	}
	if(robot.controlUnit && controlUnits <= state.robots.length)
	{
		return { reason: "noControlUnits", data: { item } };
	}
	return robot.check(state, data, tile, layer) ?? OK;
}

/** L'anteprima di un robot: la sua sola casella, con il problema o null. */
export function previewRobot(state, data, item, tile, layer, turn)
{
	const problem = checkRobot(state, data, item, tile, layer, turn);
	return [{ x: tile.x, y: tile.y, layer, problem: problem === OK ? null : problem }];
}

/** Manda al lavoro un robot: dopo checkRobot. */
export function placeRobot(state, data, item, tile, layer)
{
	ROBOTS[item].place(state, data, tile, layer);
}

/** Toglie un robot dal lavoro: torna libero. */
function freeRobot(state, robot)
{
	state.robots.splice(state.robots.indexOf(robot), 1);
}

/**
 * Il riepilogo dei robot (Game.getRobots): { controlUnits, types, working }, con `report` il resoconto del turno
 * previsto. `working` ha per ogni robot al lavoro { type, x, y, layer, at, task, waiting }.
 */
export function robotsSummary(state, report)
{
	const { controlUnits, waiting } = report.robots;
	const sameRobot = (a, b) => a.type === b.type && a.x === b.x && a.y === b.y && a.layer === b.layer;
	return {
		controlUnits,
		// Tutti i robot: i RoboWorker e quelli di cantiere.
		total: (state.stock.roboWorker ?? 0) + ROBOT_TYPES.reduce((sum, type) => sum + (state.stock[type] ?? 0), 0),
		types: ROBOT_TYPES.map((type) => ({
			type,
			total: state.stock[type] ?? 0,
			working: state.robots.filter((robot) => robot.type === type).length,
			free: availableRobots(state, type)
		})),
		working: state.robots.map((robot) => ({
			type: robot.type,
			x: robot.x,
			y: robot.y,
			layer: robot.layer,
			at: ROBOTS[robot.type].positionOf?.(robot) ?? { x: robot.x, y: robot.y },
			task: ROBOTS[robot.type].taskOf(robot),
			waiting: waiting.some((each) => sameRobot(each, robot))
		}))
	};
}

/**
 * Passo del turno: i robot al lavoro, in ordine di invio, finché ci sono unità di controllo.
 * Il resoconto ha in `robots` { controlUnits: { available, used }, waiting }, con in `waiting` i robot fermi
 * per le unità di controllo, { type, x, y, layer }; il fatto `robotsWaiting` ne dice quanti sono.
 */
export function robotsStep(state, context)
{
	const { data, report } = context;
	const turn = { addFact: (fact) => report.facts.push(fact), deliver: context.ledger.deliver };
	const available = state.stock.controlUnit ?? 0;
	let used = 0;
	const waiting = [];
	for(const robot of [...state.robots])
	{
		if(ROBOTS[robot.type].controlUnit)
		{
			if(used >= available)
			{
				waiting.push({ type: robot.type, x: robot.x, y: robot.y, layer: robot.layer });
				continue;
			}
			used++;
		}
		if(ROBOTS[robot.type].work(state, data, robot, turn))
		{
			freeRobot(state, robot);
		}
	}
	if(used > 0)
	{
		removeStock(state, { controlUnit: used });
	}
	if(waiting.length > 0)
	{
		turn.addFact({ type: "robotsWaiting", count: waiting.length });
	}
	report.robots = { controlUnits: { available, used }, waiting };
}
