/**
 * Il controllo dei posti per orbita (docs/data/sites.md, docs/core/mission.md): `orbitSlots` di un tipo di pianeta o di
 * una missione è { orbita: numero di posti }, con le orbite di `data/orbit.json`; e il controllo degli anelli.
 */

/** Il massimo dei posti di un anello: due per casella di raggio, così due posti non cadono sulla stessa casella. */
export const maxSlots = (ring) => ring * 2;

/** Riporta ogni anello di `data/orbit.json` sul pianeta o fuori dalla mappa, o con troppi posti. */
export function checkOrbitData(orbit, report)
{
	const half = Math.min(orbit.size.x, orbit.size.y) / 2;
	for(const [name, { ring, slots }] of Object.entries(orbit.orbits))
	{
		if(!(ring > orbit.planetRadius && ring < half))
		{
			report(`orbit.orbits.${name}`, `l'anello ${ring} deve stare fra il pianeta (${orbit.planetRadius}) e il bordo (${half})`);
		}
		if(slots > maxSlots(ring))
		{
			report(`orbit.orbits.${name}`, `al massimo ${maxSlots(ring)} posti sull'anello ${ring}`);
		}
	}
}

/** Riporta con `report(where, message)` ogni orbita sconosciuta e ogni numero di posti che non è un intero fra 0 e il massimo dell'anello. */
export function checkOrbitSlots(where, orbitSlots, data, report)
{
	for(const [orbit, count] of Object.entries(orbitSlots ?? {}))
	{
		if(!(orbit in data.orbit.orbits))
		{
			report(where, `l'orbita "${orbit}" non esiste`);
		}
		else if(!(Number.isInteger(count) && count >= 0 && count <= maxSlots(data.orbit.orbits[orbit].ring)))
		{
			report(`${where}.${orbit}`, `${count} non è un numero di posti (al massimo ${maxSlots(data.orbit.orbits[orbit].ring)})`);
		}
	}
}
