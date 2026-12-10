/**
 * Il ciclo di vita dell'edificio (docs/core/map.md): piazzamento e completamento.
 * Si chiamano dopo checkPlacement: qui non si controlla niente.
 */

import { LEVELING, LAYERS } from "./site-generator.js";
import { partsOf, deploymentsOf } from "./placement.js";
import { revealTiles, discoverResources } from "./reveal.js";
import { addDiscovery } from "../research/research.js";
import { tileIndex } from "./tiles.js";
import { addStock, removeStock } from "../colony/stock.js";
import { openSlots } from "../orbit/orbit.js";
import { leaveDebris } from "./debris.js";

/** Un nuovo edificio, ancora cantiere, con l'integrità piena. */
function addConstruction(state, data, item, tile, layer)
{
	const building = {
		id: state.nextBuildingId++,
		building: item,
		x: tile.x,
		y: tile.y,
		layer,
		construction: { points: 0 },
		integrity: data.rules.maintenance.maxIntegrity,
		// La precedenza scelta dal giocatore e l'interruttore (docs/core/production.md).
		precedence: "normal",
		on: true
	};
	state.buildings.push(building);
	return building;
}

/**
 * Apre il cantiere e paga il costo di piazzamento. Il Modulo d'Atterraggio scende con i RoboWorker
 * del carico, che lo costruiscono; il resto del carico arriva al completamento.
 * @returns l'edificio piazzato
 */
export function placeItem(state, data, item, tile, layer)
{
	const { placement, lifecycle } = data.buildings[item];
	removeStock(state, placement.cost ?? {});
	if(lifecycle?.deliversCargo && state.cargo.roboWorker)
	{
		addStock(state, { roboWorker: state.cargo.roboWorker });
		delete state.cargo.roboWorker;
	}
	return addConstruction(state, data, item, tile, layer);
}

/**
 * Il cantiere diventa edificio: spiana le caselle di tutte le sue parti e rivela quelle sotto lo strato più alto,
 * dispiega gli edifici di `deploys` come cantieri, spianando le loro caselle,
 * consegna `delivers` e il carico iniziale, rivela le caselle intorno alla parte più bassa (`revealsNearTiles`).
 * @param {{ addFact: (fact: object) => void, deliver: (materials: object) => void }} turn i fatti del resoconto e
 *   le consegne del registro del turno (createLedger)
 */
export function completeBuilding(state, data, building, { addFact, deliver })
{
	const { lifecycle } = data.buildings[building.building];
	building.construction = null;
	const { size, layers } = state.site;
	const parts = partsOf(data, building.building, building, building.layer);
	for(const part of parts)
	{
		layers[part.layer][tileIndex(size, part.x, part.y)] = LEVELING.levelled;
	}
	for(const deployment of deploymentsOf(data, building.building, building))
	{
		// Si spiana solo lo strato più alto, come chiede il piazzamento.
		for(const part of partsOf(data, deployment.building, deployment.tile, building.layer).filter((part) => part.top))
		{
			layers[part.layer][tileIndex(size, part.x, part.y)] = LEVELING.levelled;
		}
		addConstruction(state, data, deployment.building, deployment.tile, building.layer);
	}
	deliver(lifecycle?.delivers ?? {});
	if(lifecycle?.deliversCargo)
	{
		deliver(state.cargo);
		addFact({ type: "cargoDelivered", building: building.id, materials: { ...state.cargo } });
		discoverCargo(state, data, addFact);
		state.cargo = {};
	}
	if(lifecycle?.revealsNearTiles)
	{
		revealAround(state, data, building, lifecycle.revealsNearTiles, addFact);
	}
	// Dopo i dintorni (che hanno il loro fatto), le caselle delle parti di sotto ancora nascoste.
	for(const part of parts.filter((each) => !each.top))
	{
		discoverResources(state, data, revealTiles(state, part, 0, part.layer), part.layer, addFact);
	}
	if(lifecycle?.opensSlots)
	{
		openSlots(state, lifecycle.opensSlots, addFact);
	}
	addFact({ type: "buildingCompleted", building: building.id, item: building.building });
}

/** Le voci del carico che sono anche scoperte (come le Capsule Criogeniche) diventano scoperte all'atterraggio. */
function discoverCargo(state, data, addFact)
{
	for(const item of Object.keys(state.cargo).filter((each) => each in data.discoveries))
	{
		if(addDiscovery(state, item))
		{
			addFact({ type: "discovery", id: item });
		}
	}
}

/** Rivela le caselle intorno alla parte più bassa dell'edificio, nel suo strato, e registra le scoperte. */
function revealAround(state, data, building, radius, addFact)
{
	const parts = partsOf(data, building.building, building, building.layer);
	const lowest = parts.reduce((low, part) => (LAYERS.indexOf(part.layer) > LAYERS.indexOf(low.layer) ? part : low));
	const tiles = revealTiles(state, lowest, radius, lowest.layer);
	if(tiles.length > 0)
	{
		addFact({ type: "tilesRevealed", building: building.id, layer: lowest.layer, tiles });
		discoverResources(state, data, tiles, lowest.layer, addFact);
	}
}

/**
 * Toglie integrità a un edificio; a 0 l'edificio è distrutto, tutte le parti insieme, e lascia le Macerie.
 * Un edificio indistruttibile non si danneggia.
 * @param {(fact: object) => void} addFact
 * @returns {boolean} se l'edificio è stato distrutto
 */
export function damageBuilding(state, data, building, amount, addFact)
{
	if(data.buildings[building.building].indestructible)
	{
		return false;
	}
	building.integrity = Math.max(0, building.integrity - amount);
	if(building.integrity > 0)
	{
		return false;
	}
	state.buildings.splice(state.buildings.indexOf(building), 1);
	leaveDebris(state, data, building);
	addFact({ type: "buildingDestroyed", building: building.id, item: building.building });
	return true;
}
