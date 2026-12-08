/**
 * Zone di atterraggio consigliate (GLOSSARY.md), dai giacimenti visibili.
 *
 * Per ogni giacimento di metallo visibile si cerca quello di minerali visibile più vicino: la zona è a metà
 * fra i due. Punteggio (più basso è meglio): distanza fra metallo e minerali, più metà della distanza dal
 * radioattivo più vicino e metà di quella dalla fumarola più vicina, al massimo `maxExtra` caselle ciascuna.
 * Un tipo che non è visibile da nessuna parte non conta. Si tengono le `count` migliori i cui cerchi
 * (raggio `radius`) non si sovrappongono. Valori in rules.json, `landingZones`.
 */

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function nearest(point, list)
{
	let best = null;
	let bestDistance = Infinity;
	for(const candidate of list)
	{
		const d = distance(point, candidate);
		if(d < bestDistance)
		{
			best = candidate;
			bestDistance = d;
		}
	}
	return { position: best, distance: bestDistance };
}

/**
 * I tipi di risorsa che i satelliti in orbita rendono visibili.
 * @returns {Set<string>}
 */
function detectedTypes(state, data)
{
	return new Set(state.orbit.satellites.flatMap((satellite) => data.buildings[satellite.building]?.operation?.detects ?? []));
}

/**
 * Le risorse visibili. Per ora solo quelle rilevate dai satelliti: le caselle rivelate arrivano con l'atterraggio.
 */
function visibleResources(state, data)
{
	const detected = detectedTypes(state, data);
	return state.site.resources.filter((resource) => detected.has(resource.type));
}

/**
 * @returns {{ rank: number, x: number, y: number, distance: number, metal: object, mineral: object,
 *   radioactive: object | null, fumarole: object | null }[]}
 */
export function landingZones(state, data)
{
	const { count, radius, maxExtra, edge } = data.rules.landingZones;
	const { size } = state.site;
	const byType = { metal: [], mineral: [], radioactive: [], fumarole: [] };
	for(const { type, x, y } of visibleResources(state, data))
	{
		byType[type]?.push({ x, y });
	}

	const candidates = [];
	for(const metal of byType.metal)
	{
		const mineral = nearest(metal, byType.mineral);
		if(!mineral.position)
		{
			continue;
		}
		const center = { x: Math.round((metal.x + mineral.position.x) / 2), y: Math.round((metal.y + mineral.position.y) / 2) };
		if(center.x < edge || center.y < edge || center.x >= size.x - edge || center.y >= size.y - edge)
		{
			continue;
		}
		const zone = { ...center, distance: mineral.distance, metal, mineral: mineral.position, radioactive: null, fumarole: null };
		let score = mineral.distance;
		for(const type of ["radioactive", "fumarole"])
		{
			if(byType[type].length > 0)
			{
				const near = nearest(center, byType[type]);
				score += Math.min(near.distance, maxExtra) / 2;
				if(near.distance <= maxExtra)
				{
					zone[type] = near.position;
				}
			}
		}
		candidates.push({ zone, score });
	}
	candidates.sort((a, b) => a.score - b.score);

	const zones = [];
	for(const { zone } of candidates)
	{
		if(zones.length < count && zones.every((other) => distance(other, zone) > radius * 2))
		{
			zones.push({ rank: zones.length + 1, ...zone });
		}
	}
	return zones;
}
