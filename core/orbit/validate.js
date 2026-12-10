/**
 * Il controllo dei posti per orbita (docs/data/sites.md, docs/core/mission.md): `orbitSlots` di un tipo di pianeta o di
 * una missione è { orbita: numero di posti }, con le orbite di `data/orbit.json`; e il controllo degli anelli.
 */

import { ORBIT } from "./orbital.js";
import { orbitCenter, hasFixedSlots, ringSlotTypes } from "./orbit.js";

/** Quanto un posto di un gruppo deve stare lontano da un anello, in caselle: più di un posto arrotondato. */
const RING_CLEARANCE = 1.5;

/** Il massimo dei posti di un anello: due per casella di raggio, così due posti non cadono sulla stessa casella. */
export const maxSlots = (ring) => ring * 2;

/**
 * Riporta ogni anello di `data/orbit.json` sul pianeta o fuori dalla mappa, o con troppi posti; ogni posto dei gruppi
 * fuori dalla mappa, sul pianeta o su un anello.
 */
export function checkOrbitData(orbit, report)
{
	const half = Math.min(orbit.size.x, orbit.size.y) / 2;
	const center = orbitCenter(orbit);
	const rings = Object.values(orbit.orbits).map(({ ring }) => ring);
	for(const [group, { slots }] of Object.entries(orbit.groups ?? {}))
	{
		slots.forEach(({ x, y }, index) =>
		{
			const distance = Math.hypot(x - center.x, y - center.y);
			if(x < 0 || y < 0 || x >= orbit.size.x || y >= orbit.size.y || distance <= orbit.planetRadius
				|| rings.some((ring) => Math.abs(distance - ring) < RING_CLEARANCE))
			{
				report(`orbit.groups.${group}.slots.${index}`, "un posto di un gruppo sta nella mappa, fuori dal pianeta e lontano dagli anelli");
			}
		});
	}
	for(const [name, { ring, slots, fixed }] of Object.entries(orbit.orbits))
	{
		if(!(ring > orbit.planetRadius && ring < half))
		{
			report(`orbit.orbits.${name}`, `l'anello ${ring} deve stare fra il pianeta (${orbit.planetRadius}) e il bordo (${half})`);
		}
		const hasCount = slots !== undefined;
		const hasFixed = fixed !== undefined;
		if(hasCount === hasFixed)
		{
			report(`orbit.orbits.${name}`, "un'orbita ha un numero di posti (`slots`) oppure i suoi posti fissi (`fixed`)");
		}
		if((slots ?? fixed?.length ?? 0) > maxSlots(ring))
		{
			report(`orbit.orbits.${name}`, `al massimo ${maxSlots(ring)} posti sull'anello ${ring}`);
		}
	}
}

/**
 * Riporta ogni edificio con `opensSlots` che non nomina un gruppo di `data/orbit.json`, e ogni oggetto della mappa
 * orbitale che non richiede un'orbita, un posto fisso o un tipo di posto di un gruppo.
 */
export function checkOrbitalBuildings(data, report)
{
	const slotTypes = new Set([...ringSlotTypes(data),
		...Object.values(data.orbit.groups ?? {}).flatMap(({ slots }) => slots.map(({ type }) => type))]);
	for(const [id, building] of Object.entries(data.buildings))
	{
		const group = building.lifecycle?.opensSlots;
		if(group !== undefined && !(group in (data.orbit.groups ?? {})))
		{
			report(`buildings.${id}.lifecycle.opensSlots`, `il gruppo di posti "${group}" non esiste`);
		}
		if(building.placement.map === ORBIT && !slotTypes.has(building.placement.requires))
		{
			report(`buildings.${id}.placement.requires`, `"${building.placement.requires}" non è un'orbita né un posto fisso né un posto di un gruppo`);
		}
	}
}

/**
 * Riporta con `report(where, message)` ogni orbita sconosciuta o con posti fissi, e ogni numero di posti che non è un
 * intero fra 0 e il massimo dell'anello.
 */
export function checkOrbitSlots(where, orbitSlots, data, report)
{
	for(const [orbit, count] of Object.entries(orbitSlots ?? {}))
	{
		if(!(orbit in data.orbit.orbits))
		{
			report(where, `l'orbita "${orbit}" non esiste`);
		}
		else if(hasFixedSlots(data, orbit))
		{
			report(`${where}.${orbit}`, `l'orbita "${orbit}" ha posti fissi: il loro numero non si cambia`);
		}
		else if(!(Number.isInteger(count) && count >= 0 && count <= maxSlots(data.orbit.orbits[orbit].ring)))
		{
			report(`${where}.${orbit}`, `${count} non è un numero di posti (al massimo ${maxSlots(data.orbit.orbits[orbit].ring)})`);
		}
	}
}
