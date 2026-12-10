/**
 * Laboratori e industrie, comuni alla coda di ricerca e alla lista di produzione (docs/core/production.md):
 * - il riepilogo per i pannelli degli studi e della produzione: per ogni unità di una categoria (`research` per i
 *   laboratori, `production` per le industrie) le unità prodotte e usate nel turno, e per tipo di edificio quanti sono
 *   attivi, fermi o a riposo;
 * - che cosa manca a uno studio o a una ricetta per pagare un punto.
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

/** Gli edifici completati che producono unità della categoria (un edificio completato nel turno non ha ancora lavoro). */
const facilitiesOf = (state, data, category) => state.buildings.filter((building) => !building.construction && unitsOf(data, building, category).length > 0);

/**
 * Che cosa manca per pagare un punto di uno studio o di una ricetta (docs/core/production.md): le unità della categoria
 * che nessun edificio completato produce (`facility`; uno fermo o a riposo conta, basta rimetterlo in funzione) e i
 * materiali conservati che in magazzino non bastano (`stock`). La manodopera non è un materiale e non manca mai qui.
 * Gli edifici si guardano una volta: la funzione restituita vale per tutti i costi della stessa coda.
 * @returns {(costPerPoint: Record<string, number>) => { material: string, reason: "facility" | "stock" }[]} nell'ordine del costo
 */
export function missingFor(state, data, category)
{
	const produced = new Set(facilitiesOf(state, data, category).flatMap((building) => unitsOf(data, building, category)));
	return (costPerPoint) => Object.entries(costPerPoint).flatMap(([material, amount]) =>
	{
		const info = data.materials[material];
		if(info?.category === category)
		{
			return produced.has(material) ? [] : [{ material, reason: "facility" }];
		}
		return info && !info.flow && (state.stock[material] ?? 0) < amount ? [{ material, reason: "stock" }] : [];
	});
}

/** Quanti edifici sono attivi, fermi e a riposo. */
function countStates(buildings, report)
{
	const states = buildings.map((each) => facilityState(each, report.work[each.id]));
	const count = (wanted) => states.filter((each) => each === wanted).length;
	return { active: count("active"), stopped: count("stopped"), idle: count("idle") };
}

/**
 * @param {object} state lo stato alla fine del turno
 * @param {object} report il resoconto del turno, con `work`
 * @param {string} category la categoria delle unità
 * @param {Record<string, number>} used le unità usate nel turno dalla coda
 * @returns {{ units: { unit, produced, used }[], buildings: { building, active, stopped, idle }[] }}
 *   per unità nell'ordine dei materiali, per tipo di edificio nell'ordine dei dati
 */
export function facilitiesSummary(state, data, report, category, used)
{
	// Un edificio completato nel turno comincia dal turno dopo: non ha ancora un lavoro da contare.
	const facilities = facilitiesOf(state, data, category).filter((building) => report.work?.[building.id]);
	const units = Object.keys(data.materials).filter((unit) => facilities.some((each) => unitsOf(data, each, category).includes(unit)));
	const types = Object.keys(data.buildings).filter((type) => facilities.some((each) => each.building === type));
	return {
		units: units.map((unit) =>
		{
			const producers = facilities.filter((each) => unitsOf(data, each, category).includes(unit));
			return {
				unit,
				produced: producers.reduce((total, each) => total + (report.work[each.id].production[unit] ?? 0), 0),
				used: used[unit] ?? 0
			};
		}),
		buildings: types.map((building) => ({ building, ...countStates(facilities.filter((each) => each.building === building), report) }))
	};
}
