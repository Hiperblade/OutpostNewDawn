/**
 * I comandi sugli edifici piazzati (docs/core/map.md, "core/buildings"; il loro effetto in docs/core/production.md):
 * precedenza e interruttore.
 * Restituiscono "ok" oppure { reason, data }; se il motivo c'è, lo stato non cambia.
 */

import { OK } from "../map/placement.js";
import { PRECEDENCES } from "../production/work.js";

/** L'edificio con quell'id, oppure il motivo `unknownBuilding`. */
function find(state, id)
{
	return state.buildings.find((building) => building.id === id) ?? { reason: "unknownBuilding", data: { id } };
}

/** La precedenza di un edificio o di un cantiere: "high", "normal" o "low". */
export function checkPrecedence(state, id, value)
{
	if(!PRECEDENCES.includes(value))
	{
		return { reason: "invalidPrecedence", data: { value } };
	}
	const building = find(state, id);
	return building.reason ? building : OK;
}

export function setPrecedence(state, id, value)
{
	find(state, id).precedence = value;
}

/** Acceso o spento: chi è spento non lavora e non consuma. */
export function checkSwitch(state, id)
{
	const building = find(state, id);
	return building.reason ? building : OK;
}

export function setSwitch(state, id, on)
{
	find(state, id).on = on;
}
