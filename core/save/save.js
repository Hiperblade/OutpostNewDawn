/**
 * Il salvataggio (docs/core/game.md, "Salvataggio"): il testo che va nello storage o in un file, le migrazioni fra
 * versioni del formato e il controllo che i dati abbiano ancora tutto ciò che lo stato cita.
 *
 * Un salvataggio è { version, summary, mission, cargo, lastReport, state }: `summary` { turn, mission, planet, site,
 * savedAt } basta per l'elenco degli slot; la missione c'è per intera, perché le missioni non stanno nei dati; `cargo`
 * è il carico di partenza, per ricominciare; `lastReport` il resoconto dell'ultimo turno giocato.
 *
 * Lo storage è un adapter (ADR 0004) con `read(key)` (il testo o null), `write(key, text)`, `remove(key)`, `list()`.
 */

import { withCargoRules } from "../cargo/cargo.js";
import { baseEnvironment } from "../events/environment.js";
import { initialEvents, eventsOf } from "../events/events.js";
import { createOrbit, putInOrbit, opensOrbit, groupsOpenedBy, refitFixedSlots, hasFixedSlots } from "../orbit/orbit.js";
import { initialStudies } from "../research/research.js";

/** La versione del formato che questo codice scrive. */
export const FORMAT_VERSION = 6;

/**
 * Le migrazioni, in ordine: la migrazione `i` porta un salvataggio dalla versione `i` alla `i + 1`; riceve il
 * salvataggio e i dati del gioco. Ognuna ha il suo test (tests/core/game/saves.test.js).
 */
export const MIGRATIONS = [
	// 0 → 1: il salvataggio non aveva il resoconto dell'ultimo turno.
	(save) => ({ ...save, lastReport: save.lastReport ?? null }),
	// 1 → 2: lo stato non aveva i modificatori ambientali né gli eventi (docs/core/events.md).
	(save, data) => ({
		...save,
		state: { ...save.state, environment: baseEnvironment(data, save.mission), events: initialEvents() }
	}),
	// 2 → 3: l'orbita aveva solo l'elenco dei satelliti; ora ha i posti, e i satelliti un posto e la vita (docs/core/orbit.md).
	// Un'orbita che ha già i posti resta com'è. Gli studi prendono i rimossi e le rimozioni della missione.
	(save, data) => ({
		...save,
		state: withMissionStudies(save.state.orbit.slots ? save.state : withOrbit(structuredClone(save.state), data, save.mission), data, save.mission)
	}),
	// 3 → 4: l'orbita di osservazione ha due posti fissi, il posto minerario e il posto termico (docs/core/orbit.md).
	(save, data) => withFixedSlots(structuredClone(save), data),
	// 4 → 5: le Macerie degli edifici distrutti (docs/core/map.md), nessuna nei salvataggi vecchi.
	(save) =>
	{
		const migrated = structuredClone(save);
		migrated.state.site.debris ??= [];
		return migrated;
	},
	// 5 → 6: la missione dà le regole del Carico per categoria e per voce, al posto delle categorie da scegliere.
	(save) => ({ ...save, mission: withCargoRules(save.mission) })
];

/**
 * Il salvataggio con i posti fissi (docs/core/orbit.md): i satelliti che non entrano vanno in Rimessa, e la missione non
 * cambia più il numero di quei posti.
 */
function withFixedSlots(save, data)
{
	const { state, mission } = save;
	for(const [item, amount] of Object.entries(refitFixedSlots(state, data, mission, state.seeds.site)))
	{
		state.stock[item] = (state.stock[item] ?? 0) + amount;
	}
	if(mission.orbitSlots)
	{
		const kept = Object.entries(mission.orbitSlots).filter(([orbit]) => !hasFixedSlots(data, orbit));
		mission.orbitSlots = Object.fromEntries(kept);
		if(kept.length === 0)
		{
			delete mission.orbitSlots;
		}
	}
	return save;
}

/** Lo stato con gli studi rimossi e le rimozioni della missione, se non li aveva; i completati restano quelli giocati. */
function withMissionStudies(state, data, mission)
{
	const { removed, excluded } = initialStudies(data, mission);
	return { ...state, studies: { removed, excluded, ...state.studies } };
}

/** Lo stato con la mappa orbitale nuova: i satelliti vecchi su posti liberi della loro orbita; quelli senza posto in Rimessa. */
function withOrbit(state, data, mission)
{
	const satellites = {};
	for(const { building } of state.orbit.satellites)
	{
		satellites[building] = (satellites[building] ?? 0) + 1;
	}
	state.orbit = { ...createOrbit(data, mission, state.seeds.site), opened: opensOrbit(state, data), openGroups: groupsOpenedBy(state, data) };
	for(const [item, amount] of Object.entries(putInOrbit(state, data, satellites, state.seeds.game)))
	{
		state.stock[item] = (state.stock[item] ?? 0) + amount;
	}
	return state;
}

/** Gli slot manuali e quello del salvataggio automatico. */
export const SAVE_SLOTS = [1, 2, 3, 4, 5];
export const AUTOSAVE = "auto";

const keyOf = (slot) => `save.${slot}`;

/** Se `slot` è uno slot manuale (1-5): il salvataggio automatico lo scrive e lo cancella solo la Partita. */
export const isManualSlot = (slot) => SAVE_SLOTS.includes(slot);

/** Il testo di un salvataggio. `savedAt`: millisecondi, dall'orologio dato da fuori. */
export function serialize({ state, mission, cargo, lastReport, savedAt })
{
	const summary = { turn: state.turn, mission: mission.id, planet: state.site.planet, site: state.site.id, savedAt };
	return JSON.stringify({ version: FORMAT_VERSION, summary, mission, cargo, lastReport, state });
}

/**
 * Il salvataggio letto dal testo, portato alla versione di adesso e controllato sui dati:
 * { mission, cargo, lastReport, state } oppure { reason, data } con i motivi `corrupt`, `versionTooNew` { version } e
 * `missingData` { kind, ids }.
 */
export function deserialize(text, data)
{
	let save;
	try
	{
		save = JSON.parse(text);
	}
	catch
	{
		return { reason: "corrupt", data: {} };
	}
	// Un salvataggio senza versione è della versione 0, la prima.
	const version = save?.version ?? 0;
	if(!save || typeof save !== "object" || !Number.isInteger(version) || typeof save.state?.site !== "object" || typeof save.mission !== "object")
	{
		return { reason: "corrupt", data: {} };
	}
	if(version > FORMAT_VERSION)
	{
		return { reason: "versionTooNew", data: { version } };
	}
	let current;
	let missing;
	try
	{
		current = MIGRATIONS.slice(version).reduce((each, migrate) => migrate(each, data), save);
		missing = missingData(current, data);
	}
	catch
	{
		// Uno stato che non ha la forma di uno stato.
		return { reason: "corrupt", data: {} };
	}
	if(missing)
	{
		return { reason: "missingData", data: missing };
	}
	const { mission, cargo, lastReport, state } = current;
	return { mission, cargo: cargo ?? {}, lastReport: lastReport ?? null, state };
}

/** Il primo gruppo di id che lo stato cita e i dati non hanno, { kind, ids }, o null. */
function missingData({ state, cargo, mission }, data)
{
	const cited = {
		sites: [state.site.id],
		planets: [state.site.planet],
		buildings: [...[...state.buildings, ...state.orbit.satellites, ...state.site.debris].map((each) => each.building)],
		studies: [...state.studies.completed, ...state.studies.queue],
		recipes: state.production.order,
		materials: [...Object.keys(state.stock), ...state.robots.map((each) => each.type)],
		// Il carico ha edifici e materiali.
		cargo: [...Object.keys(state.cargo), ...Object.keys(cargo ?? {})],
		// Gli eventi in corso devono esserci fra quelli della missione.
		events: state.events.active.map((entry) => entry.id)
	};
	const exists = {
		planets: (id) => data.planets.planets.some((planet) => planet.id === id),
		cargo: (id) => id in data.buildings || id in data.materials,
		events: (id) => id in eventsOf(data, mission)
	};
	for(const [kind, ids] of Object.entries(cited))
	{
		const has = exists[kind] ?? ((id) => id in data[kind]);
		const absent = [...new Set(ids.filter((id) => !has(id)))];
		if(absent.length > 0)
		{
			return { kind, ids: absent };
		}
	}
	return null;
}

/** Scrive il testo nello slot. */
export const writeSave = (storage, slot, text) => storage.write(keyOf(slot), text);

/** Il testo dello slot, o null se è vuoto. */
export const readSave = (storage, slot) => storage.read(keyOf(slot)) ?? null;

export const removeSave = (storage, slot) => storage.remove(keyOf(slot));

/**
 * Gli slot, prima il salvataggio automatico poi i manuali: { slot, summary }, con `summary` null se lo slot è vuoto
 * o il testo non si legge.
 */
export function listSaves(storage)
{
	return [AUTOSAVE, ...SAVE_SLOTS].map((slot) => ({ slot, summary: summaryOf(readSave(storage, slot)) }));
}

function summaryOf(text)
{
	try
	{
		return text ? JSON.parse(text).summary ?? null : null;
	}
	catch
	{
		return null;
	}
}

const CAMPAIGNS_KEY = "campaigns";

/** L'avanzamento delle campagne, { <campagna>: [missioni vinte] }; vuoto se non c'è o non si legge. */
export function readCampaignProgress(storage)
{
	try
	{
		return JSON.parse(storage.read(CAMPAIGNS_KEY) ?? "{}") ?? {};
	}
	catch
	{
		return {};
	}
}

export function writeCampaignProgress(storage, progress)
{
	storage.write(CAMPAIGNS_KEY, JSON.stringify(progress));
}
