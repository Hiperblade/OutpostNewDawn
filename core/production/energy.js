/**
 * Il bilancio dell'energia del turno (docs/ui/reports.md, sezione Energia; GLOSSARY.md, "Margine di energia").
 */

import { needsOf } from "./work.js";
import { capacity } from "../colony/stock.js";

/** Se a un edificio manca solo l'energia: dandogliela lavorerebbe di più. */
const shortOnlyOfPower = (reasons) => reasons.some((each) => each.material === "power")
	&& reasons.every((each) => each.reason === "missingMaterial" && each.material === "power");

/**
 * @param {object} state lo stato alla fine del turno: da qui riserve e capacità
 * @param {Record<number, object>} work il lavoro del turno, `report.work`
 * @returns {{ production: number, demand: number, reserve: number, capacity: number,
 *   producers: { id, item, amount }[], consumers: { id, item, amount }[] }} `demand` è l'energia consumata più quella
 *   che manca a chi lavora meno solo per l'energia
 */
export function energyBalance(state, data, work)
{
	const buildings = state.buildings.filter((building) => work[building.id]);
	const powerOf = (building, side) => work[building.id][side].power ?? 0;
	const entries = (side) => buildings.filter((building) => powerOf(building, side) > 0)
		.map((building) => ({ id: building.id, item: building.building, amount: powerOf(building, side) }));
	const sum = (list) => list.reduce((total, entry) => total + entry.amount, 0);
	const producers = entries("production");
	const consumers = entries("consumption");
	const missing = buildings.filter((building) => shortOnlyOfPower(work[building.id].reasons))
		.reduce((total, building) => total + (needsOf(data, building).consumption.power ?? 0) - powerOf(building, "consumption"), 0);
	return {
		production: sum(producers),
		demand: sum(consumers) + missing,
		reserve: state.stock.power ?? 0,
		capacity: capacity(state, data, "power"),
		producers,
		consumers
	};
}
