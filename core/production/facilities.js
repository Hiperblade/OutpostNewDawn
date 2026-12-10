/**
 * Il riepilogo di laboratori e industrie per i pannelli degli studi e della produzione (docs/ui/ui.md): per ogni unità
 * di una categoria (`research` per i laboratori, `production` per le industrie) prodotta da un edificio completato, le
 * unità prodotte e usate nel turno e gli edifici attivi, fermi o a riposo.
 */

import { buildingStatus } from "../buildings/status.js";

/** Le unità della categoria che un edificio produce a pieno rendimento. */
const unitsOf = (data, building, category) => Object.keys(data.buildings[building.building].operation?.production ?? {})
	.filter((material) => data.materials[material]?.category === category);

/** Come conta un edificio nel riepilogo: a riposo, attivo o fermo (anche se spento o scollegato). */
function facilityState(building, work)
{
	const status = buildingStatus(building, work);
	return status === "idle" || status === "active" ? status : "stopped";
}

/**
 * @param {object} state lo stato alla fine del turno
 * @param {object} report il resoconto del turno, con `work`
 * @param {string} category la categoria delle unità
 * @param {Record<string, number>} used le unità usate nel turno dalla coda
 * @returns {{ unit, produced, used, active, stopped, idle }[]} nell'ordine dei materiali
 */
export function facilitiesSummary(state, data, report, category, used)
{
	// Un edificio completato nel turno comincia dal turno dopo: non ha ancora un lavoro da contare.
	const facilities = state.buildings.filter((building) => !building.construction && report.work?.[building.id] && unitsOf(data, building, category).length > 0);
	const units = Object.keys(data.materials).filter((unit) => facilities.some((each) => unitsOf(data, each, category).includes(unit)));
	return units.map((unit) =>
	{
		const producers = facilities.filter((each) => unitsOf(data, each, category).includes(unit));
		const states = producers.map((each) => facilityState(each, report.work[each.id]));
		const count = (wanted) => states.filter((each) => each === wanted).length;
		return {
			unit,
			produced: producers.reduce((total, each) => total + (report.work[each.id].production[unit] ?? 0), 0),
			used: used[unit] ?? 0,
			active: count("active"),
			stopped: count("stopped"),
			idle: count("idle")
		};
	});
}
