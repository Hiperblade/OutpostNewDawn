/**
 * La mappa orbitale e i lanci (docs/core/orbit.md): i posti sugli anelli, i satelliti con la loro vita, i lanci dei
 * Silos. La griglia è quella di `data/orbit.json`; lo stato tiene solo ciò che cambia.
 *
 * `state.orbit` = { slots, satellites, components, opened, openGroups, launchesUsed, nextId }:
 * - `slots`: [{ type, x, y, orbit } | { type, x, y, group }], i posti generati alla creazione (quelli dei gruppi sono
 *   chiusi finché un edificio con `opensSlots` non apre il gruppo, e il gruppo entra in `openGroups`);
 * - `satellites`: [{ id, building, x, y, turnsLeft }]; `components`: [{ id, building, x, y }], i pezzi della navicella;
 * - `opened`: se la mappa orbitale è aperta (dal primo edificio completato che produce lanci);
 * - `launchesUsed`: i lanci usati prima del turno che si gioca.
 */

import { createRandom } from "../random.js";
import { itemProblem, OK } from "../map/placement.js";
import { ORBIT, isOrbital, usableSlots } from "./orbital.js";
import { removeStock } from "../colony/stock.js";

/** Il flusso che producono i Silos di Lancio: un lancio. */
export const LAUNCH = "launch";

/** Se piazzare un oggetto consuma un lancio. */
export const needsLaunch = (data, item) => data.buildings[item]?.placement.launch === true;

/** Il centro della mappa orbitale, dove sta il pianeta. */
export const orbitCenter = ({ size }) => ({ x: Math.floor(size.x / 2), y: Math.floor(size.y / 2) });

/** Se l'orbita ha posti fissi (`fixed`, i tipi dei posti) invece di un numero di posti che decide la partita. */
export const hasFixedSlots = (data, orbit) => Array.isArray(data.orbit.orbits[orbit].fixed);

/** I tipi di posto degli anelli: il nome di ogni orbita senza posti fissi e i posti fissi delle altre. */
export const ringSlotTypes = (data) => Object.keys(data.orbit.orbits).flatMap((orbit) => data.orbit.orbits[orbit].fixed ?? [orbit]);

/** I tipi dei posti di un'orbita, in ordine: quelli fissi, oppure tanti posti col nome dell'orbita quanti ne dice la partita. */
const slotTypes = (data, mission, orbit) => (hasFixedSlots(data, orbit)
	? data.orbit.orbits[orbit].fixed
	: Array.from({ length: slotCount(data, mission, orbit) }, () => orbit));

/** I posti di un'orbita senza posti fissi: la missione, poi il tipo di pianeta, poi `data/orbit.json`. */
function slotCount(data, mission, orbit)
{
	return mission.orbitSlots?.[orbit] ?? defaultSlotCount(data, mission.planet, orbit);
}

/** I posti di un'orbita senza la missione: il tipo di pianeta, poi `data/orbit.json`. */
function defaultSlotCount(data, planetId, orbit)
{
	const planet = data.planets.planets.find(({ id }) => id === planetId);
	return data.planets.planetTypes[planet.type].orbitSlots?.[orbit] ?? data.orbit.orbits[orbit].slots;
}

/** Per l'editor, i posti di ogni orbita senza posti fissi sul pianeta, senza la missione: { <orbita>: numero }. */
export const defaultOrbitSlots = (data, planetId) => Object.fromEntries(Object.keys(data.orbit.orbits)
	.filter((orbit) => !hasFixedSlots(data, orbit)).map((orbit) => [orbit, defaultSlotCount(data, planetId, orbit)]));

/**
 * La mappa orbitale di una nuova partita, senza satelliti: i posti di ogni anello ad angoli regolari, con una rotazione
 * presa dal seme del sito; quelli dei gruppi alle loro coordinate. I posti di un anello hanno il tipo dell'orbita, o il
 * loro se l'orbita ha posti fissi.
 */
export function createOrbit(data, mission, seed)
{
	const random = createRandom(seed);
	const center = orbitCenter(data.orbit);
	const slots = [];
	for(const [orbit, { ring }] of Object.entries(data.orbit.orbits))
	{
		const types = slotTypes(data, mission, orbit);
		const start = random.next() * 2 * Math.PI;
		types.forEach((type, index) =>
		{
			const angle = start + (2 * Math.PI * index) / types.length;
			const tile = { x: Math.round(center.x + ring * Math.cos(angle)), y: Math.round(center.y + ring * Math.sin(angle)) };
			if(!slots.some((slot) => slot.x === tile.x && slot.y === tile.y))
			{
				slots.push({ type, ...tile, orbit });
			}
		});
	}
	for(const [group, { slots: groupSlots }] of Object.entries(data.orbit.groups ?? {}))
	{
		slots.push(...groupSlots.map(({ type, x, y }) => ({ type, x, y, group })));
	}
	return { slots, satellites: [], components: [], opened: false, openGroups: [], launchesUsed: 0, nextId: 1 };
}

/** Il satellite o il componente in un posto, o undefined. */
const objectAt = (orbit, tile) => [...orbit.satellites, ...orbit.components].find((each) => each.x === tile.x && each.y === tile.y);

/** Il posto su una casella, o undefined. */
const slotAt = (orbit, tile) => orbit.slots.find((slot) => slot.x === tile.x && slot.y === tile.y);

/** I posti liberi di un tipo (quello che un satellite richiede). */
export const freeSlots = (state, type) => usableSlots(state.orbit).filter((slot) => slot.type === type && !objectAt(state.orbit, slot));

/** I posti liberi del tipo che un oggetto orbitale richiede. */
const freeSlotsFor = (state, data, item) => freeSlots(state, data.buildings[item].placement.requires);

/**
 * Apre i posti di un gruppo (lo Scalo orbitale, al completamento del primo Spazioporto): restano aperti anche se
 * l'edificio viene distrutto. Il fatto `slotsOpened` solo la prima volta.
 */
export function openSlots(state, group, addFact)
{
	if(!state.orbit.openGroups.includes(group))
	{
		state.orbit.openGroups.push(group);
		addFact({ type: "slotsOpened", group });
	}
}

/** I gruppi che gli edifici completati hanno aperto: per un salvataggio vecchio. */
export const groupsOpenedBy = (state, data) => [...new Set(state.buildings.filter((building) => !building.construction)
	.map((building) => data.buildings[building.building].lifecycle?.opensSlots).filter(Boolean))];

/** Mette in orbita un satellite in un posto, con la vita piena. */
function addSatellite(state, data, item, tile)
{
	state.orbit.satellites.push({ id: state.orbit.nextId++, building: item, x: tile.x, y: tile.y, turnsLeft: data.buildings[item].lifecycle.lifetime });
}

/**
 * Mette in orbita i satelliti del carico (o di un salvataggio vecchio), ciascuno su un posto libero a caso del tipo che
 * richiede. Restituisce quelli senza posto, per oggetto: restano in Rimessa.
 */
export function putInOrbit(state, data, items, seed)
{
	const random = createRandom(seed);
	const left = {};
	for(const [item, amount] of Object.entries(items))
	{
		for(let count = 0; count < amount; count++)
		{
			const free = freeSlotsFor(state, data, item);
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

/**
 * Per un salvataggio di prima dei posti fissi: toglie i posti vecchi delle orbite che ora hanno posti fissi, mette quelli
 * fissi (come alla creazione, con il seme del sito) e ci sposta i satelliti che c'erano, con la vita che gli resta, nel
 * primo posto libero del loro tipo. Restituisce quelli senza posto, per oggetto: restano in Rimessa. Un'orbita che ha
 * già i posti fissi resta com'è.
 */
export function refitFixedSlots(state, data, mission, seed)
{
	const types = new Set(ringSlotTypes(data));
	const stale = (slot) => slot?.orbit !== undefined && !types.has(slot.type);
	const moving = state.orbit.satellites.filter((satellite) => stale(slotAt(state.orbit, satellite)));
	const refitted = new Set(state.orbit.slots.filter(stale).map((slot) => slot.orbit));
	state.orbit.satellites = state.orbit.satellites.filter((satellite) => !moving.includes(satellite));
	state.orbit.slots = [...state.orbit.slots.filter((slot) => !stale(slot)),
		...createOrbit(data, mission, seed).slots.filter((slot) => refitted.has(slot.orbit))];
	const left = {};
	for(const satellite of moving)
	{
		const [free] = freeSlotsFor(state, data, satellite.building);
		if(free)
		{
			state.orbit.satellites.push({ ...satellite, x: free.x, y: free.y });
		}
		else
		{
			left[satellite.building] = (left[satellite.building] ?? 0) + 1;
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
	const slot = usableSlots(state.orbit).find((each) => each.x === tile.x && each.y === tile.y);
	if(!slot)
	{
		return { reason: "wrongTile", data: where };
	}
	if(objectAt(state.orbit, tile))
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

/** Se un oggetto orbitale è un satellite: ha una vita. Gli altri sono componenti della navicella. */
const isSatellite = (data, item) => Boolean(data.buildings[item].lifecycle?.lifetime);

/**
 * Lancia: toglie l'oggetto dal magazzino o dalla Rimessa e il propellente, usa un lancio, mette in orbita il satellite
 * (con la vita piena) o il componente della navicella (senza vita).
 */
export function launch(state, data, item, tile)
{
	removeStock(state, data.buildings[item].placement.cost ?? {});
	useLaunch(state);
	if(isSatellite(data, item))
	{
		addSatellite(state, data, item, tile);
	}
	else
	{
		state.orbit.components.push({ id: state.orbit.nextId++, building: item, x: tile.x, y: tile.y });
	}
}

/** I posti di un gruppo aperto con il componente che c'è (l'oggetto, o null). */
const dockOf = (orbit, group) => orbit.slots.filter((slot) => slot.group === group)
	.map(({ type, x, y }) => ({ type, x, y, item: orbit.components.find((each) => each.x === x && each.y === y)?.building ?? null }));

/** Se tutti i posti di un gruppo hanno il loro componente. */
const isFull = (orbit, group) => dockOf(orbit, group).every((slot) => slot.item !== null);

/** Lo Scalo della navicella: il primo gruppo aperto pieno, altrimenti il primo aperto; undefined se nessuno è aperto. */
const shipGroup = (orbit) => orbit.openGroups.find((group) => isFull(orbit, group)) ?? orbit.openGroups[0];

/**
 * "ok" oppure { reason, data }: la navicella parte se lo Scalo ha tutti i posti pieni. I motivi: `dockClosed` se non
 * c'è un gruppo aperto, `shipIncomplete` { missing } con i tipi dei posti vuoti.
 */
export function checkLaunchShip(state)
{
	const group = shipGroup(state.orbit);
	if(group === undefined)
	{
		return { reason: "dockClosed", data: {} };
	}
	const missing = dockOf(state.orbit, group).filter((slot) => slot.item === null).map((slot) => slot.type);
	return missing.length === 0 ? OK : { reason: "shipIncomplete", data: { missing } };
}

/** Lancia la navicella dopo checkLaunchShip: i componenti dello Scalo lasciano i posti, le navicelle lanciate salgono di 1. */
export function launchShip(state)
{
	const docked = dockOf(state.orbit, shipGroup(state.orbit));
	state.orbit.components = state.orbit.components.filter((component) => !docked.some((slot) => slot.x === component.x && slot.y === component.y));
	state.outcome.shipsLaunched += 1;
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

/** Lo Scalo per l'interfaccia: null se chiuso, altrimenti { group, slots: [{ type, item }], used, total }. */
function dockStatus(orbit)
{
	const group = shipGroup(orbit);
	if(group === undefined)
	{
		return null;
	}
	const slots = dockOf(orbit, group).map(({ type, item }) => ({ type, item }));
	return { group, slots, used: slots.filter((slot) => slot.item !== null).length, total: slots.length };
}

/**
 * La mappa orbitale per l'interfaccia: aperta o no, la griglia con il centro del pianeta, i lanci disponibili e usati,
 * per orbita i posti occupati sui totali (e `fixedSlots`: per un'orbita con posti fissi ogni posto con l'oggetto del
 * satellite e la sua vita, o null; per le altre null), i posti aperti con l'id dell'oggetto che c'è (`object`, o null), i satelliti
 * con la vita residua (`expiring` se è già arrivato l'avviso della fine), i componenti, e lo Scalo orbitale: null se è
 * chiuso, altrimenti il gruppo, i posti con il componente (`item`, o null) e quanti sono pieni sui totali.
 */
export function orbitStatus(state, data, launches)
{
	const { orbit } = state;
	const slots = usableSlots(orbit).map(({ type, x, y, orbit: ring, group }) => ({
		type, x, y, ...(ring ? { orbit: ring } : { group }), object: objectAt(orbit, { x, y })?.id ?? null
	}));
	return {
		open: orbit.opened,
		size: data.orbit.size,
		center: orbitCenter(data.orbit),
		planetRadius: data.orbit.planetRadius,
		launches: { available: availableLaunches(state, launches), used: orbit.launchesUsed },
		orbits: Object.keys(data.orbit.orbits).map((name) =>
		{
			const ring = slots.filter((slot) => slot.orbit === name);
			const fixedSlots = hasFixedSlots(data, name) ? ring.map(({ type, x, y }) =>
			{
				const satellite = objectAt(orbit, { x, y });
				return { type, item: satellite?.building ?? null, turnsLeft: satellite?.turnsLeft ?? null };
			}) : null;
			return { orbit: name, used: ring.filter((slot) => slot.object !== null).length, total: ring.length, fixedSlots };
		}),
		slots,
		satellites: orbit.satellites.map(({ id, building, x, y, turnsLeft }) => ({
			id, building, x, y, turnsLeft,
			orbit: slotAt(orbit, { x, y })?.orbit ?? null,
			expiring: turnsLeft <= data.rules.warnings.satelliteExpiryTurns
		})),
		components: orbit.components.map(({ id, building, x, y }) => ({ id, building, x, y })),
		dock: dockStatus(orbit)
	};
}
