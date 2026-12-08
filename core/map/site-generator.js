/**
 * Il generatore del sito (docs/data/sites.md): dal seme e dai parametri del terreno ricava
 * la morfologia dei tre strati. Funzione pura: lo stesso sito dà sempre lo stesso risultato.
 */

import { createRandom } from "../random.js";

/** La spianatura che il generatore assegna a ogni morfologia (turni di Ruspa mancanti). */
export const LEVELING = { levelled: 0, clear: 1, rough: 2, impervious: 4, inaccessible: 8 };

export const LAYERS = ["surface", "underground", "deep"];

/**
 * La morfologia di una spianatura: il nome della fascia in cui cade (GLOSSARY.md, "Spianatura").
 * 0 spianata, 1 sgombra, 2 accidentata, 3-4 impervia, 5-8 inaccessibile.
 * @returns {"levelled" | "clear" | "rough" | "impervious" | "inaccessible"}
 */
export function morphology(leveling)
{
	return leveling <= 2 ? ["levelled", "clear", "rough"][leveling] : leveling <= 4 ? "impervious" : "inaccessible";
}

/**
 * Genera un sito.
 * @param {{ id: string, size?: { x: number, y: number }, seed: number, terrain?: object }} site il file del sito
 * @param {object} data i dati del gioco
 * @param {{ planetType?: string, environment?: object }} [options] il tipo di pianeta, se non è quello
 *   del pianeta che elenca il sito, e i modificatori ambientali che cambiano quelli del tipo
 * @returns {{ seed: number, size: { x: number, y: number }, layers: Record<string, Uint8Array>,
 *   resources: { type: string, layer: string, x: number, y: number }[], landing: { x: number, y: number } }}
 *   il seme usato, la spianatura delle caselle per strato, le risorse e la zona d'atterraggio
 */
export function generateSite(site, data, options = {})
{
	const size = site.size ?? data.rules.siteSize;
	const counts = resourceCounts(site, data, options);
	for(let seed = site.seed; seed < site.seed + MAX_SEEDS; seed++)
	{
		const random = createRandom(seed).next;
		const layers = {};
		for(const layer of LAYERS)
		{
			const params = site.terrain?.[layer] ?? data.rules.terrainDefaults[layer];
			layers[layer] = generateLayer(size, params, random);
		}
		const resources = placeResources(size, counts, data, random);
		const landing = findLanding(size, layers.surface, resources, data.rules.playableSite);
		if(landing)
		{
			return { seed, size, layers, resources, landing };
		}
	}
	throw new Error(`sito "${site.id}": nessun seme giocabile fra ${site.seed} e ${site.seed + MAX_SEEDS - 1}`);
}

/** Quanti semi provare, a partire da quello del sito, prima di arrendersi. */
const MAX_SEEDS = 50;

/**
 * Le regole dei siti giocabili (rules.playableSite) controllate su un sito generato.
 * @returns {{ landing: boolean, metalNear: boolean, noResourceOnBorder: boolean }}
 */
export function checkPlayable(site, rules)
{
	const border = rules.resourceBorder;
	const noResourceOnBorder = site.resources.every((resource) =>
		resource.x >= border && resource.y >= border
		&& resource.x < site.size.x - border && resource.y < site.size.y - border);
	if(!site.landing)
	{
		return { landing: false, metalNear: false, noResourceOnBorder };
	}
	const occupied = new Set(site.resources.map((resource) => resource.x + resource.y * site.size.x));
	const landing = isLandable(site.landing.x, site.landing.y, rules.landingArea, site.size, site.layers.surface, occupied);
	const metals = site.resources.filter((resource) => resource.type === "metal");
	const metalNear = hasMetalNear(metals, landingCenter(site.landing.x, site.landing.y, rules.landingArea), rules.metalWithin);
	return { landing, metalNear, noResourceOnBorder };
}

/** Il centro della zona d'atterraggio che ha l'angolo in alto a sinistra in (x, y). */
function landingCenter(x, y, side)
{
	return { x: x + (side - 1) / 2, y: y + (side - 1) / 2 };
}

function hasMetalNear(metals, center, within)
{
	return metals.some((metal) => Math.hypot(metal.x - center.x, metal.y - center.y) <= within);
}

/**
 * La zona d'atterraggio (angolo in alto a sinistra): un quadrato senza risorse e senza caselle
 * inaccessibili in superficie, con un giacimento di metallo entro la distanza fissata dal suo centro.
 * Fra quelle buone si sceglie la più vicina al centro della mappa; null se non ce n'è nessuna.
 */
function findLanding(size, surface, resources, rules)
{
	const side = rules.landingArea;
	const occupied = new Set(resources.map((resource) => resource.x + resource.y * size.x));
	const metals = resources.filter((resource) => resource.type === "metal");
	let best = null;
	let bestDistance = Infinity;
	for(let y = 0; y + side <= size.y; y++)
	{
		for(let x = 0; x + side <= size.x; x++)
		{
			const center = landingCenter(x, y, side);
			const distance = Math.hypot(center.x - (size.x - 1) / 2, center.y - (size.y - 1) / 2);
			if(distance >= bestDistance || !isLandable(x, y, side, size, surface, occupied))
			{
				continue;
			}
			if(hasMetalNear(metals, center, rules.metalWithin))
			{
				best = { x, y };
				bestDistance = distance;
			}
		}
	}
	return best;
}

function isLandable(x, y, side, size, surface, occupied)
{
	for(let dy = 0; dy < side; dy++)
	{
		for(let dx = 0; dx < side; dx++)
		{
			const cell = x + dx + (y + dy) * size.x;
			if(occupied.has(cell) || surface[cell] === LEVELING.inaccessible)
			{
				return false;
			}
		}
	}
	return true;
}

/**
 * Quante risorse di ogni tipo: metallo, minerali e radioattivi secondo l'abbondanza del tipo di pianeta;
 * fumarole e Nidi secondo l'abbondanza di base per modificatore ambientale / 50; poi
 * `rules.playableSite.pointsOfInterest` punti di interesse.
 */
function resourceCounts(site, data, options)
{
	const typeId = options.planetType ?? data.planets.planets.find((planet) => planet.sites.includes(site.id))?.type;
	const planetType = data.planets.planetTypes[typeId];
	if(!planetType)
	{
		throw new Error(`sito "${site.id}": tipo di pianeta sconosciuto "${typeId}"`);
	}
	const environment = { ...planetType.environment, ...options.environment };
	const counts = { ...planetType.abundance };
	for(const [type, linked] of Object.entries(data.planets.linkedAbundance))
	{
		counts[type] = Math.round(linked.base * environment[linked.modifier] / 50);
	}
	// I punti di interesse, in superficie, per ultimi: lo stesso numero su ogni sito.
	counts.pointOfInterest = data.rules.playableSite.pointsOfInterest;
	return counts;
}

/** Piazza le risorse a caso, una sola per casella su tutti gli strati e lontano dal bordo. */
function placeResources(size, counts, data, random)
{
	const border = data.rules.playableSite.resourceBorder;
	const width = size.x - 2 * border;
	const height = size.y - 2 * border;
	const taken = new Set();
	const resources = [];
	for(const [type, count] of Object.entries(counts))
	{
		for(let placed = 0; placed < count && taken.size < width * height; )
		{
			const x = border + Math.floor(random() * width);
			const y = border + Math.floor(random() * height);
			const cell = x + y * size.x;
			if(!taken.has(cell))
			{
				taken.add(cell);
				resources.push({ type, layer: data.resources[type].layer, x, y });
				placed++;
			}
		}
	}
	return resources;
}

/** Morfologia di uno strato: rumore a zone, piegato dalla forma, poi tagliato secondo le percentuali. */
function generateLayer(size, params, random)
{
	const shape = SHAPES[params.shape];
	if(!shape)
	{
		throw new Error(`forma del terreno sconosciuta "${params.shape}"`);
	}
	return cut(shape(size, Math.max(1, params.scale), random), params);
}

/**
 * Le forme: ognuna dà un valore per casella; dopo il taglio i valori bassi sono sgombri
 * e quelli alti inaccessibili.
 */
export const SHAPES = {
	/** Macchie sparse. */
	patches: (size, scale, random) => layered(size, scale, scale, random),
	/** Creste lunghe nel verso della y, come un canyon: alte dove il rumore stirato passa per il mezzo. */
	ridges: (size, scale, random) =>
	{
		const values = layered(size, scale, scale * 4, random);
		return values.map((value) => 1 - Math.abs(2 * value - 1));
	},
	/** Una conca piana al centro: il valore cresce con la distanza dal centro. */
	basin: (size, scale, random) =>
	{
		const values = layered(size, scale, scale, random);
		return values.map((value, cell) =>
		{
			const dx = (cell % size.x) / (size.x - 1) - 0.5;
			const dy = Math.floor(cell / size.x) / (size.y - 1) - 0.5;
			return value * 0.5 + Math.hypot(dx, dy) * 2;
		});
	},
	/**
	 * Isole piane fra zone inaccessibili. Il valore è alto lungo i confini fra le isole, dove i due centri
	 * più vicini sono quasi alla stessa distanza: i confini formano una rete unita, che diventa il mare.
	 * Il bordo della mappa conta come mare aperto.
	 */
	islands: (size, scale, random) =>
	{
		const spacing = scale * 3;
		const margin = Math.max(1, Math.min(scale / 2, size.x / 8, size.y / 8));
		// Centri d'isola distanti fra loro almeno `spacing`, perché le isole restino separate.
		const centers = new CenterGrid(spacing);
		for(let attempt = 0; attempt < 30 * size.x * size.y / (spacing * spacing); attempt++)
		{
			const x = margin + random() * (size.x - 2 * margin);
			const y = margin + random() * (size.y - 2 * margin);
			if(centers.nearest(x, y)[0] >= spacing)
			{
				centers.add(x, y);
			}
		}
		const values = layered(size, scale, scale, random);
		return values.map((value, cell) =>
		{
			const x = cell % size.x;
			const y = Math.floor(cell / size.x);
			const toBorder = Math.min(x, y, size.x - 1 - x, size.y - 1 - y);
			const shore = toBorder < margin ? (margin - toBorder) * spacing : 0;
			const [first, second] = centers.nearest(x, y);
			const nearBoundary = second === Infinity ? 0 : 1 - (second - first) / spacing;
			return nearBoundary + shore / scale + value * 0.1;
		});
	}
};

/**
 * Punti divisi in celle quadrate di lato `cellSize`, per trovare in fretta i più vicini.
 * I centri d'isola sono distanti almeno `cellSize` e fitti, quindi basta guardare le celle vicine.
 */
class CenterGrid
{
	constructor(cellSize)
	{
		this.cellSize = cellSize;
		this.cells = new Map();
		this.count = 0;
	}

	add(x, y)
	{
		const key = this.key(Math.floor(x / this.cellSize), Math.floor(y / this.cellSize));
		if(!this.cells.has(key))
		{
			this.cells.set(key, []);
		}
		this.cells.get(key).push([x, y]);
		this.count++;
	}

	/** Le distanze dai due punti più vicini, dal più vicino; Infinity dove mancano. */
	nearest(x, y)
	{
		let best = Infinity;
		let second = Infinity;
		if(this.count === 0)
		{
			return [best, second];
		}
		const cellX = Math.floor(x / this.cellSize);
		const cellY = Math.floor(y / this.cellSize);
		const limit = Math.min(this.count, 2);
		const found = () => (limit === 1 ? best : second);
		// Si allarga l'anello di celle finché quello successivo non può più avere punti più vicini.
		for(let ring = 0; ring * this.cellSize <= found() + this.cellSize; ring++)
		{
			for(let dy = -ring; dy <= ring; dy++)
			{
				for(let dx = -ring; dx <= ring; dx++)
				{
					if(Math.max(Math.abs(dx), Math.abs(dy)) !== ring)
					{
						continue;
					}
					for(const [px, py] of this.cells.get(this.key(cellX + dx, cellY + dy)) ?? [])
					{
						const distance = Math.hypot(x - px, y - py);
						if(distance < best)
						{
							second = best;
							best = distance;
						}
						else if(distance < second)
						{
							second = distance;
						}
					}
				}
			}
		}
		return [best, second];
	}

	key(cellX, cellY)
	{
		return `${cellX},${cellY}`;
	}
}

/** Rumore su due ottave: le zone della scala indicata con un po' di dettaglio più fine. */
function layered(size, scaleX, scaleY, random)
{
	const coarse = noise(size, scaleX, scaleY, random);
	const fine = noise(size, Math.max(1, scaleX / 3), Math.max(1, scaleY / 3), random);
	return coarse.map((value, cell) => (value + fine[cell] * 0.35) / 1.35);
}

/**
 * Assegna la morfologia secondo l'ordine dei valori: i più bassi sgombri, poi accidentati,
 * impervi e in cima gli inaccessibili, ciascuno nella sua percentuale esatta.
 */
function cut(values, params)
{
	const order = Array.from(values.keys()).sort((a, b) => values[a] - values[b] || a - b);
	const total = values.length;
	const inaccessible = Math.round(total * params.inaccessible / 100);
	const impervious = Math.round(total * params.impervious / 100);
	const rough = Math.round(total * params.rough / 100);
	const clear = total - inaccessible - impervious - rough;
	const result = new Uint8Array(total);
	order.forEach((cell, rank) =>
	{
		if(rank < clear)
		{
			result[cell] = LEVELING.clear;
		}
		else if(rank < clear + rough)
		{
			result[cell] = LEVELING.rough;
		}
		else if(rank < clear + rough + impervious)
		{
			result[cell] = LEVELING.impervious;
		}
		else
		{
			result[cell] = LEVELING.inaccessible;
		}
	});
	return result;
}

/** Rumore a valori: una griglia di valori casuali ogni `cellX` × `cellY` caselle, interpolata dolcemente. */
function noise(size, cellX, cellY, random)
{
	const gridX = Math.ceil(size.x / cellX) + 2;
	const gridY = Math.ceil(size.y / cellY) + 2;
	const grid = Float64Array.from({ length: gridX * gridY }, () => random());
	const values = new Float64Array(size.x * size.y);
	for(let y = 0; y < size.y; y++)
	{
		const gy = y / cellY;
		const iy = Math.floor(gy);
		const fy = smooth(gy - iy);
		for(let x = 0; x < size.x; x++)
		{
			const gx = x / cellX;
			const ix = Math.floor(gx);
			const fx = smooth(gx - ix);
			const at = (dx, dy) => grid[(ix + dx) + (iy + dy) * gridX];
			const top = at(0, 0) + (at(1, 0) - at(0, 0)) * fx;
			const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * fx;
			values[x + y * size.x] = top + (bottom - top) * fy;
		}
	}
	return values;
}

function smooth(t)
{
	return t * t * (3 - 2 * t);
}
