/**
 * Il passo degli Arrivi (docs/core/population.md). Ogni edificio con `arrivals` che ha lavorato nel turno accumula
 * `workPerTurn` punti per il suo rendimento, fino a `work`: la preparazione, in `building.preparation`. Un cantiere
 * completato in questo turno comincia dal turno dopo.
 * A preparazione finita arrivano quante più persone possibile, fino a `size`: servono i materiali di `perPerson`,
 * alloggi liberi, cibo prodotto nel turno oltre il fabbisogno e la Qualità dell'aria piena. Ne basta una; poi la
 * preparazione riparte. Altrimenti l'arrivo aspetta, pronto.
 *
 * Per ora arrivano solo i coloni dalle capsule (`awakened`): cloni e nascite arrivano con le condizioni di vita.
 */

import { removeStock } from "../colony/stock.js";
import { movements } from "../colony/balance.js";
import { census } from "./census.js";
import { addAdults } from "./people.js";
import { habitatOf, airQualityOf } from "./subsistence.js";

/** I tipi di arrivo, nell'ordine in cui prendono il posto. */
const ARRIVAL_ORDER = ["awakened"];

/** Gli edifici completati che fanno arrivare persone, nell'ordine dei tipi e poi della priorità. */
function arrivalBuildings(state, data)
{
	const arrivalsOf = (building) => data.buildings[building.building].arrivals;
	const rank = (building) => [ARRIVAL_ORDER.indexOf(arrivalsOf(building).kind), data.buildings[building.building].priority, building.id];
	return state.buildings
		.filter((building) => !building.construction && ARRIVAL_ORDER.includes(arrivalsOf(building)?.kind))
		.sort((a, b) =>
		{
			const [keyA, keyB] = [rank(a), rank(b)];
			const index = keyA.findIndex((value, i) => value !== keyB[i]);
			return index < 0 ? 0 : keyA[index] - keyB[index];
		});
}

/** Le preparazioni in corso: { id, item, points, work } per ogni edificio che fa arrivare persone. */
export function preparations(state, data)
{
	return arrivalBuildings(state, data).map((building) => ({
		id: building.id,
		item: building.building,
		points: building.preparation ?? 0,
		work: data.buildings[building.building].arrivals.work
	}));
}

/** Quante persone possono arrivare ora da un edificio: i limiti di materiali, alloggi, cibo e aria. */
function roomFor(state, data, report, arrivals)
{
	if(airQualityOf(habitatOf(state, data)) < 1)
	{
		return 0;
	}
	const rules = data.population;
	const { people, foodNeed } = census(state, data);
	const limits = [
		arrivals.size,
		Math.floor(((state.stock.residentialUnit ?? 0) - people * rules.housing) / rules.housing),
		Math.floor((movements(state, report.work ?? {}, "food").production - foodNeed) / rules.food.colonist),
		...Object.entries(arrivals.perPerson).map(([material, amount]) => Math.floor((state.stock[material] ?? 0) / amount))
	];
	return Math.max(0, Math.min(...limits));
}

export function arrivalsStep(state, context)
{
	const { data, report } = context;
	const completed = new Set(report.facts.filter((fact) => fact.type === "buildingCompleted").map((fact) => fact.building));
	for(const building of arrivalBuildings(state, data).filter((each) => !completed.has(each.id)))
	{
		const arrivals = data.buildings[building.building].arrivals;
		const efficiency = report.work?.[building.id]?.efficiency ?? 0;
		building.preparation = Math.min(arrivals.work, (building.preparation ?? 0) + arrivals.workPerTurn * efficiency);
		if(building.preparation < arrivals.work)
		{
			continue;
		}
		const count = roomFor(state, data, report, arrivals);
		if(count === 0)
		{
			continue;
		}
		removeStock(state, Object.fromEntries(Object.entries(arrivals.perPerson).map(([material, amount]) => [material, amount * count])));
		addAdults(state, data.population, arrivals.kind, count, data.population.awakenedAge);
		building.preparation = 0;
		report.facts.push({ type: "colonistsArrived", building: building.id, item: building.building, count });
	}
}
