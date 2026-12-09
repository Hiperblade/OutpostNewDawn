/**
 * I selettori di edifici (docs/core/events.md, "Selettori"): campi facoltativi, validi tutti insieme. La stessa forma
 * vale per gli effetti degli eventi e per la misura `buildings` degli obiettivi.
 */

import { buildingStatus } from "./status.js";
import { LAYERS } from "../map/site-generator.js";

/**
 * I campi di un selettore di edifici e che cosa vale ciascuno, con i tipi delle misure (core/mission/measures/index.js):
 * una raccolta dei dati, "buildingCategory" o l'elenco dei valori. `resource` seleziona invece le risorse.
 */
export const SELECTOR_KINDS = {
	building: "buildings", layer: LAYERS, staffed: [true, false], consumes: "materials", produces: "materials",
	category: "buildingCategory", state: ["built", "active", "stopped"]
};

/** Il rischio di un edificio (docs/data/buildings.md): 1 se non lo dice. */
export const riskOf = (data, building) => data.buildings[building.building].risk ?? 1;

/** Se l'edificio ha nel lavoro dell'ultimo turno lo stato chiesto: `active` ha lavorato, `stopped` no. */
function hasState(building, work, wanted)
{
	if(wanted === "built")
	{
		return true;
	}
	if(!work)
	{
		return false;
	}
	return (buildingStatus(building, work) === "active") === (wanted === "active");
}

/**
 * Gli edifici completati che rispondono al selettore. `state` ("built", "active", "stopped") legge il lavoro
 * dell'ultimo turno (`work`, per id): senza lavoro un edificio non è né attivo né fermo.
 * @param {{ building?: string, layer?: string, staffed?: boolean, consumes?: string, produces?: string,
 *   category?: string, state?: "built" | "active" | "stopped" }} selector
 */
export function selectBuildings(state, data, selector = {}, work = null)
{
	const { building, layer, staffed, consumes, produces, category, state: wanted = "built" } = selector;
	return state.buildings.filter((each) =>
	{
		const item = data.buildings[each.building];
		const operation = item.operation ?? {};
		return !each.construction
			&& (building === undefined || each.building === building)
			&& (layer === undefined || each.layer === layer)
			&& (staffed === undefined || (operation.staff > 0) === staffed)
			&& (consumes === undefined || consumes in (operation.consumption ?? {}))
			&& (produces === undefined || produces in (operation.production ?? {}))
			&& (category === undefined || item.category === category)
			&& hasState(each, work?.[each.id], wanted);
	});
}
