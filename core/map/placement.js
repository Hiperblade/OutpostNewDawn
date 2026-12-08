/**
 * Il piazzamento (docs/core/map.md): un solo controllo, usato sia per l'anteprima sia per il comando.
 *
 * Restituisce "ok" oppure { reason, data }. L'anteprima dà ogni casella occupata, parti dispiegate
 * comprese, con il suo problema; il controllo è il primo problema dell'anteprima.
 */

import { LAYERS, LEVELING, morphology } from "./site-generator.js";
import { isRevealed } from "./reveal.js";

export const OK = "ok";

/** Le caselle occupate da un edificio in un punto: { x, y, layer, top } per ogni parte. */
export function partsOf(data, item, tile, layer)
{
	const { placement } = data.buildings[item];
	const base = LAYERS.indexOf(layer);
	return placement.parts.map((part) => ({
		x: tile.x + part.dx,
		y: tile.y + part.dy,
		layer: LAYERS[base + part.layer],
		top: part.layer === 0
	}));
}

/** Gli edifici che `item` dispiega se sta in `tile`: { building, tile } per ciascuno. */
export function deploymentsOf(data, item, tile)
{
	return (data.buildings[item].lifecycle?.deploys ?? [])
		.map((entry) => ({ building: entry.building, tile: { x: tile.x + entry.dx, y: tile.y + entry.dy } }));
}

/** I materiali di `cost` che mancano in `stock`, con la quantità mancante; vuoto se c'è tutto. */
export function missingMaterials(stock, cost)
{
	return Object.fromEntries(Object.entries(cost)
		.map(([material, amount]) => [material, amount - (stock[material] ?? 0)])
		.filter(([, lack]) => lack > 0));
}

/**
 * Che cosa si piazza prima dell'atterraggio: l'edificio sempre disponibile che porta il carico
 * (il Modulo d'Atterraggio), finché il sito non ha edifici. Dopo, null.
 * @returns {{ item: string, layer: string } | null}
 */
export function landingItem(state, data)
{
	if(state.buildings.length > 0)
	{
		return null;
	}
	const entry = Object.entries(data.buildings)
		.find(([, building]) => building.alwaysAvailable && building.lifecycle?.deliversCargo);
	return entry ? { item: entry[0], layer: entry[1].placement.layer } : null;
}

/** Prima dell'atterraggio si mette sul sito solo ciò che atterra: per il resto il motivo `notLanded`, altrimenti null. */
export function landingProblem(state, data, item)
{
	const landing = landingItem(state, data);
	return landing && landing.item !== item ? { reason: "notLanded", data: { item } } : null;
}

/** Le caselle del sito su cui stanno edifici e robot al lavoro, per strato. */
export function occupiedTiles(state, data)
{
	const occupied = new Set(state.robots.map((robot) => `${robot.layer}:${robot.x}:${robot.y}`));
	for(const building of state.buildings)
	{
		for(const part of partsOf(data, building.building, building, building.layer))
		{
			occupied.add(`${part.layer}:${part.x}:${part.y}`);
		}
	}
	return occupied;
}

/**
 * I problemi di una casella comuni a edifici e robot: fuori dal sito, nascosta, occupata, con una risorsa; o null.
 * `hidden`: la casella può essere nascosta (la parte di sotto di un condotto verticale, che la rivela).
 */
export function freeTileProblem(state, occupied, part, hidden = false)
{
	const { size, resources } = state.site;
	const where = { x: part.x, y: part.y, layer: part.layer };
	if(part.x < 0 || part.y < 0 || part.x >= size.x || part.y >= size.y)
	{
		return { reason: "outsideSite", data: where };
	}
	if(!hidden && !isRevealed(state, part.x, part.y, part.layer))
	{
		return { reason: "notRevealed", data: where };
	}
	if(occupied.has(`${part.layer}:${part.x}:${part.y}`))
	{
		return { reason: "occupied", data: where };
	}
	const resource = resources.find((r) => r.x === part.x && r.y === part.y && r.layer === part.layer);
	if(resource)
	{
		return { reason: "resource", data: { ...where, resource: resource.type } };
	}
	return null;
}

/**
 * Il problema di una casella per un edificio, o null. `levelled`: la casella deve essere spianata;
 * `hidden`: può essere nascosta.
 */
function tileProblem(state, occupied, part, { levelled, hidden })
{
	const problem = freeTileProblem(state, occupied, part, hidden);
	if(problem)
	{
		return problem;
	}
	const { size, layers } = state.site;
	const where = { x: part.x, y: part.y, layer: part.layer };
	const leveling = layers[part.layer][part.x + part.y * size.x];
	if(morphology(leveling) === "inaccessible")
	{
		return { reason: "inaccessible", data: where };
	}
	if(levelled && leveling !== LEVELING.levelled)
	{
		return { reason: "notLevelled", data: where };
	}
	return null;
}

/** Se uno studio completato sblocca l'edificio. */
function isUnlocked(state, data, item)
{
	return state.studies.completed.some((study) => data.studies[study].unlocks.buildings.includes(item));
}

/** I problemi che non dipendono dalle caselle: disponibilità, strato, limite, costo. */
function itemProblem(state, data, item, layer)
{
	const building = data.buildings[item];
	if(!building)
	{
		return { reason: "unknownItem", data: { item } };
	}
	// Mai ciò che si dispiega; il resto se è sempre disponibile o lo sblocca uno studio completato.
	if(building.deployedOnly || !(building.alwaysAvailable || isUnlocked(state, data, item)))
	{
		return { reason: "notAvailable", data: { item } };
	}
	const notLanded = landingProblem(state, data, item);
	if(notLanded)
	{
		return notLanded;
	}
	if(layer !== building.placement.layer)
	{
		return { reason: "wrongLayer", data: { item, layer: building.placement.layer } };
	}
	const limit = building.placement.limit ?? 0;
	if(limit > 0 && state.buildings.filter((b) => b.building === item).length >= limit)
	{
		return { reason: "limit", data: { item, limit } };
	}
	const missing = missingMaterials(state.stock, building.placement.cost ?? {});
	if(Object.keys(missing).length > 0)
	{
		return { reason: "missingMaterials", data: { item, materials: missing } };
	}
	return null;
}

/**
 * Ogni casella dell'edificio e degli edifici che dispiega, con il suo problema (null se va bene).
 * Le parti nello strato più alto chiedono terreno spianato se `levelGround` (vero se non indicato);
 * le parti dispiegate no, perché il dispiegamento spiana le sue caselle. Nessuna parte va su una casella inaccessibile.
 * La parte di sotto di un passaggio fra strati (`verticalPassage`) può stare su una casella nascosta: è lui che la rivela.
 * @returns {{ x: number, y: number, layer: string, problem: object | null }[]}
 */
export function previewPlacement(state, data, item, tile, layer)
{
	const building = data.buildings[item];
	if(!building)
	{
		return [];
	}
	const occupied = occupiedTiles(state, data);
	const own = partsOf(data, item, tile, layer).map((part) => ({
		part,
		levelled: part.top && building.placement.levelGround !== false,
		hidden: !part.top && building.verticalPassage === true
	}));
	const deployed = deploymentsOf(data, item, tile).flatMap((deployment) =>
		partsOf(data, deployment.building, deployment.tile, layer).map((part) => ({ part, levelled: false, hidden: false }))
	);
	return [...own, ...deployed].map(({ part, ...rules }) => ({
		x: part.x,
		y: part.y,
		layer: part.layer,
		problem: tileProblem(state, occupied, part, rules)
	}));
}

/** "ok" oppure { reason, data }. */
export function checkPlacement(state, data, item, tile, layer)
{
	const problem = itemProblem(state, data, item, layer)
		?? previewPlacement(state, data, item, tile, layer).find((part) => part.problem)?.problem;
	return problem ?? OK;
}
