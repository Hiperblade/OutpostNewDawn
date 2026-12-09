/**
 * La misura `buildings`: gli edifici completati (`built`), o, fra quelli che hanno il lavoro nel resoconto
 * dell'ultimo turno, quelli che hanno lavorato (`active`) e quelli che non l'hanno fatto, fermi, a riposo, spenti o
 * scollegati (`stopped`); di un tipo, se `building` c'è, altrimenti tutti. Prima del primo turno, o per un edificio
 * finito in questo turno, il lavoro non c'è: non è né attivo né fermo.
 */

import { buildingStatus } from "../../buildings/status.js";

export const defaults = { params: { state: "built" }, value: 1 };

export const kinds = { building: "buildings", state: ["built", "active", "stopped"] };

/** Ciò che serve per arrivare alla misura, per i requisiti: l'edificio, se è indicato. */
export const needs = ({ building }) => (building ? { building } : null);

function hasStatus(building, work, wanted)
{
	if(!work)
	{
		return false;
	}
	return (buildingStatus(building, work) === "active") === (wanted === "active");
}

/** @param {object} report il resoconto dell'ultimo turno, con `work` */
export function measure(state, { building, state: wanted }, _data, report)
{
	return state.buildings
		.filter((each) => !building || each.building === building)
		.filter((each) => !each.construction)
		.filter((each) => wanted === "built" || hasStatus(each, report?.work?.[each.id], wanted))
		.length;
}
