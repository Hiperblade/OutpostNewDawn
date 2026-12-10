/**
 * La lista di produzione (docs/core/production.md, "Code di produzione e di ricerca"): tutte le ricette sbloccate,
 * ciascuna con la quantità da produrre. Lo stato sta in `state.production` = { order, quantities, progress }: le ricette
 * in ordine, quanti pezzi produrre e i punti del pezzo in corso, che restano anche se la quantità torna a 0.
 *
 * Ogni turno, dopo gli edifici, le ricette con quantità avanzano in ordine di lista: un punto ogni volta che pagano il
 * costo per punto (manodopera compresa), senza limite per turno. Finito un pezzo, i suoi risultati (scarti compresi)
 * devono trovare posto nel loro spazio: allora la quantità cala di uno e il pezzo dopo parte da zero; altrimenti il
 * pezzo resta finito e fermo, e ci riprova al turno dopo.
 */

import { OK } from "../map/placement.js";
import { freeSpaces, spaceOf } from "../colony/stock.js";
import { LABOR, payPoints, addAmounts } from "./queues.js";
import { isUnlocked } from "../research/research.js";
import { missingFor } from "./facilities.js";

/** La categoria delle unità prodotte dalle industrie. */
export const PRODUCTION_CATEGORY = "production";

/** Le ricette sbloccate, nell'ordine dei dati. */
const unlockedRecipes = (state, data) => Object.keys(data.recipes).filter((recipe) => isUnlocked(state, data, "recipe", recipe));

/** La lista di inizio partita: le ricette sbloccate dagli studi già completati, a quantità 0. */
export function initialProduction(state, data)
{
	const order = unlockedRecipes(state, data);
	return { order, quantities: Object.fromEntries(order.map((recipe) => [recipe, 0])), progress: {} };
}

/** Le ricette sbloccate che non sono ancora nella lista entrano in fondo, a quantità 0. */
export function addUnlockedRecipes(state, data)
{
	for(const recipe of unlockedRecipes(state, data).filter((each) => !state.production.order.includes(each)))
	{
		state.production.order.push(recipe);
		state.production.quantities[recipe] = 0;
	}
}

/** Cambiare quanti pezzi produrre: "ok" oppure i motivi `unknownRecipe`, `recipeLocked`, `invalidQuantity`. */
export function checkSetQuantity(state, data, recipe, quantity)
{
	if(!(recipe in data.recipes))
	{
		return { reason: "unknownRecipe", data: { recipe } };
	}
	if(!state.production.order.includes(recipe))
	{
		return { reason: "recipeLocked", data: { recipe } };
	}
	return Number.isInteger(quantity) && quantity >= 0 ? OK : { reason: "invalidQuantity", data: { recipe, quantity } };
}

export function setQuantity(state, recipe, quantity)
{
	state.production.quantities[recipe] = quantity;
}

/** Se il pezzo in corso è finito e aspetta posto. */
const isFinished = (state, data, recipe) => (state.production.progress[recipe] ?? 0) >= data.recipes[recipe].points;

/** Le ricette che lavorano: quantità sopra 0 e nessun pezzo finito che aspetta posto. */
const workingRecipes = (state, data) => state.production.order
	.filter((recipe) => state.production.quantities[recipe] > 0 && !isFinished(state, data, recipe));

/** Le unità e i materiali chiesti dalle ricette che lavorano: le industrie che li producono non stanno a riposo. */
export function productionDemand(state, data)
{
	return new Set(workingRecipes(state, data).flatMap((recipe) => Object.keys(data.recipes[recipe].costPerPoint)));
}

/** Il primo spazio dove un pezzo non sta, scarti compresi, o null se sta tutto. */
function missingSpace(state, data, piece)
{
	const free = freeSpaces(state, data);
	const needed = {};
	for(const [material, amount] of Object.entries(piece))
	{
		const space = spaceOf(data, material);
		if(space)
		{
			needed[space] = (needed[space] ?? 0) + amount;
		}
	}
	return Object.keys(needed).find((space) => needed[space] > free[space]) ?? null;
}

/**
 * L'avanzamento della lista nel turno, con le scorte (le unità prodotte nel turno comprese) e la manodopera rimasta.
 * Il posto si controlla sullo spazio libero adesso, contando anche l'eccedenza del turno che a fine turno andrebbe persa.
 * Un pezzo che trova posto arriva come un carico (`deliver`): a fine turno non è eccedenza e non si perde, anche se
 * dopo, nello stesso turno, lo spazio si riempie. Fatti `productionCompleted` { recipe, count } e `productionBlocked`
 * { recipe, space }.
 * @param {number} labor la manodopera rimasta dopo personale e cantieri
 * @param {{ addFact: (fact: object) => void, deliver: (materials: object) => void }} turn
 * @returns {{ advanced, completed, used: Record<string, number>, blocked: Record<string, string>, labor: number }}
 *   per ricetta i punti fatti, i pezzi finiti e lo spazio che manca; le unità e i materiali usati; la manodopera usata
 */
export function advanceProduction(state, data, labor, { addFact, deliver })
{
	const { production } = state;
	const outcome = { advanced: {}, completed: {}, used: {}, blocked: {}, labor: 0 };
	for(const recipe of production.order)
	{
		const { points, costPerPoint, result: piece } = data.recipes[recipe];
		while(production.quantities[recipe] > 0)
		{
			if(isFinished(state, data, recipe))
			{
				const space = missingSpace(state, data, piece);
				if(space)
				{
					outcome.blocked[recipe] = space;
					break;
				}
				deliver(piece);
				production.quantities[recipe] -= 1;
				production.progress[recipe] = 0;
				outcome.completed[recipe] = (outcome.completed[recipe] ?? 0) + 1;
				continue;
			}
			const done = production.progress[recipe] ?? 0;
			const { gained, cost: { [LABOR]: work = 0, ...materials } } = payPoints(state, costPerPoint, points - done, labor - outcome.labor);
			if(gained === 0)
			{
				break;
			}
			outcome.labor += work;
			addAmounts(outcome.used, materials);
			production.progress[recipe] = done + gained;
			outcome.advanced[recipe] = (outcome.advanced[recipe] ?? 0) + gained;
		}
	}
	Object.entries(outcome.completed).forEach(([recipe, count]) => addFact({ type: "productionCompleted", recipe, count }));
	Object.entries(outcome.blocked).forEach(([recipe, space]) => addFact({ type: "productionBlocked", recipe, space }));
	return outcome;
}

/**
 * La lista come la vede il giocatore, in ordine: { recipe, quantity, progress, points, owned, advance, turnsLeft,
 * blocked, costPerPoint, result }. `owned` è quanti se ne hanno del primo risultato; `advance` i punti fatti nel turno
 * di `report` (il turno previsto) e `turnsLeft` i turni stimati per il pezzo in corso: 1 se nel turno previsto un pezzo
 * finisce, null se non avanza; `blocked` lo spazio che manca; `missing` le industrie e i materiali che mancano (missingFor).
 */
export function productionList(state, data, report)
{
	const { advanced = {}, completed = {}, blocked = {} } = report.production ?? {};
	const missing = missingFor(state, data, PRODUCTION_CATEGORY);
	return state.production.order.map((recipe) =>
	{
		const { points, costPerPoint, result } = data.recipes[recipe];
		const progress = state.production.progress[recipe] ?? 0;
		const advance = advanced[recipe] ?? 0;
		// Se nel turno previsto finisce un pezzo, quello in corso esce al prossimo turno.
		const turnsLeft = completed[recipe] ? 1 : advance > 0 ? Math.ceil(Math.max(0, points - progress) / advance) : null;
		return {
			recipe,
			quantity: state.production.quantities[recipe],
			progress,
			points,
			owned: state.stock[Object.keys(result)[0]] ?? 0,
			advance,
			turnsLeft,
			blocked: blocked[recipe] ?? null,
			missing: missing(costPerPoint),
			costPerPoint,
			result
		};
	});
}
