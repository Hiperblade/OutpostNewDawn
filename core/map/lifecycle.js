/**
 * Il ciclo di vita dell'edificio (docs/core/map.md): piazzamento e completamento.
 * Si chiamano dopo checkPlacement: qui non si controlla niente.
 */

import { LEVELING } from "./site-generator.js";
import { partsOf, deploymentsOf } from "./placement.js";

function addStock(state, materials)
{
	for(const [material, amount] of Object.entries(materials))
	{
		state.stock[material] = (state.stock[material] ?? 0) + amount;
	}
}

/** Toglie i materiali dalle scorte: chi chiama ha già controllato che ci siano. */
export function removeStock(state, materials)
{
	for(const [material, amount] of Object.entries(materials))
	{
		state.stock[material] -= amount;
	}
}

/** Un nuovo edificio, ancora cantiere. */
function addConstruction(state, item, tile, layer)
{
	const building = { id: state.nextBuildingId++, building: item, x: tile.x, y: tile.y, layer, construction: { points: 0 } };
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
	return addConstruction(state, item, tile, layer);
}

/**
 * Il cantiere diventa edificio: dispiega gli edifici di `deploys` come cantieri, spianando le loro caselle,
 * e consegna `delivers` e il carico iniziale.
 * @param {(fact: object) => void} addFact
 */
export function completeBuilding(state, data, building, addFact)
{
	const { lifecycle } = data.buildings[building.building];
	building.construction = null;
	const { size, layers } = state.site;
	for(const deployment of deploymentsOf(data, building.building, building))
	{
		// Si spiana solo lo strato più alto, come chiede il piazzamento.
		for(const part of partsOf(data, deployment.building, deployment.tile, building.layer).filter((part) => part.top))
		{
			layers[part.layer][part.x + part.y * size.x] = LEVELING.levelled;
		}
		addConstruction(state, deployment.building, deployment.tile, building.layer);
	}
	addStock(state, lifecycle?.delivers ?? {});
	if(lifecycle?.deliversCargo)
	{
		addStock(state, state.cargo);
		addFact({ type: "cargoDelivered", building: building.id, materials: { ...state.cargo } });
		state.cargo = {};
	}
	addFact({ type: "buildingCompleted", building: building.id, item: building.building });
}
