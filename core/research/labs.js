/**
 * Il riepilogo dei laboratori per il pannello degli studi (docs/ui/ui.md, "Pannello degli studi"): per ogni unità di
 * ricerca prodotta da un laboratorio completato, le unità prodotte e usate nel turno e i laboratori attivi, fermi o
 * a riposo.
 */

import { buildingStatus } from "../buildings/status.js";
import { RESEARCH_CATEGORY } from "./research.js";

/** Le unità di ricerca che un edificio produce a pieno rendimento. */
const researchUnitsOf = (data, building) => Object.keys(data.buildings[building.building].operation?.production ?? {})
	.filter((material) => data.materials[material]?.category === RESEARCH_CATEGORY);

/** Come conta un laboratorio nel riepilogo: a riposo, attivo o fermo (anche se spento o scollegato). */
function labState(building, work)
{
	const status = buildingStatus(building, work);
	return status === "idle" || status === "active" ? status : "stopped";
}

/**
 * @param {object} state lo stato alla fine del turno
 * @param {object} report il resoconto del turno, con `work` e `research`
 * @returns {{ unit, produced, used, active, stopped, idle }[]} nell'ordine dei materiali
 */
export function labsSummary(state, data, report)
{
	// Un laboratorio completato nel turno comincia dal turno dopo: non ha ancora un lavoro da contare.
	const labs = state.buildings.filter((building) => !building.construction && report.work?.[building.id] && researchUnitsOf(data, building).length > 0);
	const units = Object.keys(data.materials).filter((unit) => labs.some((lab) => researchUnitsOf(data, lab).includes(unit)));
	return units.map((unit) =>
	{
		const producers = labs.filter((lab) => researchUnitsOf(data, lab).includes(unit));
		const states = producers.map((lab) => labState(lab, report.work?.[lab.id]));
		const count = (wanted) => states.filter((each) => each === wanted).length;
		return {
			unit,
			produced: producers.reduce((total, lab) => total + (report.work?.[lab.id]?.production[unit] ?? 0), 0),
			used: report.research?.used[unit] ?? 0,
			active: count("active"),
			stopped: count("stopped"),
			idle: count("idle")
		};
	});
}
