/**
 * Il piazzamento (docs/core/map.md): un solo controllo, usato sia per l'anteprima sia per il comando.
 *
 * Restituisce "ok" oppure { reason, data }. L'anteprima dà ogni casella occupata, parti dispiegate
 * comprese, con il suo problema; il controllo è il primo problema dell'anteprima.
 */

import { LAYERS, LEVELING, morphology } from "./site-generator.js";
import { isRevealed } from "./reveal.js";
import { tileIndex, tileKey } from "./tiles.js";
import { missingMaterials } from "../colony/stock.js";
import { isAvailable } from "../research/research.js";
import { ORBIT, placementLayer, usableSlots } from "../orbit/orbital.js";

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
	const occupied = new Set(state.robots.map((robot) => tileKey(robot.layer, robot.x, robot.y)));
	for(const building of state.buildings)
	{
		for(const part of partsOf(data, building.building, building, building.layer))
		{
			occupied.add(tileKey(part.layer, part.x, part.y));
		}
	}
	return occupied;
}

/** L'edificio che ha una parte nella casella (x, y) dello strato, o undefined. */
export function buildingAt(state, data, tile, layer)
{
	return state.buildings.find((building) => partsOf(data, building.building, building, building.layer)
		.some((part) => part.x === tile.x && part.y === tile.y && part.layer === layer));
}

/**
 * I problemi di una casella comuni a edifici e robot: fuori dal sito, nascosta, occupata, con una risorsa; o null.
 * @param {{ hidden?: boolean, requires?: string | null }} [rules] `hidden`: la casella può essere nascosta
 *   (la parte di sotto di un condotto verticale, che la rivela); `requires`: sulla casella deve esserci
 *   una risorsa di quel tipo (il punto di piazzamento di una miniera), e allora non è un problema
 */
export function freeTileProblem(state, occupied, part, { hidden = false, requires = null } = {})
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
	if(occupied.has(tileKey(part.layer, part.x, part.y)))
	{
		return { reason: "occupied", data: where };
	}
	const resource = resources.find((r) => r.x === part.x && r.y === part.y && r.layer === part.layer);
	if(requires && resource?.type !== requires)
	{
		return { reason: "missingResource", data: { ...where, resource: requires } };
	}
	if(resource && !requires)
	{
		return { reason: "resource", data: { ...where, resource: resource.type } };
	}
	return null;
}

/**
 * Il problema di una casella per un edificio, o null. `levelled`: la casella deve essere spianata;
 * `hidden` e `requires` come in freeTileProblem.
 */
function tileProblem(state, occupied, part, { levelled, hidden, requires })
{
	const problem = freeTileProblem(state, occupied, part, { hidden, requires });
	if(problem)
	{
		return problem;
	}
	const { size, layers } = state.site;
	const where = { x: part.x, y: part.y, layer: part.layer };
	const leveling = layers[part.layer][tileIndex(size, part.x, part.y)];
	// La casella di una risorsa richiesta accoglie il suo edificio qualunque sia il terreno.
	if(morphology(leveling) === "inaccessible" && !requires)
	{
		return { reason: "inaccessible", data: where };
	}
	if(levelled && leveling !== LEVELING.levelled)
	{
		return { reason: "notLevelled", data: where };
	}
	return null;
}

/**
 * I problemi che non dipendono dalle caselle: disponibilità, robot, strato, limite, costo. Un edificio che si piazza
 * solo con un robot (`placement.robot`, le miniere col RoboMiner) ha il motivo `needsRobot`, se non lo piazza `robot`.
 */
export function itemProblem(state, data, item, layer, robot)
{
	const building = data.buildings[item];
	if(!building)
	{
		return { reason: "unknownItem", data: { item } };
	}
	// Mai ciò che si dispiega; il resto se è sempre disponibile o lo sblocca uno studio completato.
	if(building.deployedOnly || !isAvailable(state, data, "building", item))
	{
		return { reason: "notAvailable", data: { item } };
	}
	const notLanded = landingProblem(state, data, item);
	if(notLanded)
	{
		return notLanded;
	}
	if(building.placement.robot && building.placement.robot !== robot)
	{
		return { reason: "needsRobot", data: { item, robot: building.placement.robot } };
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
 * la parte sulla risorsa richiesta (`requires`) va bene anche su terreno inaccessibile;
 * le parti dispiegate no, perché il dispiegamento spiana le sue caselle. Nessuna parte va su una casella inaccessibile.
 * La parte di sotto di un passaggio fra strati (`verticalPassage`) può stare su una casella nascosta: è lui che la rivela;
 * così anche le parti di sotto di chi ha `placement.hiddenBelow` (il pozzo di una miniera).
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
		hidden: !part.top && (building.verticalPassage === true || building.placement.hiddenBelow === true),
		// La risorsa richiesta sta sul punto di piazzamento, nello strato dell'edificio.
		requires: part.top && part.x === tile.x && part.y === tile.y ? building.placement.requires ?? null : null
	}));
	const deployed = deploymentsOf(data, item, tile).flatMap((deployment) =>
		partsOf(data, deployment.building, deployment.tile, layer).map((part) => ({ part, levelled: false, hidden: false, requires: null }))
	);
	return [...own, ...deployed].map(({ part, ...rules }) => ({
		x: part.x,
		y: part.y,
		layer: part.layer,
		problem: tileProblem(state, occupied, part, rules)
	}));
}

/**
 * Gli edifici che si possono scegliere per uno strato del sito, o per la mappa orbitale (`ORBIT`): quelli sbloccati
 * (o sempre disponibili) di quella mappa, mai quelli dispiegati e quelli che piazza un robot, in ordine di priorità.
 * Ciascuno con il problema che non dipende dalle caselle (atterraggio, limite, costo), o null.
 * @returns {{ item: string, problem: object | null }[]}
 */
export function buildableItems(state, data, layer)
{
	return Object.entries(data.buildings)
		.filter(([item, building]) => placementLayer(data, item) === layer && !building.deployedOnly
			// Sulla mappa orbitale i satelliti sempre, i componenti della navicella solo con lo Scalo orbitale aperto.
			&& (layer !== ORBIT || building.placement.requires in data.orbit.orbits
				|| usableSlots(state.orbit).some((slot) => slot.type === building.placement.requires)) && !building.placement.robot
			&& isAvailable(state, data, "building", item))
		.sort(([, a], [, b]) => a.priority - b.priority)
		.map(([item, building]) => ({ item, problem: itemProblem(state, data, item, building.placement.layer) }));
}

/** "ok" oppure { reason, data }. `robot`: il robot che piazza l'edificio, se c'è. */
export function checkPlacement(state, data, item, tile, layer, { robot = null } = {})
{
	const problem = itemProblem(state, data, item, layer, robot)
		?? previewPlacement(state, data, item, tile, layer).find((part) => part.problem)?.problem;
	return problem ?? OK;
}
