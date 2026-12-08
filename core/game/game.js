/**
 * La Partita (docs/core/game.md): il solo punto d'ingresso al core per l'interfaccia e per i test.
 *
 * Lo stato è un oggetto semplice, che si scrive in JSON. La Partita non lo cambia mai sul posto:
 * ogni turno lavora su una copia e poi la congela, così chi lo legge non può toccarlo.
 */

import { generateSite } from "../map/site-generator.js";
import { landingZones } from "../map/landing-zones.js";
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
			landing: site.landing
		},
		orbit: { satellites: satellitesInCargo(cargo, data) }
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

	getLastReport()
	{
		return this.#lastReport;
	}

	getLandingZones()
	{
		return landingZones(this.#state, this.#data);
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
