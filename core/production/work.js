/**
 * Il passo del lavoro (docs/core/production.md). Per ora solo i cantieri:
 *
 * - la manodopera è quella dei RoboWorker (data/population.json, work.roboWorker); poi verranno i coloni;
 * - i cantieri lavorano in ordine di priorità dei dati, ciascuno al massimo di `rules.constructionPointsPerTurn`;
 * - il costo per turno è indicato per i punti pieni e si paga in proporzione ai punti ricevuti; gli arrotondamenti
 *   si compensano, quindi alla fine il totale pagato è quello indicato;
 * - senza i materiali il cantiere resta fermo quel turno e la manodopera va al cantiere successivo;
 * - un cantiere scollegato non lavora.
 */

import { completeBuilding, removeStock } from "../map/lifecycle.js";
import { missingMaterials } from "../map/placement.js";
import { networkOf } from "../map/network.js";

/** Quanto di un costo per turno si è pagato dopo `points` punti. */
function paidAfter(costPerTurn, points, full)
{
	return Object.fromEntries(Object.entries(costPerTurn).map(([material, amount]) => [material, Math.round(amount * points / full)]));
}

export function workStep(state, context)
{
	const { data, report } = context;
	const full = data.rules.constructionPointsPerTurn;
	let labor = (state.stock.roboWorker ?? 0) * data.population.work.roboWorker;
	const network = networkOf(state, data);
	// Un cantiere scollegato non riceve punti e non paga: il danno lo dà la manutenzione.
	const constructions = state.buildings
		.filter((building) => building.construction && network[building.id]?.connected !== false)
		.sort((a, b) => data.buildings[a.building].priority - data.buildings[b.building].priority || a.id - b.id);

	for(const site of constructions)
	{
		const { work, costPerTurn } = data.buildings[site.building].construction;
		const points = Math.min(full, work - site.construction.points, labor);
		if(points <= 0)
		{
			continue;
		}
		const before = paidAfter(costPerTurn, site.construction.points, full);
		const after = paidAfter(costPerTurn, site.construction.points + points, full);
		const cost = Object.fromEntries(Object.keys(after).map((material) => [material, after[material] - before[material]]));
		const missing = missingMaterials(state.stock, cost);
		if(Object.keys(missing).length > 0)
		{
			report.facts.push({ type: "constructionStalled", building: site.id, item: site.building, missing });
			continue;
		}
		removeStock(state, cost);
		labor -= points;
		site.construction.points += points;
		if(site.construction.points >= work)
		{
			completeBuilding(state, data, site, (fact) => report.facts.push(fact));
		}
	}
}
