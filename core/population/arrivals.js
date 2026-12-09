/**
 * Il passo degli Arrivi (docs/core/population.md). Ogni edificio con `arrivals` che ha lavorato nel turno accumula
 * `workPerTurn` punti per il suo rendimento, fino a `work`: la preparazione, in `building.preparation`. Un cantiere
 * completato in questo turno comincia dal turno dopo.
 * A preparazione finita arrivano quante più persone possibile, fino a `size`: servono i materiali di `perPerson`,
 * alloggi liberi, cibo prodotto nel turno oltre il fabbisogno e la Qualità dell'aria piena; per le nascite anche la
 * piena sussistenza, e in un turno nasce al massimo un bambino ogni `adultsPerBirth` adulti, contando tutti gli Asili.
 * Ne basta una; poi la preparazione riparte. Altrimenti l'arrivo aspetta, pronto.
 *
 * Ogni tipo di arrivo ha un interruttore per tutta la colonia, in `state.population.switches`: con l'interruttore
 * spento i suoi edifici non lavorano (motivo `suspended`).
 */

import { OK } from "../map/placement.js";
import { removeStock } from "../colony/stock.js";
import { movements } from "../colony/balance.js";
import { census } from "./census.js";
import { addPeople } from "./people.js";
import { habitatOf, airQualityOf } from "./subsistence.js";

/** I tipi di arrivo, nell'ordine in cui prendono il posto: coloni dalle capsule, cloni, nascite. */
export const ARRIVAL_KINDS = ["awakened", "clone", "born"];

/** Il fatto di ogni tipo di arrivo. */
const ARRIVAL_FACTS = { awakened: "colonistsArrived", clone: "clonesArrived", born: "childrenBorn" };

/** Il tipo di arrivo di un edificio, o undefined. */
export const arrivalKindOf = (data, building) => data.buildings[building.building].arrivals?.kind;

/** Se un edificio fa arrivare persone di un tipo il cui interruttore di colonia è spento. */
export const isSuspended = (state, data, building) => state.population.switches[arrivalKindOf(data, building)] === false;

/** L'interruttore di colonia di un tipo di arrivo: "ok" oppure il motivo `unknownArrival`. */
export const checkArrivalSwitch = (kind) => (ARRIVAL_KINDS.includes(kind) ? OK : { reason: "unknownArrival", data: { kind } });

export function setArrivalSwitch(state, kind, on)
{
	state.population.switches[kind] = on;
}

/** Gli edifici completati che fanno arrivare persone, nell'ordine dei tipi e poi della priorità. */
function arrivalBuildings(state, data)
{
	const rank = (building) => [ARRIVAL_KINDS.indexOf(arrivalKindOf(data, building)), data.buildings[building.building].priority, building.id];
	return state.buildings
		.filter((building) => !building.construction && ARRIVAL_KINDS.includes(arrivalKindOf(data, building)))
		.sort((a, b) =>
		{
			const [keyA, keyB] = [rank(a), rank(b)];
			const index = keyA.findIndex((value, i) => value !== keyB[i]);
			return index < 0 ? 0 : keyA[index] - keyB[index];
		});
}

/** Le preparazioni in corso: { id, item, kind, points, work } per ogni edificio che fa arrivare persone. */
export function preparations(state, data)
{
	return arrivalBuildings(state, data).map((building) => ({
		id: building.id,
		item: building.building,
		kind: arrivalKindOf(data, building),
		points: building.preparation ?? 0,
		work: data.buildings[building.building].arrivals.work
	}));
}

/**
 * Quante persone possono arrivare ora da un edificio: i limiti di materiali, alloggi, cibo e aria, e per le nascite
 * la sussistenza e gli adulti. `born` sono i bambini già nati nel turno.
 */
function roomFor(state, data, report, arrivals, born)
{
	const rules = data.population;
	const birth = arrivals.kind === "born";
	if(airQualityOf(habitatOf(state, data)) < 1 || (birth && report.population.subsistence < 1))
	{
		return 0;
	}
	const { people, foodNeed, adults } = census(state, data);
	const eats = arrivals.kind === "clone" ? rules.food.clone : rules.food.colonist;
	const limits = [
		arrivals.size,
		Math.floor(((state.stock.residentialUnit ?? 0) - people * rules.housing) / rules.housing),
		Math.floor((movements(state, report.work ?? {}, "food").production - foodNeed) / eats),
		...Object.entries(arrivals.perPerson).map(([material, amount]) => Math.floor((state.stock[material] ?? 0) / amount)),
		...(birth ? [Math.floor(adults / rules.adultsPerBirth) - born] : [])
	];
	return Math.max(0, Math.min(...limits));
}

export function arrivalsStep(state, context)
{
	const { data, report } = context;
	const rules = data.population;
	const completed = new Set(report.facts.filter((fact) => fact.type === "buildingCompleted").map((fact) => fact.building));
	let born = 0;
	for(const building of arrivalBuildings(state, data).filter((each) => !completed.has(each.id)))
	{
		const arrivals = data.buildings[building.building].arrivals;
		const efficiency = report.work?.[building.id]?.efficiency ?? 0;
		building.preparation = Math.min(arrivals.work, (building.preparation ?? 0) + arrivals.workPerTurn * efficiency);
		if(building.preparation < arrivals.work)
		{
			continue;
		}
		const count = roomFor(state, data, report, arrivals, born);
		if(count === 0)
		{
			continue;
		}
		removeStock(state, Object.fromEntries(Object.entries(arrivals.perPerson).map(([material, amount]) => [material, amount * count])));
		addPeople(state, rules, arrivals.kind, count, arrivals.kind === "born" ? 0 : rules.awakenedAge);
		born += arrivals.kind === "born" ? count : 0;
		building.preparation = 0;
		report.facts.push({ type: ARRIVAL_FACTS[arrivals.kind], building: building.id, item: building.building, count });
	}
}
