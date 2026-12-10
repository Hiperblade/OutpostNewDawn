/**
 * La Partita (docs/core/game.md): il solo punto d'ingresso al core per l'interfaccia e per i test.
 *
 * Lo stato è un oggetto semplice, che si scrive in JSON. La Partita non lo cambia mai sul posto:
 * ogni turno lavora su una copia e poi la congela, così chi lo legge non può toccarlo.
 */

import { generateSite, LAYERS } from "../map/site-generator.js";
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
import { knownResources, mapResources } from "../map/deposits.js";
import { isRobot, checkRobot, previewRobot, placeRobot, availableRobots, robotsSummary } from "../robots/robots.js";
import { debrisAt, debrisOn, clearingProblem } from "../map/debris.js";
import { demolitionProblem, removeBuilding } from "../buildings/demolition.js";
import { pointsOfInterest } from "../map/points-of-interest.js";
import { census } from "../population/census.js";
import { isHappy } from "../population/happiness.js";
import { foodBalance } from "../population/subsistence.js";
import { livingConditions } from "../population/conditions.js";
import { preparations, colonySwitchOf, checkArrivalSwitch, setArrivalSwitch } from "../population/arrivals.js";
import { initialStudies, studiesProgress, checkEnqueue, enqueue, checkDequeue, dequeue, RESEARCH_CATEGORY } from "../research/research.js";
import { initialProduction, checkSetQuantity, setQuantity, productionList, PRODUCTION_CATEGORY } from "../production/production.js";
import { checkReorder, reorder } from "../production/queues.js";
import { facilitiesSummary } from "../production/facilities.js";
import { validateMission } from "../mission/mission.js";
import { placeMissionMap } from "../mission/mission-map.js";
import { initialOutcome, objectivesStatus, checkPlaying, checkContinue, continueAfterVictory, isLost } from "../mission/outcome.js";
import { serialize, deserialize, writeSave, readSave, removeSave, listSaves, isManualSlot, AUTOSAVE, readCampaignProgress, writeCampaignProgress } from "../save/save.js";
import { withMissionWon } from "../mission/campaign.js";
import { surfacePreview } from "../map/site-stats.js";
import { baseEnvironment, environment as environmentNow } from "../events/environment.js";
import { initialEvents, eventsStatus } from "../events/events.js";
import { createRandom } from "../random.js";
import { isOrbital } from "../orbit/orbital.js";
import { checkLaunchShip, launchShip, createOrbit, putInOrbit, needsLaunch, checkLaunch, previewLaunch, launch, launchProblem, useLaunch, orbitStatus } from "../orbit/orbit.js";
import { runTurn, forecast } from "../turn/turn.js";

/** Il vocabolario del sito che anche l'interfaccia usa: strati, spianatura, morfologia, l'esito "ok". */
export { LAYERS, LEVELING, morphology } from "../map/site-generator.js";
export { OK } from "../map/placement.js";
/** La mappa orbitale come strato, e dove si piazza un oggetto (docs/core/orbit.md). */
export { ORBIT, placementLayer } from "../orbit/orbital.js";
/** I nomi delle code, per reorder. */
export { RESEARCH_QUEUE, PRODUCTION_QUEUE } from "../production/queues.js";
/** Le precedenze, dalla più alta, e i motivi di chi vorrebbe lavorare ma non ha ciò che serve. */
export { PRECEDENCES, SHORTAGES } from "../production/work.js";
/**
 * Gli slot dei salvataggi manuali e quello del salvataggio automatico; l'elenco degli slot di uno storage, prima il
 * salvataggio automatico: { slot, summary } con `summary` { turn, mission, planet, site, savedAt } o null.
 */
export { SAVE_SLOTS, AUTOSAVE, listSaves, readCampaignProgress } from "../save/save.js";
/** Il carico iniziale: categorie, proposta, pesi e controllo (docs/ui/ui.md, "Carico"). */
export { cargoOptions, defaultCargo, cargoWeights, checkCargo, stepCargo, canStepCargo, choosesCargo } from "../cargo/cargo.js";
/** La partita libera e le campagne (docs/core/mission.md). */
export { freeGameMission, FREE_GAME } from "../mission/free-game.js";
export { campaignStatus, nextMission, campaignMission } from "../mission/campaign.js";


/**
 * @param {{ mission: object, cargo?: Record<string, number>, data: object, seed: number, storage?: object, clock?: () => number }} options
 *   `cargo`: le voci del carico e le quantità; se manca vale quello della missione.
 *   `seed`: il seme della partita; quello del sito sta nel file del sito.
 *   `storage`: l'adapter dei salvataggi (`read`, `write`, `remove`, `list`); senza, la Partita non salva.
 *   `clock`: l'ora in millisecondi, per la data dei salvataggi.
 * @returns {Game}
 */
export function createGame({ mission, cargo = mission.cargo ?? {}, data, seed, storage = null, clock = () => 0 })
{
	const errors = validateMission(mission, data);
	if(errors.length > 0)
	{
		throw new Error(`missione ${mission.id} non valida: ${errors.join("; ")}`);
	}
	const environment = baseEnvironment(data, mission);
	// I modificatori della missione cambiano anche l'abbondanza di fumarole e Nidi.
	const site = generateSite(data.sites[mission.site], data, { environment });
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
			// Le risorse generate e, al loro posto, quelle della missione (docs/core/mission.md, "Mappa della missione").
			resources: placeMissionMap(site.resources, mission, data),
			landing: site.landing,
			// La superficie è tutta rivelata; qui le caselle rivelate degli altri strati.
			revealed: { underground: [], deep: [] },
			// I giacimenti di superficie conosciuti e i punti di interesse esplorati, come indici delle caselle.
			known: [],
			explored: [],
			// Le Macerie degli edifici distrutti, una per parte (core/map/debris.js).
			debris: []
		},
		// La mappa orbitale: posti, satelliti, lanci (docs/core/orbit.md).
		orbit: createOrbit(data, mission, site.seed),
		// Gli studi completati (quelli di base a inizio partita), la coda di ricerca e i punti fatti (docs/core/research.md).
		studies: initialStudies(data, mission),
		// Le scoperte, in ordine di arrivo (docs/core/research.md).
		discoveries: [],
		buildings: [],
		nextBuildingId: 1,
		robots: [],
		// Le persone, nascoste dietro core/population.
		population: { cohorts: [], happiness: 0, wellness: 1, subsistence: 1, switches: { awakened: false, clone: false, born: true } },
		stock: {},
		// Il carico ancora da consegnare: i satelliti sono già in orbita.
		cargo: Object.fromEntries(Object.entries(cargo).filter(([item]) => !isOrbital(data, item))),
		// Tappa, obiettivi raggiunti e risultato della partita (docs/core/mission.md).
		outcome: initialOutcome(),
		// I modificatori ambientali di partenza e gli eventi (docs/core/events.md).
		environment,
		events: initialEvents()
	};
	// La lista di produzione: le ricette sbloccate dagli studi già completati (docs/core/production.md).
	state.production = initialProduction(state, data);
	// I satelliti del carico sono in orbita dal turno 0; quelli senza posto (e i componenti della navicella) restano nel carico, e arrivano col Modulo d'Atterraggio.
	const orbiting = Object.fromEntries(Object.entries(cargo).filter(([item]) => isOrbital(data, item)));
	Object.assign(state.cargo, putInOrbit(state, data, orbiting, seed));
	return new Game(state, { mission, cargo, data, storage, clock });
}

/**
 * L'anteprima di un sito per la partita libera: la superficie generata dal suo seme, le risorse di superficie e le
 * statistiche (caselle per spianatura, risorse per tipo).
 * @returns {{ size: { x: number, y: number }, leveling: number[], resources: { type: string, x: number, y: number }[], terrain: object, resourceCounts: object }}
 */
export function sitePreview(data, siteId)
{
	return surfacePreview(generateSite(data.sites[siteId], data), LAYERS[0]);
}

/**
 * La Partita di uno slot (o del salvataggio automatico, `AUTOSAVE`), oppure { reason, data }: `notFound` se è vuoto,
 * gli altri motivi di loadGameText.
 */
export function loadGame(slot, { data, storage, clock = () => 0 })
{
	const text = readSave(storage, slot);
	return text === null ? { reason: "notFound", data: { slot } } : loadGameText(text, { data, storage, clock });
}

/**
 * La Partita dal testo di un salvataggio (anche da file), oppure { reason, data }: `corrupt`, `versionTooNew`
 * { version }, `missingData` { kind, ids } (lo stato cita id che i dati non hanno), `invalidMission` { errors }.
 */
export function loadGameText(text, { data, storage = null, clock = () => 0 })
{
	const save = deserialize(text, data);
	if(save.reason)
	{
		return save;
	}
	const errors = validateMission(save.mission, data);
	if(errors.length > 0)
	{
		return { reason: "invalidMission", data: { errors } };
	}
	return new Game(save.state, { mission: save.mission, cargo: save.cargo, data, storage, clock, lastReport: save.lastReport });
}

/** Cancella uno slot manuale. "ok" oppure il motivo `badSlot`. */
export function deleteSave(storage, slot)
{
	if(!isManualSlot(slot))
	{
		return { reason: "badSlot", data: { slot } };
	}
	removeSave(storage, slot);
	return OK;
}

class Game
{
	#state;
	#mission;
	#cargo;
	#data;
	#storage;
	#clock;
	#lastReport;
	#forecast = null;

	constructor(state, { mission, cargo, data, storage, clock, lastReport = null })
	{
		this.#state = deepFreeze(state);
		this.#mission = mission;
		this.#cargo = cargo;
		this.#data = data;
		this.#storage = storage;
		this.#clock = clock;
		this.#lastReport = deepFreeze(lastReport);
	}

	/** Gioca il turno. @returns il resoconto del turno, oppure il motivo `gameOver` a partita finita */
	advanceTurn()
	{
		const playing = checkPlaying(this.#state);
		if(playing !== OK)
		{
			return playing;
		}
		const next = structuredClone(this.#state);
		const random = randomOf(next);
		const report = runTurn(next, this.#context(random));
		next.random = random.getState();
		this.#state = deepFreeze(next);
		this.#recordCampaign(report);
		this.#autosave(report);
		this.#lastReport = deepFreeze(report);
		this.#forecast = null;
		return this.#lastReport;
	}

	/**
	 * Il salvataggio automatico dopo il turno: scritto, oppure cancellato se la partita è persa. Se lo storage non
	 * scrive, il turno resta giocato e il resoconto ha il fatto `autosaveFailed`.
	 */
	#autosave(report)
	{
		if(!this.#storage)
		{
			return;
		}
		try
		{
			if(isLost(this.#state))
			{
				removeSave(this.#storage, AUTOSAVE);
			}
			else
			{
				writeSave(this.#storage, AUTOSAVE, this.#saveText(report));
			}
		}
		catch
		{
			report.facts.push({ type: "autosaveFailed" });
		}
	}

	/** Una vittoria in una missione di campagna entra nell'avanzamento della campagna, salvato a parte. */
	#recordCampaign(report)
	{
		const { campaign, id } = this.#mission;
		if(!campaign || !this.#storage || !report.facts.some((fact) => fact.type === "victory"))
		{
			return;
		}
		try
		{
			writeCampaignProgress(this.#storage, withMissionWon(readCampaignProgress(this.#storage), campaign, id));
		}
		catch
		{
			report.facts.push({ type: "campaignSaveFailed" });
		}
	}

	/** La missione della partita: id, campagna (se viene da una campagna), luogo, tappe. */
	getMission()
	{
		return this.#mission;
	}

	/**
	 * Salva nello slot manuale (1-5). "ok" oppure i motivi `noStorage` (la Partita non ha dove salvare), `badSlot`,
	 * `gameOver` (partita persa), `storageFailed`.
	 */
	save(slot)
	{
		if(!this.#storage)
		{
			return { reason: "noStorage", data: {} };
		}
		if(!isManualSlot(slot))
		{
			return { reason: "badSlot", data: { slot } };
		}
		if(isLost(this.#state))
		{
			return { reason: "gameOver", data: { outcome: "defeat" } };
		}
		try
		{
			writeSave(this.#storage, slot, this.saveText());
		}
		catch
		{
			return { reason: "storageFailed", data: { slot } };
		}
		return OK;
	}

	/**
	 * Gli slot dello storage della Partita, prima il salvataggio automatico ({ slot, summary }, come listSaves), e se
	 * ora si può salvare: no senza storage o a partita persa.
	 */
	getSaves()
	{
		return { slots: this.#storage ? listSaves(this.#storage) : [], canSave: Boolean(this.#storage) && !isLost(this.#state) };
	}

	/** Il testo del salvataggio della partita, lo stesso degli slot: per il salvataggio su file. */
	saveText()
	{
		return this.#saveText(this.#lastReport);
	}

	#saveText(lastReport)
	{
		return serialize({ state: this.#state, mission: this.#mission, cargo: this.#cargo, lastReport, savedAt: this.#clock() });
	}

	/** Dopo la vittoria, la colonia prosegue senza obiettivi né limite di turni. "ok" oppure il motivo `notWon`. */
	continueAfterVictory()
	{
		const check = checkContinue(this.#state);
		if(check === OK)
		{
			this.#change(continueAfterVictory);
		}
		return check;
	}

	/** Una partita nuova con la stessa missione, lo stesso carico e lo stesso sito, e il seme di partita `seed`. */
	restart(seed)
	{
		return createGame({ mission: this.#mission, cargo: this.#cargo, data: this.#data, seed, storage: this.#storage, clock: this.#clock });
	}

	/**
	 * Gli obiettivi (docs/core/mission.md): { stage, objectives, progress, turnsLeft, result, continued, over }. `stage` è la tappa in
	 * corso { index, count, title, text } o null; `objectives` quelli della tappa e quelli sempre attivi (il limite di
	 * turni sta in `turnsLeft`), ciascuno { key, stage, measure, params, compare, value, forTurns, outcome, showSteps,
	 * current, streak, reached, steps }: `current` misurato sullo stato con il resoconto dell'ultimo turno, `steps` i
	 * requisiti se `showSteps`, altrimenti null; `progress` { done, total } i requisiti fatti; `result` null oppure
	 * { outcome, reason }; `over` se la partita è finita.
	 */
	getObjectives()
	{
		return objectivesStatus(this.#mission, this.#state, this.#data, this.#lastReport ?? {});
	}

	/**
	 * Gli eventi (docs/core/events.md): `active` quelli duraturi in corso { event, turnsLeft } (0: finisce al prossimo
	 * turno), `countdowns` i conti alla rovescia visibili { event, turns }, `environment` i modificatori ambientali adesso.
	 */
	getEvents()
	{
		const environment = Object.fromEntries(Object.keys(this.#state.environment).map((modifier) => [modifier, environmentNow(this.#state, modifier)]));
		return { ...eventsStatus(this.#state, this.#data, this.#mission), environment };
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

	/**
	 * Accende un edificio (`target` è il suo id) o un interruttore di colonia (`target` è un tipo di arrivo:
	 * "awakened", "clone" o "born"). "ok" oppure { reason, data }.
	 */
	turnOn(target)
	{
		return this.#switch(target, true);
	}

	/** Spegne un edificio o un interruttore di colonia: chi è spento non lavora e non consuma. "ok" oppure { reason, data }. */
	turnOff(target)
	{
		return this.#switch(target, false);
	}

	#switch(target, on)
	{
		if(typeof target === "string")
		{
			return this.#command(checkArrivalSwitch(target), (state) => setArrivalSwitch(state, target, on));
		}
		return this.#command(checkSwitch(this.#state, target), (state) => setSwitch(state, target, on));
	}

	/** Mette uno studio disponibile in fondo alla coda di ricerca. "ok" oppure { reason, data }. */
	enqueue(study)
	{
		return this.#command(checkEnqueue(this.#state, this.#data, study), (state) => enqueue(state, study));
	}

	/** Toglie uno studio dalla coda di ricerca; i punti fatti restano. "ok" oppure { reason, data }. */
	dequeue(study)
	{
		return this.#command(checkDequeue(this.#state, study), (state) => dequeue(state, study));
	}

	/**
	 * Riordina una coda ("research" o "production"): `order` ha gli stessi elementi in un altro ordine.
	 * "ok" oppure { reason, data }.
	 */
	reorder(queue, order)
	{
		return this.#command(checkReorder(this.#state, queue, order), (state) => reorder(state, queue, order));
	}

	/** Quanti pezzi di una ricetta della lista di produzione produrre (0 la ferma). "ok" oppure { reason, data }. */
	setQuantity(recipe, quantity)
	{
		return this.#command(checkSetQuantity(this.#state, this.#data, recipe, quantity), (state) => setQuantity(state, recipe, quantity));
	}

	/**
	 * Lancia la navicella: i componenti dello Scalo orbitale lasciano i posti e le navicelle lanciate salgono di 1
	 * (docs/core/orbit.md). "ok" oppure { reason, data } con `dockClosed` o `shipIncomplete` { missing }.
	 */
	launchShip()
	{
		return this.#command(checkLaunchShip(this.#state), (state) => launchShip(state));
	}

	/** "ok" oppure { reason, data }: lo stesso controllo di launchShip. */
	canLaunchShip()
	{
		const playing = checkPlaying(this.#state);
		return playing === OK ? checkLaunchShip(this.#state) : playing;
	}

	/** "ok" oppure { reason, data }: lo stesso controllo di place. */
	canPlace(item, tile, layer)
	{
		return this.#placer(item).check(item, tile, layer);
	}

	/** Ogni casella dell'edificio e di quelli che dispiega, con il suo problema o null. */
	previewPlacement(item, tile, layer)
	{
		return this.#placer(item).preview(item, tile, layer);
	}

	/** Piazza un edificio: apre il cantiere. "ok" oppure { reason, data }, e allora lo stato non cambia. */
	place(item, tile, layer)
	{
		return this.#command(this.canPlace(item, tile, layer),
			(state) => this.#placer(item).place(state, item, { x: tile.x, y: tile.y }, layer));
	}

	/**
	 * Demolisce l'edificio con una parte nella casella dello strato: un cantiere si annulla subito, un edificio lo
	 * demolisce una Ruspa (docs/core/game.md). "ok" oppure { reason, data }.
	 */
	demolish(tile, layer)
	{
		const building = buildingAt(this.#state, this.#data, tile, layer);
		if(building?.construction)
		{
			return this.#command(this.canDemolish(tile, layer),
				(state) => removeBuilding(state, state.buildings.find((each) => each.id === building.id)));
		}
		return this.#command(this.canDemolish(tile, layer), (state) => placeRobot(state, this.#data, "dozer", tile, layer));
	}

	/** "ok" oppure { reason, data }: lo stesso controllo di demolish. */
	canDemolish(tile, layer)
	{
		const building = buildingAt(this.#state, this.#data, tile, layer);
		if(!building)
		{
			// Le Macerie le toglie una Ruspa, come un edificio. Prima se ce n'è già una: il controllo della Ruspa
			// direbbe che non ce ne sono libere.
			if(!debrisAt(this.#state, tile, layer))
			{
				return { reason: "noBuilding", data: { x: tile.x, y: tile.y, layer } };
			}
			return clearingProblem(this.#state, tile, layer) ?? this.canPlace("dozer", tile, layer);
		}
		// Prima ciò che non dipende dalle Ruspe: un indistruttibile non si demolisce mai.
		const problem = demolitionProblem(this.#state, this.#data, building);
		if(problem || building.construction)
		{
			return problem ?? OK;
		}
		return this.canPlace("dozer", tile, layer);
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

	/** Le Macerie di uno strato: `{ building, x, y, layer }` per casella. */
	getDebris(layer)
	{
		return debrisOn(this.#state, layer);
	}

	/** Le Macerie nella casella dello strato, `{ building, x, y, layer }`, o undefined. */
	getDebrisAt(tile, layer)
	{
		return debrisAt(this.#state, tile, layer);
	}

	/** L'edificio che ha una parte nella casella dello strato, com'è nello stato, o undefined. */
	getBuildingAt(tile, layer)
	{
		return buildingAt(this.#state, this.#data, tile, layer);
	}

	/**
	 * L'interruttore di colonia di un edificio completato che fa arrivare persone, { target, on } con il tipo di arrivo
	 * da dare a turnOn/turnOff; null per gli altri e per i cantieri.
	 */
	getColonySwitch(id)
	{
		return colonySwitchOf(this.#state, this.#data, this.#state.buildings.find((building) => building.id === id));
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

	/** I giacimenti conosciuti: in superficie quelli vicini alla colonia, sotto quelli rivelati. { type, layer, x, y } */
	getKnownResources()
	{
		return knownResources(this.#state);
	}

	/** I punti di interesse, visibili fin dall'inizio, ciascuno con `explored`: { type, layer, x, y, explored }. */
	getPointsOfInterest()
	{
		return pointsOfInterest(this.#state);
	}

	/**
	 * Le risorse che la mappa dello strato mostra (docs/core/map.md): giacimenti rilevati e conosciuti, punti di
	 * interesse con `aspect` ed `explored`. { type, layer, x, y, aspect?, explored? }
	 */
	getMapResources(layer)
	{
		return mapResources(this.#state, this.#data, layer);
	}

	/**
	 * I robot nel turno previsto (docs/core/map.md, "core/robots"): { labor, controlUnits, types, working }.
	 * `labor` e `controlUnits` sono { available, used }; `types` ha per ogni tipo { type, total, working, free };
	 * `working` ha i robot al lavoro all'inizio del turno, { type, x, y, layer, at, task, waiting }: `at` è la casella
	 * dove si trova (per l'Esploratore lungo la strada, x e y sono il punto di interesse), `task` è
	 * "level", "demolish", "reveal" o "explore" e `waiting` dice se è fermo per le unità di controllo.
	 */
	getRobots()
	{
		const { report } = this.#forecastTurn();
		return { labor: report.labor, ...robotsSummary(this.#state, report) };
	}

	/**
	 * La popolazione (docs/core/population.md): il censimento alla fine del turno previsto, con in `start` quello di
	 * adesso; `airQuality`, `habitat` { needed, available }, `subsistence` e `deaths` del turno previsto; in
	 * `preparing` gli arrivi in preparazione alla fine del turno, { id, item, points, work }.
	 */
	getPopulation()
	{
		const { state, report } = this.#forecastTurn();
		const { airQuality, habitat, subsistence, wellness, happiness, needs, cured, illness, deaths } = report.population;
		return {
			...census(state, this.#data),
			start: census(this.#state, this.#data),
			airQuality,
			habitat,
			subsistence,
			wellness,
			happiness,
			happy: isHappy(happiness, this.#data),
			needs,
			cured,
			illness,
			deaths,
			preparing: preparations(state, this.#data),
			switches: { ...state.population.switches }
		};
	}

	/**
	 * Gli studi, nell'ordine dei dati: { id, status, progress, points, costPerPoint, advance, turnsLeft }. `status` è
	 * completed, queued, available, locked o removed; `advance` i punti del turno previsto, `turnsLeft` i turni
	 * stimati a quel ritmo, null se nel turno previsto lo studio non avanza.
	 */
	getStudies()
	{
		return studiesProgress(this.#state, this.#data, this.#forecastTurn().report);
	}

	/** Gli studi della coda di ricerca, in ordine, come getStudies. */
	getResearchQueue()
	{
		const studies = this.getStudies();
		return this.#state.studies.queue.map((id) => studies.find((study) => study.id === id));
	}

	/**
	 * I laboratori del turno previsto: per unità di ricerca { unit, produced, used, active, stopped, idle } e per tipo di
	 * edificio { building, active, stopped, idle }.
	 */
	getLabs()
	{
		const { state, report } = this.#forecastTurn();
		return facilitiesSummary(state, this.#data, report, RESEARCH_CATEGORY, report.research?.used ?? {});
	}

	/**
	 * La lista di produzione, in ordine: { recipe, quantity, progress, points, owned, advance, turnsLeft, blocked,
	 * costPerPoint, result }; `advance`, `turnsLeft` e `blocked` dal turno previsto (docs/core/production.md).
	 */
	getProduction()
	{
		return productionList(this.#state, this.#data, this.#forecastTurn().report);
	}

	/** Le industrie del turno previsto, come getLabs per le unità di produzione. */
	getIndustries()
	{
		const { state, report } = this.#forecastTurn();
		return facilitiesSummary(state, this.#data, report, PRODUCTION_CATEGORY, report.production?.used ?? {});
	}

	/**
	 * Le condizioni di vita del turno previsto: un bisogno per riga, { need, material, needed, available, producers }
	 * (docs/core/population.md).
	 */
	getLivingConditions()
	{
		const { state, report } = this.#forecastTurn();
		return livingConditions(state, report);
	}

	/**
	 * Il cibo del turno previsto: { production, consumption, colonists, clones, need, eaten, stock, capacity, net,
	 * turnsLeft, producers, consumers } (docs/core/population.md).
	 */
	getFood()
	{
		const { state, report } = this.#forecastTurn();
		return foodBalance(this.#state, state, this.#data, report);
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

	/**
	 * La mappa orbitale (docs/core/orbit.md): `{ open, size, center, planetRadius, launches: { available, used }, orbits,
	 * slots, satellites, components, dock }`; `orbits` per orbita `{ orbit, used, total, fixedSlots }`, i posti occupati sui totali e i posti fissi con il loro satellite;
	 * i posti aperti `{ type, x, y, orbit | group, object }` (l'id del satellite o del componente, o null), i satelliti
	 * `{ id, building, x, y, turnsLeft, orbit, expiring }`, i componenti `{ id, building, x, y }`, lo Scalo orbitale
	 * `dock` (null se chiuso, altrimenti `{ group, slots: [{ type, item }], used, total }`). I lanci disponibili sono quelli del turno previsto meno quelli usati.
	 */
	getOrbit()
	{
		return orbitStatus(this.#state, this.#data, this.#launches());
	}

	/** I lanci del turno previsto: quelli che producono i Silos di Lancio attivi. */
	#launches()
	{
		return this.#forecastTurn().report.orbit.launches;
	}

	/**
	 * Chi controlla, mostra e piazza `item`: un satellite sulla mappa orbitale (lo strato non conta), un edificio (con un
	 * lancio, se `placement.launch`), oppure un robot con le unità di controllo del turno previsto.
	 */
	#placer(item)
	{
		const data = this.#data;
		if(isOrbital(data, item))
		{
			return {
				check: (item, tile) => checkLaunch(this.#state, data, item, tile, this.#launches()),
				preview: (item, tile) => previewLaunch(this.#state, data, item, tile, this.#launches()),
				place: (state, item, tile) => launch(state, data, item, tile)
			};
		}
		if(!isRobot(data, item))
		{
			const usesLaunch = needsLaunch(data, item);
			return {
				check: (...args) =>
				{
					const check = checkPlacement(this.#state, data, ...args);
					return check === OK && usesLaunch ? launchProblem(this.#state, this.#launches()) ?? OK : check;
				},
				preview: (...args) => previewPlacement(this.#state, data, ...args),
				place: (state, ...args) =>
				{
					if(usesLaunch)
					{
						useLaunch(state);
					}
					return placeItem(state, data, ...args);
				}
			};
		}
		const turn = () => ({ controlUnits: this.#forecastTurn().report.robots.controlUnits.available });
		return {
			check: (...args) => checkRobot(this.#state, data, ...args, turn()),
			preview: (...args) => previewRobot(this.#state, data, ...args, turn()),
			place: (state, ...args) => placeRobot(state, data, ...args)
		};
	}

	/** Esegue un comando se la partita non è finita e il controllo è "ok"; restituisce l'esito del controllo. */
	#command(check, apply)
	{
		const playing = checkPlaying(this.#state);
		const result = playing === OK ? check : playing;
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
