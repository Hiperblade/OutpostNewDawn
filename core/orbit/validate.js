/**
 * Il controllo dei posti per orbita (docs/data/sites.md, docs/core/mission.md): `orbitSlots` di un tipo di pianeta o di
 * una missione è { orbita: numero di posti }, con le orbite di `data/orbit.json`.
 */

/** Riporta con `report(where, message)` ogni orbita sconosciuta e ogni numero di posti che non è un intero ≥ 0. */
export function checkOrbitSlots(where, orbitSlots, data, report)
{
	for(const [orbit, count] of Object.entries(orbitSlots ?? {}))
	{
		if(!(orbit in data.orbit.orbits))
		{
			report(where, `l'orbita "${orbit}" non esiste`);
		}
		else if(!(Number.isInteger(count) && count >= 0))
		{
			report(`${where}.${orbit}`, `${count} non è un numero di posti`);
		}
	}
}
