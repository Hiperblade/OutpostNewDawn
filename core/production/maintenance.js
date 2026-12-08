/**
 * Il passo della manutenzione (docs/core/production.md).
 *
 * - Ogni edificio e cantiere collegato della mappa del sito (non quelli in orbita) chiede `rules.maintenance.repairPerBuilding` riparazioni; le risorse non pagano.
 *   La copertura è il disponibile sul necessario, al massimo 1.
 * - Con la copertura piena ogni edificio collegato recupera `repairAmount` di integrità, fino a `maxIntegrity`.
 * - Sotto la soglia `damageBelowCoverage` ognuno perde integrità in proporzione a quanto manca, fino a
 *   `disconnectedDamage` con copertura 0. Ogni squadra d'emergenza toglie `emergencyTeamReduction` del danno:
 *   si consumano solo quelle che servono.
 * - Un edificio o un cantiere fuori dalle reti con un Headquarter non paga e perde `disconnectedDamage`.
 * - A integrità 0 un edificio è distrutto.
 *
 * Il resoconto ha in `maintenance` { needed, available, coverage, percent, damaging, damage, teams: { used, available } }:
 * `percent` è la copertura in percentuale, 100 solo se è piena; `damaging` se è sotto la soglia del danno;
 * `damage` è il danno di questo turno per ogni edificio collegato.
 */

import { networkOf } from "../map/network.js";
import { damageBuilding } from "../map/lifecycle.js";
import { removeStock } from "../colony/stock.js";

/** La copertura in percentuale, arrotondata in giù: 100 solo se è piena. */
const percentOf = (coverage) => Math.floor(coverage * 100);

/** Il danno per edificio con quella copertura, prima delle squadre d'emergenza. */
function damageAt(maintenanceRules, coverage)
{
	const { damageBelowCoverage, disconnectedDamage } = maintenanceRules;
	return coverage >= damageBelowCoverage ? 0 : Math.round(disconnectedDamage * (1 - coverage / damageBelowCoverage));
}

/** Le squadre d'emergenza che servono ad annullare il danno, fra quelle disponibili, e il danno che resta. */
function teamsNeeded(maintenanceRules, damage, available)
{
	const reduced = (used) => Math.round(damage * Math.max(0, 1 - used * maintenanceRules.emergencyTeamReduction));
	let used = 0;
	while(used < available && reduced(used) > 0)
	{
		used++;
	}
	return { used, damage: reduced(used) };
}

export function maintenanceStep(state, context)
{
	const { data, report } = context;
	const maintenanceRules = data.rules.maintenance;
	const addFact = (fact) => report.facts.push(fact);
	const network = networkOf(state, data);
	const onSite = state.buildings.filter((building) => data.buildings[building.building].placement.map !== "orbit");
	const isDisconnected = (building) => network[building.id]?.connected === false;
	const connected = onSite.filter((building) => !isDisconnected(building));
	const disconnected = onSite.filter(isDisconnected);

	const needed = connected.length * maintenanceRules.repairPerBuilding;
	const available = state.stock.repairUnit ?? 0;
	const coverage = needed > 0 ? Math.min(1, available / needed) : 1;
	const teamsAvailable = state.stock.emergencyTeamUnit ?? 0;
	const { used, damage } = teamsNeeded(maintenanceRules, damageAt(maintenanceRules, coverage), teamsAvailable);
	const repairs = Math.min(available, needed);
	if(repairs > 0)
	{
		removeStock(state, { repairUnit: repairs });
	}
	if(used > 0)
	{
		removeStock(state, { emergencyTeamUnit: used });
	}

	if(coverage >= 1)
	{
		connected.forEach((building) =>
		{
			building.integrity = Math.min(maintenanceRules.maxIntegrity, building.integrity + maintenanceRules.repairAmount);
		});
	}
	else if(damage > 0)
	{
		addFact({ type: "maintenanceDamage", percent: percentOf(coverage), damage, teams: used });
		connected.forEach((building) => damageBuilding(state, data, building, damage, addFact));
	}
	for(const building of disconnected)
	{
		addFact({ type: "disconnected", building: building.id, item: building.building, damage: maintenanceRules.disconnectedDamage });
		damageBuilding(state, data, building, maintenanceRules.disconnectedDamage, addFact);
	}
	const damaging = coverage < maintenanceRules.damageBelowCoverage;
	report.maintenance = { needed, available, coverage, percent: percentOf(coverage), damaging, damage, teams: { used, available: teamsAvailable } };
}
