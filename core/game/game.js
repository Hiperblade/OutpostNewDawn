/**
 * La Partita (docs/core/game.md): il solo punto d'ingresso al core per l'interfaccia e per i test.
 *
 * Lo stato è un oggetto semplice, che si scrive in JSON. La Partita non lo cambia mai sul posto:
 * ogni turno lavora su una copia e poi la congela, così chi lo legge non può toccarlo.
 */

import { generateSite } from "../map/site-generator.js";
import { landingZones } from "../map/landing-zones.js";
import { checkPlacement, previewPlacement, landingItem, partsOf, deploymentsOf, buildableItems, buildingAt, OK } from "../map/placement.js";
import { buildingStatus } from "../buildings/status.js";
import { energyBalance } from "../production/energy.js";
import { materialBalance, spaceUsage } from "../colony/balance.js";
import { needsOf } from "../production/work.js";
import { checkPrecedence, setPrecedence, checkSwitch, setSwitch } from "../buildings/controls.js";
import { placeItem } from "../map/lifecycle.js";
import { networkOf } from "../map/network.js";
import { detectedResources, revealedResources, isRevealed } from "../map/reveal.js";
import { isRobot, checkRobot, previewRobot, placeRobot, availableRobots } from "../robots/robots.js";
import { createRandom } from "../random.js";
import { runTurn, forecast } from "../turn/turn.js";

/** Il vocabolario del sito che anche l'interfaccia usa: strati, spianatura, morfologia, l'esito "ok". */
export { LAYERS, LEVELING, morphology } from "../map/site-generator.js";
export { OK } from "../map/placement.js";
/** Le precedenze, dalla più alta, e i motivi di chi vorrebbe lavorare ma non ha ciò che serve. */
export { PRECEDENCES, SHORTAGES } from "../production/work.js";

/** Chi controlla, mostra e piazza: gli edifici o i robot di cantiere. */
const BUILDING_PLACER = { check: checkPlacement, preview: previewPlacement, place: placeItem };
const ROBOT_PLACER = { check: checkRobot, preview: previewRobot, place: placeRobot };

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
		// Per ora la ricerca è solo questo: gli studi di base completati a inizio partita.
		studies: { completed: Object.keys(data.studies).filter((study) => data.studies[study].startState === "completed") },
		// Le scoperte, in ordine di arrivo (docs/core/research.md).
		discoveries: [],
		buildings: [],
		nextBuildingId: 1,
		robots: [],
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
		return this.#forecastTurn().state;
	}

	/** Il resoconto del turno previsto: in `work` il lavoro di ogni edificio e cantiere. */
	getForecastReport()
	{
		return this.#forecastTurn().report;
	}

	/** La precedenza di un edificio o di un cantiere: "high", "normal" o "low". "ok" oppure { reason, data }. */
	setPrecedence(id, value)
	{
		return this.#command(checkPrecedence(this.#state, id, value), (state) => setPrecedence(state, id, value));
	}

	/** Accende un edificio. "ok" oppure { reason, data }. */
	turnOn(id)
	{
		return this.#command(checkSwitch(this.#state, id), (state) => setSwitch(state, id, true));
	}

	/** Spegne un edificio: non lavora e non consuma. "ok" oppure { reason, data }. */
	turnOff(id)
	{
		return this.#command(checkSwitch(this.#state, id), (state) => setSwitch(state, id, false));
	}

	/** "ok" oppure { reason, data }: lo stesso controllo di place. */
	canPlace(item, tile, layer)
	{
		return this.#placer(item).check(this.#state, this.#data, item, tile, layer);
	}

	/** Ogni casella dell'edificio e di quelli che dispiega, con il suo problema o null. */
	previewPlacement(item, tile, layer)
	{
		return this.#placer(item).preview(this.#state, this.#data, item, tile, layer);
	}

	/** Piazza un edificio: apre il cantiere. "ok" oppure { reason, data }, e allora lo stato non cambia. */
	place(item, tile, layer)
	{
		return this.#command(this.canPlace(item, tile, layer),
			(state) => this.#placer(item).place(state, this.#data, item, { x: tile.x, y: tile.y }, layer));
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

	/** Le caselle di `item` messo in `tile`: { x, y, layer, top } per ogni parte. */
	getParts(item, tile, layer)
	{
		return partsOf(this.#data, item, tile, layer);
	}

	/** Gli edifici che `item` dispiega se sta in `tile`: { building, tile } per ciascuno. */
	getDeployments(item, tile)
	{
		return deploymentsOf(this.#data, item, tile);
	}

	/** Se `item` è un robot di cantiere e non un edificio. */
	isRobot(item)
	{
		return isRobot(this.#data, item);
	}

	/** Gli edifici che si possono scegliere per lo strato, in ordine di priorità: { item, problem }. */
	getBuildableItems(layer)
	{
		return buildableItems(this.#state, this.#data, layer);
	}

	/** L'edificio che ha una parte nella casella dello strato, com'è nello stato, o undefined. */
	getBuildingAt(tile, layer)
	{
		return buildingAt(this.#state, this.#data, tile, layer);
	}

	/** Se la casella dello strato è rivelata; in superficie lo sono tutte. */
	isRevealed(tile, layer)
	{
		return isRevealed(this.#state, tile.x, tile.y, layer);
	}

	/** Lo stato dell'edificio con quell'id nel turno previsto: "construction", "active", "stopped", "idle", "off" o "disconnected". */
	getBuildingStatus(id)
	{
		return buildingStatus(this.#state.buildings.find((building) => building.id === id), this.getForecastReport().work?.[id]);
	}

	/** Il bilancio dell'energia del turno previsto: prodotta, fabbisogno, riserve e capacità a fine turno, chi produce e chi consuma. */
	getEnergyBalance()
	{
		const { state, report } = this.#forecastTurn();
		return energyBalance(state, this.#data, report.work);
	}

	/** Il bilancio dei materiali del turno previsto: una riga per materiale conservato (docs/core/colony.md). */
	getMaterialBalance()
	{
		const { state, report } = this.#forecastTurn();
		return materialBalance(state, this.#data, report);
	}

	/** Gli spazi alla fine del turno previsto e gli scarti prodotti e smaltiti: { spaces, waste }. */
	getSpaces()
	{
		const { state, report } = this.#forecastTurn();
		return spaceUsage(state, this.#data, report);
	}

	/**
	 * La manutenzione del turno previsto (docs/core/production.md): { needed, available, coverage, percent, damaging,
	 * damage, teams, damaged }, con in `damaged` gli edifici e i cantieri sotto l'integrità massima alla fine del turno,
	 * { id, item, integrity, maxIntegrity }.
	 */
	getMaintenance()
	{
		const { state, report } = this.#forecastTurn();
		const { maxIntegrity } = this.#data.rules.maintenance;
		const damaged = state.buildings.filter((building) => building.integrity < maxIntegrity)
			.map(({ id, building, integrity }) => ({ id, item: building, integrity, maxIntegrity }));
		return { ...report.maintenance, damaged };
	}

	/**
	 * Ciò che l'edificio con quell'id consuma e produce a pieno rendimento: { consumption, production }; la produzione
	 * comprende gli scarti, il consumo ciò che smaltisce, come nel resoconto.
	 */
	getFullNeeds(id)
	{
		const { consumption, production, disposal } = needsOf(this.#data, this.#state.buildings.find((building) => building.id === id));
		const total = { ...consumption };
		for(const [material, amount] of Object.entries(disposal))
		{
			total[material] = (total[material] ?? 0) + amount;
		}
		return { consumption: total, production };
	}

	/** Quanti robot di quel tipo sono liberi. */
	getAvailableRobots(type)
	{
		return availableRobots(this.#state, type);
	}

	/** Per ogni edificio con condotti: { connected, sides }, i lati collegati nell'ordine n, e, s, w. */
	getNetwork()
	{
		return networkOf(this.#state, this.#data);
	}

	/** I giacimenti rilevati dai satelliti, in tutti gli strati: { type, layer, x, y }. */
	getDetectedResources()
	{
		return detectedResources(this.#state, this.#data);
	}

	/** Le risorse sulle caselle rivelate del sottosuolo e della profondità: { type, layer, x, y }. */
	getRevealedResources()
	{
		return revealedResources(this.#state);
	}

	getLandingZones()
	{
		return landingZones(this.#state, this.#data);
	}

	/** Chi controlla, mostra e piazza `item`: i robot di cantiere o gli edifici. */
	#placer(item)
	{
		return isRobot(this.#data, item) ? ROBOT_PLACER : BUILDING_PLACER;
	}

	/** Esegue un comando se il controllo è "ok"; restituisce l'esito del controllo. */
	#command(result, apply)
	{
		if(result === OK)
		{
			this.#change(apply);
		}
		return result;
	}

	/** Il turno previsto, { state, report }, calcolato una volta per stato. */
	#forecastTurn()
	{
		if(!this.#forecast)
		{
			const random = randomOf(this.#state);
			this.#forecast = deepFreeze(forecast(this.#state, this.#context(random)));
		}
		return this.#forecast;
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
