/**
 * Il passo del lavoro (docs/core/production.md): un solo passaggio in ordine per edifici e cantieri.
 *
 * - L'ordine: precedenza (Alta, Normale, Bassa; chi rifornisce la eredita da chi rifornisce), poi chi produce
 *   prima di chi consuma, poi la priorità dei dati. Ciò che un edificio produce è subito disponibile per chi viene dopo.
 * - Il personale: prima del passaggio gli edifici con `staff` ricevono, nell'ordine del passaggio, la Manodopera
 *   dei coloni (`population.work.worker` punti per addetto) finché basta; i robot non fanno da personale.
 * - Un edificio lavora col rendimento: il valore più basso fra la parte di personale ottenuta e la parte disponibile
 *   di ogni materiale che consuma, energia compresa. Consumo (arrotondato in su), produzione e scarti (arrotondati
 *   in giù) sono moltiplicati per il rendimento.
 * - Un cantiere riceve al massimo `rules.constructionPointsPerTurn` punti dalla manodopera che avanza dal personale
 *   più quella dei RoboWorker, e paga il costo per turno in proporzione; senza i materiali resta fermo e la
 *   manodopera va avanti.
 * - Chi non lavora: scollegato, spento (o con l'interruttore di colonia del suo tipo di arrivo spento), in demolizione, a riposo (laboratori e industrie, se ciò che producono non
 *   serve a nessuno).
 *
 * Per ogni edificio e cantiere il resoconto ha in `work[id]` { efficiency, production, consumption, reasons },
 * con tutti i motivi per cui non ha lavorato o ha lavorato meno. A `labor` (dal passo della Manodopera: { people, robots })
 * aggiunge `staff`, i punti dati al personale, `available`, tutta la manodopera, e `used`, quella usata.
 */

import { completeBuilding } from "../map/lifecycle.js";
import { addStock, removeStock, missingMaterials } from "../colony/stock.js";
import { networkOf } from "../map/network.js";
import { isBeingDemolished } from "../buildings/demolition.js";
import { isSuspended } from "../population/arrivals.js";
import { researchDemand, advanceResearch, RESEARCH_CATEGORY } from "../research/research.js";
import { productionDemand, advanceProduction, addUnlockedRecipes } from "./production.js";
import { stoppedByEvents } from "../events/events.js";
import { productionFactor } from "../events/environment.js";

/** Le precedenze, dalla più alta. */
export const PRECEDENCES = ["high", "normal", "low"];

/** Le categorie dei materiali prodotti solo per le code: chi produce solo questi può stare a riposo. */
const QUEUE_CATEGORIES = [RESEARCH_CATEGORY, "production"];

/** I motivi di chi vorrebbe lavorare ma non ha ciò che serve; gli altri (spento, a riposo, scollegato) non chiedono niente. */
export const SHORTAGES = ["missingStaff", "missingMaterial", "missingLabor"];

/**
 * Ciò che un richiedente consuma e produce a pieno rendimento: per un cantiere il costo per turno.
 * @returns {{ consumption: Record<string, number>, production: Record<string, number>, disposal: Record<string, number> }}
 *   la produzione comprende gli scarti; `disposal` sono gli scarti che smaltisce, che non servono per lavorare
 */
export function needsOf(data, building)
{
	const { construction, operation = {} } = data.buildings[building.building];
	if(building.construction)
	{
		return { consumption: construction.costPerTurn, production: {}, disposal: {} };
	}
	return {
		consumption: operation.consumption ?? {},
		production: { ...operation.production, ...operation.waste },
		disposal: operation.disposal ?? {}
	};
}

/** Il risultato di chi non lavora affatto, con i suoi motivi. */
const notWorking = (reasons) => ({ efficiency: 0, production: {}, consumption: {}, reasons });

/** Se un edificio produce solo per le code (un laboratorio o un'industria) e nessuno di `consumed` lo usa. */
function isIdle(data, building, needs, consumed)
{
	const products = Object.keys(needs.production);
	return !building.construction && products.length > 0
		&& products.every((material) => QUEUE_CATEGORIES.includes(data.materials[material]?.category) && !consumed.has(material));
}

/**
 * Chi lavora in questo turno e chi no: { workers, results }, con i risultati già decisi di chi non lavora.
 * `workers` sono le coppie { building, needs }. Un laboratorio o un'industria è a riposo se nessuno dei richiedenti
 * che lavorano, né gli studi in coda né le ricette della lista di produzione, usa ciò che produce: chi va a riposo smette di chiedere, quindi si ripete finché niente cambia.
 */
function sortOutWorkers(state, data)
{
	const network = networkOf(state, data);
	const stopped = stoppedByEvents(state);
	const results = {};
	let workers = [];
	for(const building of state.buildings)
	{
		if(network[building.id]?.connected === false)
		{
			results[building.id] = notWorking([{ reason: "disconnected" }]);
		}
		else if(stopped.has(building.id))
		{
			results[building.id] = notWorking([{ reason: "event" }]);
		}
		else if(!building.construction && building.on === false)
		{
			results[building.id] = notWorking([{ reason: "off" }]);
		}
		else if(!building.construction && isSuspended(state, data, building))
		{
			results[building.id] = notWorking([{ reason: "suspended" }]);
		}
		else if(isBeingDemolished(state, building))
		{
			results[building.id] = notWorking([{ reason: "demolishing" }]);
		}
		else
		{
			workers.push({ building, needs: needsOf(data, building) });
		}
	}
	let changed = true;
	while(changed)
	{
		const consumed = new Set([...workers.flatMap(({ needs }) => Object.keys(needs.consumption)), ...researchDemand(state, data), ...productionDemand(state, data)]);
		const idle = workers.filter(({ building, needs }) => isIdle(data, building, needs, consumed));
		idle.forEach(({ building }) =>
		{
			results[building.id] = notWorking([{ reason: "idle" }]);
		});
		workers = workers.filter((worker) => !idle.includes(worker));
		changed = idle.length > 0;
	}
	return { workers, results };
}

/** La somma di due elenchi di materiali. */
function addMaterials(first, second)
{
	const total = { ...first };
	for(const [material, amount] of Object.entries(second))
	{
		total[material] = (total[material] ?? 0) + amount;
	}
	return total;
}

/**
 * Per ogni richiedente, quelli che producono qualcosa che consuma o smaltisce: chi smaltisce gli scarti lavora dopo
 * chi li produce.
 */
function suppliersOf(workers)
{
	const takes = (worker) => [...Object.keys(worker.needs.consumption), ...Object.keys(worker.needs.disposal)];
	return new Map(workers.map((consumer) => [consumer, workers.filter((producer) => producer !== consumer
		&& takes(consumer).some((material) => material in producer.needs.production))]));
}

/**
 * La precedenza effettiva, come indice in PRECEDENCES (0 è la più alta): la più alta fra la propria e quella di chi
 * consuma ciò che si produce, lungo tutta la catena.
 */
function effectivePrecedences(workers, suppliers)
{
	const level = new Map(workers.map((worker) => [worker, PRECEDENCES.indexOf(worker.building.precedence ?? "normal")]));
	let changed = true;
	while(changed)
	{
		changed = false;
		for(const [consumer, producers] of suppliers)
		{
			for(const producer of producers.filter((each) => level.get(each) > level.get(consumer)))
			{
				level.set(producer, level.get(consumer));
				changed = true;
			}
		}
	}
	return level;
}

/**
 * L'ordine del passaggio: prima la precedenza effettiva; a pari precedenza chi produce viene prima di chi consuma;
 * nei cicli e nei pari merito decide la priorità dei dati, poi l'id.
 */
function workOrder(data, workers)
{
	const suppliers = suppliersOf(workers);
	const level = effectivePrecedences(workers, suppliers);
	const sortKey = (worker) => [level.get(worker), data.buildings[worker.building.building].priority, worker.building.id];
	const compare = (a, b) =>
	{
		const [keyA, keyB] = [sortKey(a), sortKey(b)];
		const index = keyA.findIndex((value, i) => value !== keyB[i]);
		return index < 0 ? 0 : keyA[index] - keyB[index];
	};
	const earliest = (list) => list.reduce((best, each) => (compare(each, best) < 0 ? each : best));

	const order = [];
	const remaining = new Set(workers);
	while(remaining.size > 0)
	{
		const left = [...remaining];
		const top = level.get(earliest(left));
		const sameLevel = left.filter((worker) => level.get(worker) === top);
		const ready = sameLevel.filter((worker) => suppliers.get(worker).every((producer) => !remaining.has(producer)));
		// Se nessuno è pronto c'è un ciclo: lo rompe la priorità.
		const next = earliest(ready.length > 0 ? ready : sameLevel);
		order.push(next);
		remaining.delete(next);
	}
	return order;
}

/**
 * Ciò che un edificio con `environment` produce: la produzione (non gli scarti) per il fattore del suo modificatore
 * ambientale, a parte dal rendimento, quindi anche oltre il normale (docs/core/events.md).
 */
function withEnvironment(state, data, building, needs)
{
	const factor = productionFactor(state, data, building.building);
	if(factor === 1)
	{
		return needs;
	}
	const { production = {}, waste = {} } = data.buildings[building.building].operation;
	const scaled = Object.fromEntries(Object.entries(production).map(([material, amount]) => [material, amount * factor]));
	return { ...needs, production: { ...scaled, ...waste } };
}

/** Un edificio completato lavora col suo rendimento. */
function operate(state, data, building, { consumption, production, disposal }, staffShare)
{
	const reasons = [];
	const shares = [1];
	if(staffShare !== undefined)
	{
		shares.push(staffShare);
		if(staffShare < 1)
		{
			reasons.push({ reason: "missingStaff" });
		}
	}
	for(const [material, amount] of Object.entries(consumption))
	{
		const share = Math.min(1, (state.stock[material] ?? 0) / amount);
		shares.push(share);
		if(share < 1)
		{
			reasons.push({ reason: "missingMaterial", material });
		}
	}
	const efficiency = Math.min(...shares);
	const scaled = (materials, round, limit) => Object.fromEntries(Object.entries(materials)
		.map(([material, amount]) => [material, Math.min(round(amount * efficiency), limit(material))])
		.filter(([, amount]) => amount > 0));
	// Il consumo non supera mai il disponibile; la produzione non ha limiti qui.
	const used = scaled(consumption, Math.ceil, (material) => state.stock[material] ?? 0);
	removeStock(state, used);
	// Lo smaltimento toglie gli scarti che ci sono, fino a ciò che può: senza scarti l'edificio lavora lo stesso.
	const disposed = scaled(disposal, Math.ceil, (material) => state.stock[material] ?? 0);
	removeStock(state, disposed);
	const made = scaled(production, Math.floor, () => Infinity);
	addStock(state, made);
	return { efficiency, production: made, consumption: addMaterials(used, disposed), reasons };
}

/** Quanto di un costo per turno si è pagato dopo `points` punti. */
function paidAfter(costPerTurn, points, full)
{
	return Object.fromEntries(Object.entries(costPerTurn).map(([material, amount]) => [material, Math.round(amount * points / full)]));
}

/** Un cantiere riceve i punti della manodopera e paga il costo in proporzione. @returns i punti usati e il risultato */
function build(state, data, site, labor, turn)
{
	const full = data.rules.constructionPointsPerTurn;
	const { work, costPerTurn } = data.buildings[site.building].construction;
	const wanted = Math.min(full, work - site.construction.points);
	const points = Math.min(wanted, labor);
	if(points <= 0)
	{
		return { points: 0, result: notWorking(wanted > 0 ? [{ reason: "missingLabor" }] : []) };
	}
	const before = paidAfter(costPerTurn, site.construction.points, full);
	const after = paidAfter(costPerTurn, site.construction.points + points, full);
	const cost = Object.fromEntries(Object.keys(after).map((material) => [material, after[material] - before[material]]).filter(([, amount]) => amount > 0));
	const missing = missingMaterials(state.stock, cost);
	if(Object.keys(missing).length > 0)
	{
		turn.addFact({ type: "constructionStalled", building: site.id, item: site.building, missing });
		return { points: 0, result: notWorking(Object.keys(missing).map((material) => ({ reason: "missingMaterial", material }))) };
	}
	removeStock(state, cost);
	site.construction.points += points;
	const reasons = points < wanted ? [{ reason: "missingLabor" }] : [];
	const result = { efficiency: points / wanted, production: {}, consumption: cost, reasons };
	if(site.construction.points >= work)
	{
		completeBuilding(state, data, site, turn);
	}
	return { points, result };
}

export function workStep(state, context)
{
	const { data, report } = context;
	const turn = { addFact: (fact) => report.facts.push(fact), deliver: context.ledger.deliver };
	// I satelliti in orbita producono a ogni turno: un Satellite a Microonde dà il suo raggio.
	for(const satellite of state.orbit.satellites)
	{
		const factor = productionFactor(state, data, satellite.building);
		addStock(state, Object.fromEntries(Object.entries(data.buildings[satellite.building].operation?.production ?? {})
			.map(([material, amount]) => [material, Math.floor(amount * factor)])));
	}
	const { workers, results } = sortOutWorkers(state, data);
	const order = workOrder(data, workers);
	const { shares, given } = assignStaff(data, order, report.labor.people);
	const available = report.labor.people + report.labor.robots;
	let labor = available - given;
	for(const { building, needs } of order)
	{
		if(building.construction)
		{
			const { points, result } = build(state, data, building, labor, turn);
			labor -= points;
			results[building.id] = result;
		}
		else
		{
			results[building.id] = operate(state, data, building, withEnvironment(state, data, building, needs), shares.get(building));
		}
	}
	report.work = results;
	// Le code usano le unità prodotte nel turno: prima la ricerca, poi la produzione con la manodopera rimasta.
	report.research = advanceResearch(state, data, turn.addFact);
	addUnlockedRecipes(state, data);
	report.production = advanceProduction(state, data, labor, turn);
	labor -= report.production.labor;
	Object.assign(report.labor, { staff: given, available, used: available - labor });
}

/**
 * Il personale degli edifici completati che ne hanno, nell'ordine del passaggio: ognuno prende i punti dei suoi
 * addetti dalla Manodopera dei coloni finché basta. @returns la parte ottenuta per edificio e i punti dati
 */
function assignStaff(data, order, people)
{
	const shares = new Map();
	let left = people;
	for(const { building } of order.filter(({ building: each }) => !each.construction))
	{
		const { staff } = data.buildings[building.building].operation ?? {};
		if(staff)
		{
			const wanted = staff * data.population.work.worker;
			const points = Math.min(left, wanted);
			shares.set(building, points / wanted);
			left -= points;
		}
	}
	return { shares, given: people - left };
}
