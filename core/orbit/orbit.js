/**
 * La mappa orbitale e i lanci (docs/core/orbit.md): i posti sugli anelli, i satelliti con la loro vita, i lanci dei
 * Silos. La griglia è quella di `data/orbit.json`; lo stato tiene solo ciò che cambia.
 *
 * `state.orbit` = { slots, satellites, opened, launchesUsed, nextId }:
 * - `slots`: [{ type, x, y, orbit } | { type, x, y, group }], i posti generati alla creazione (quelli dei gruppi sono chiusi);
 * - `satellites`: [{ id, building, x, y, turnsLeft }];
 * - `opened`: se la mappa orbitale è aperta (dal primo edificio completato che produce lanci);
 * - `launchesUsed`: i lanci usati prima del turno che si gioca.
 */

import { createRandom } from "../random.js";
import { itemProblem, OK } from "../map/placement.js";
import { ORBIT, isOrbital } from "./orbital.js";
import { removeStock } from "../colony/stock.js";

/** Il flusso che producono i Silos di Lancio: un lancio. */
export const LAUNCH = "launch";

/** Se piazzare un oggetto consuma un lancio. */
export const needsLaunch = (data, item) => data.buildings[item]?.placement.launch === true;

/** Il centro della mappa orbitale, dove sta il pianeta. */
export const orbitCenter = ({ size }) => ({ x: Math.floor(size.x / 2), y: Math.floor(size.y / 2) });

/** I posti di un'orbita: la missione, poi il tipo di pianeta, poi `data/orbit.json`. */
function slotCount(data, mission, orbit)
{
	const planet = data.planets.planets.find(({ id }) => id === mission.planet);
	return mission.orbitSlots?.[orbit] ?? data.planets.planetTypes[planet.type].orbitSlots?.[orbit] ?? data.orbit.orbits[orbit].slots;
}

/**
 * La mappa orbitale di una nuova partita, senza satelliti: i posti di ogni anello ad angoli regolari, con una rotazione
 * presa dal seme del sito; quelli dei gruppi alle loro coordinate.
 */
export function createOrbit(data, mission, seed)
{
	const random = createRandom(seed);
	const center = orbitCenter(data.orbit);
	const slots = [];
	for(const [orbit, { ring }] of Object.entries(data.orbit.orbits))
	{
		const count = slotCount(data, mission, orbit);
		const start = random.next() * 2 * Math.PI;
		for(let index = 0; index < count; index++)
		{
			const angle = start + (2 * Math.PI * index) / count;
			const tile = { x: Math.round(center.x + ring * Math.cos(angle)), y: Math.round(center.y + ring * Math.sin(angle)) };
			if(!slots.some((slot) => slot.x === tile.x && slot.y === tile.y))
			{
				slots.push({ type: orbit, ...tile, orbit });
			}
		}
	}
	for(const [group, { slots: groupSlots }] of Object.entries(data.orbit.groups ?? {}))
	{
		slots.push(...groupSlots.map(({ type, x, y }) => ({ type, x, y, group })));
	}
	return { slots, satellites: [], opened: false, launchesUsed: 0, nextId: 1 };
}

/** I posti che si vedono e si usano: quelli delle orbite (i gruppi si aprono con lo Scalo orbitale, #23). */
const openSlots = (orbit) => orbit.slots.filter((slot) => slot.orbit !== undefined);

/** Il satellite in un posto, o undefined. */
const satelliteAt = (orbit, tile) => orbit.satellites.find((satellite) => satellite.x === tile.x && satellite.y === tile.y);

/** I posti liberi di un'orbita. */
export const freeSlots = (state, orbit) => openSlots(state.orbit).filter((slot) => slot.orbit === orbit && !satelliteAt(state.orbit, slot));

/** Mette in orbita un satellite in un posto, con la vita piena. */
function addSatellite(state, data, item, tile)
{
	state.orbit.satellites.push({ id: state.orbit.nextId++, building: item, x: tile.x, y: tile.y, turnsLeft: data.buildings[item].lifecycle.lifetime });
}

/**
 * Mette in orbita i satelliti del carico (o di un salvataggio vecchio), ciascuno su un posto libero a caso della sua
 * orbita. Restituisce quelli senza posto, per oggetto: restano in Rimessa.
 */
export function putInOrbit(state, data, items, seed)
{
	const random = createRandom(seed);
	const left = {};
	for(const [item, amount] of Object.entries(items))
	{
		for(let count = 0; count < amount; count++)
		{
			const free = freeSlots(state, data.buildings[item].placement.requires);
			if(free.length === 0)
			{
				left[item] = (left[item] ?? 0) + 1;
				continue;
			}
			addSatellite(state, data, item, free[Math.floor(random.next() * free.length)]);
		}
	}
	return left;
}

/** I lanci ancora disponibili: quelli del turno previsto (`launches`) meno quelli usati. */
const availableLaunches = (state, launches) => Math.max(0, launches - state.orbit.launchesUsed);

/** Se c'è un lancio libero: null, altrimenti il motivo `noLaunch`. `launches`: i lanci del turno previsto. */
export function launchProblem(state, launches)
{
	return availableLaunches(state, launches) > 0 ? null : { reason: "noLaunch", data: { launches: 0 } };
}

/** Usa un lancio. */
export function useLaunch(state)
{
	state.orbit.launchesUsed += 1;
}

/** Il problema di una casella della mappa orbitale per un satellite, o null. */
function slotProblem(state, data, item, tile)
{
	const { size } = data.orbit;
	const where = { x: tile.x, y: tile.y, map: ORBIT };
	if(tile.x < 0 || tile.y < 0 || tile.x >= size.x || tile.y >= size.y)
	{
		return { reason: "outsideSite", data: where };
	}
	const slot = openSlots(state.orbit).find((each) => each.x === tile.x && each.y === tile.y);
	if(!slot)
	{
		return { reason: "wrongTile", data: where };
	}
	if(satelliteAt(state.orbit, tile))
	{
		return { reason: "occupied", data: where };
	}
	const requires = data.buildings[item].placement.requires;
	return slot.type === requires ? null : { reason: "missingResource", data: { ...where, resource: requires } };
}

/**
 * "ok" oppure { reason, data }: se l'oggetto si può lanciare su quella casella della mappa orbitale. Prima i problemi
 * dell'oggetto (disponibilità, Rimessa, propellente), poi la casella, poi il lancio.
 */
export function checkLaunch(state, data, item, tile, launches)
{
	const building = data.buildings[item];
	if(!state.orbit.opened)
	{
		return { reason: "orbitClosed", data: { item } };
	}
	return itemProblem(state, data, item, building.placement.layer)
		?? slotProblem(state, data, item, tile)
		?? launchProblem(state, launches)
		?? OK;
}

/** L'anteprima di un lancio: la casella con il suo problema. */
export function previewLaunch(state, data, item, tile, launches)
{
	const problem = checkLaunch(state, data, item, tile, launches);
	return [{ x: tile.x, y: tile.y, layer: ORBIT, problem: problem === OK ? null : problem }];
}

/** Lancia: toglie l'oggetto dalla Rimessa e il propellente, usa un lancio, mette il satellite in orbita. */
export function launch(state, data, item, tile)
{
	removeStock(state, data.buildings[item].placement.cost ?? {});
	useLaunch(state);
	addSatellite(state, data, item, tile);
}

/** Se c'è un edificio completato che produce lanci: allora la mappa orbitale si apre, e resta aperta. */
export const opensOrbit = (state, data) => state.buildings.some((building) => !building.construction
	&& (data.buildings[building.building].operation?.production?.[LAUNCH] ?? 0) > 0);

/**
 * Il passo Orbite (docs/core/turn.md): i lanci del turno (prodotti dai Silos nel passo Lavoro), la mappa che si apre
 * col primo Silos completato, la vita dei satelliti con l'avviso e la fine.
 */
export function orbitStep(state, context)
{
	const { data, report } = context;
	report.orbit = { launches: state.stock[LAUNCH] ?? 0 };
	state.orbit.launchesUsed = 0;
	state.orbit.opened ||= opensOrbit(state, data);
	for(const satellite of [...state.orbit.satellites])
	{
		satellite.turnsLeft -= 1;
		// Un satellite che vive meno dell'avviso lo riceve al primo turno.
		const warning = Math.min(data.rules.warnings.satelliteExpiryTurns, data.buildings[satellite.building].lifecycle.lifetime - 1);
		if(satellite.turnsLeft === warning && warning > 0)
		{
			report.facts.push({ type: "satelliteExpiring", building: satellite.building, turns: warning });
		}
		if(satellite.turnsLeft <= 0)
		{
			state.orbit.satellites.splice(state.orbit.satellites.indexOf(satellite), 1);
			report.facts.push({ type: "satelliteExpired", building: satellite.building });
		}
	}
}

/**
 * La mappa orbitale per l'interfaccia: aperta o no, la griglia con il centro del pianeta, i lanci disponibili e usati,
 * per orbita i posti occupati sui totali, i posti aperti con il satellite che c'è, i satelliti con la vita residua
 * (`expiring` se è già arrivato l'avviso della fine).
 */
export function orbitStatus(state, data, launches)
{
	const { orbit } = state;
	const slots = openSlots(orbit).map(({ type, x, y, orbit: ring }) => ({ type, x, y, orbit: ring, satellite: satelliteAt(orbit, { x, y })?.id ?? null }));
	return {
		open: orbit.opened,
		size: data.orbit.size,
		center: orbitCenter(data.orbit),
		planetRadius: data.orbit.planetRadius,
		launches: { available: availableLaunches(state, launches), used: orbit.launchesUsed },
		orbits: Object.keys(data.orbit.orbits).map((name) =>
		{
			const ring = slots.filter((slot) => slot.orbit === name);
			return { orbit: name, used: ring.filter((slot) => slot.satellite !== null).length, total: ring.length };
		}),
		slots,
		satellites: orbit.satellites.map(({ id, building, x, y, turnsLeft }) => ({
			id, building, x, y, turnsLeft,
			orbit: data.buildings[building].placement.requires,
			expiring: turnsLeft <= data.rules.warnings.satelliteExpiryTurns
		}))
	};
}
