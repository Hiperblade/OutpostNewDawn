/**
 * La Partita (docs/core/game.md): il solo punto d'ingresso al core per l'interfaccia e per i test.
 *
 * Lo stato è un oggetto semplice, che si scrive in JSON. La Partita non lo cambia mai sul posto:
 * ogni turno lavora su una copia e poi la congela, così chi lo legge non può toccarlo.
 */

import { generateSite } from "../map/site-generator.js";
import { landingZones } from "../map/landing-zones.js";
import { checkPlacement, previewPlacement, landingItem, OK } from "../map/placement.js";
import { placeItem } from "../map/lifecycle.js";
import { createRandom } from "../random.js";
import { runTurn, forecast } from "../turn/turn.js";

/**
 * @param {{ mission: object, cargo?: Record<string, number>, data: object, seed: number }} options
 *   `cargo`: le voci del carico e le quantità; se manca vale quello della missione.
 *   `seed`: il seme della partita; quello del sito sta nel file del sito.
 * @returns {Game}
 */
export function createGame({ mission, cargo = mission.cargo ?? {}, data, seed })
{
	const site = generateSite(data.sites[mission.site], data);
	const state = {
		mission: mission.id,
		turn: 0,
		seeds: { site: site.seed, game: seed },
		random: createRandom(seed).getState(),
		site: {
			id: mission.site,
			planet: mission.planet,
			size: site.size,
			layers: Object.fromEntries(Object.entries(site.layers).map(([layer, cells]) => [layer, Array.from(cells)])),
			resources: site.resources,
			landing: site.landing,
			// La superficie è tutta rivelata; qui le caselle rivelate degli altri strati.
			revealed: { underground: [], deep: [] }
		},
		orbit: { satellites: satellitesInCargo(cargo, data) },
		buildings: [],
		nextBuildingId: 1,
		stock: {},
		// Il carico ancora da consegnare: i satelliti sono già in orbita.
		cargo: Object.fromEntries(Object.entries(cargo).filter(([item]) => data.buildings[item]?.placement.map !== "orbit"))
	};
	return new Game(state, { mission, data });
}

/** I satelliti del carico, in orbita dal turno 0 (docs/core/orbit.md). */
function satellitesInCargo(cargo, data)
{
	return Object.entries(cargo).flatMap(([item, amount]) =>
		data.buildings[item]?.placement.map === "orbit" ? Array.from({ length: amount }, () => ({ building: item })) : []
	);
}

class Game
{
	#state;
	#mission;
	#data;
	#lastReport = null;
	#forecast = null;

	constructor(state, { mission, data })
	{
		this.#state = deepFreeze(state);
		this.#mission = mission;
		this.#data = data;
	}

	/** Gioca il turno. @returns il resoconto del turno */
	advanceTurn()
	{
		const next = structuredClone(this.#state);
		const random = randomOf(next);
		const report = runTurn(next, this.#context(random));
		next.random = random.getState();
		this.#state = deepFreeze(next);
		this.#lastReport = deepFreeze(report);
		this.#forecast = null;
		return this.#lastReport;
	}

	getState()
	{
		return this.#state;
	}

	/** Lo stato previsto alla fine del turno; si ricalcola dopo ogni cambiamento. */
	getForecast()
	{
		if(!this.#forecast)
		{
			const random = randomOf(this.#state);
			this.#forecast = deepFreeze(forecast(this.#state, this.#context(random)));
		}
		return this.#forecast;
	}

	/** "ok" oppure { reason, data }: lo stesso controllo di place. */
	canPlace(item, tile, layer)
	{
		return checkPlacement(this.#state, this.#data, item, tile, layer);
	}

	/** Ogni casella dell'edificio e di quelli che dispiega, con il suo problema o null. */
	previewPlacement(item, tile, layer)
	{
		return previewPlacement(this.#state, this.#data, item, tile, layer);
	}

	/** Piazza un edificio: apre il cantiere. "ok" oppure { reason, data }, e allora lo stato non cambia. */
	place(item, tile, layer)
	{
		const result = this.canPlace(item, tile, layer);
		if(result === OK)
		{
			this.#change((state) => placeItem(state, this.#data, item, { x: tile.x, y: tile.y }, layer));
		}
		return result;
	}

	getLastReport()
	{
		return this.#lastReport;
	}

	/** Prima dell'atterraggio, che cosa piazzare e in quale strato: { item, layer }. Dopo, null. */
	getLandingItem()
	{
		return landingItem(this.#state, this.#data);
	}

	getLandingZones()
	{
		return landingZones(this.#state, this.#data);
	}

	/** Cambia lo stato su una copia, poi la congela; la previsione va ricalcolata. */
	#change(apply)
	{
		const next = structuredClone(this.#state);
		apply(next);
		this.#state = deepFreeze(next);
		this.#forecast = null;
	}

	#context(random)
	{
		return { data: this.#data, mission: this.#mission, random };
	}
}

/** Il generatore della partita, ripreso dallo stato. */
function randomOf(state)
{
	return createRandom(state.seeds.game, state.random);
}

function deepFreeze(value)
{
	if(value && typeof value === "object" && !Object.isFrozen(value))
	{
		Object.values(value).forEach(deepFreeze);
		Object.freeze(value);
	}
	return value;
}
