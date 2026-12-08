/**
 * Il passo della manutenzione (docs/core/production.md). Per ora solo gli edifici scollegati:
 * ogni edificio o cantiere fuori dalle reti con un Headquarter perde `rules.maintenance.disconnectedDamage`
 * di integrità; a 0 è distrutto. Riparazioni e copertura arrivano con il ticket della manutenzione.
 */

import { networkOf } from "../map/network.js";
import { damageBuilding } from "../map/lifecycle.js";

export function maintenanceStep(state, context)
{
	const { data, report } = context;
	const network = networkOf(state, data);
	const disconnected = state.buildings.filter((building) => network[building.id] && !network[building.id].connected);
	for(const building of disconnected)
	{
		const damage = data.rules.maintenance.disconnectedDamage;
		report.facts.push({ type: "disconnected", building: building.id, item: building.building, damage });
		damageBuilding(state, data, building, damage, (fact) => report.facts.push(fact));
	}
}
