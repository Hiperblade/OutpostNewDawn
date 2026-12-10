/**
 * La vista della partita (docs/ui/ui.md, "Viste"): i dati pronti da mostrare, ricavati solo
 * da ciò che la Partita fa leggere. Le viste ricevono questo e nient'altro.
 */

import { OK, LEVELING, morphology } from "../../core/game/game.js";
import { LAYERS, ORBIT, stepLayer } from "../shared/layers.js";
import { INTERFACE_GREEN } from "../shared/icons.js";
import { sitePhoto, MAP_BORDERS, buildingImage, debrisImage, lowerSiteImage, robotImage, resourceImage, terrainImage, illustrationImage, planetImage, ORBIT_TERRAIN } from "../shared/images.js";
import { studyTree, collapseStudies } from "../shared/study-tree.js";
import { TOOLS, toolsForLayer } from "../shared/tools.js";
import { noticesOf, toastsOf } from "../shared/notices.js";

/** L'immagine del cantiere di un edificio in uno strato: quella dei dati nel suo strato, quella dello strato sotto. */
const siteImage = (data, building, layer) => (layer === building.layer
	? data.buildings[building.building].construction.image
	: lowerSiteImage(layer));

/** Il colore dei segnalatori della minimappa senza un colore loro: il verde dell'interfaccia. */
const MARKER_COLOR = INTERFACE_GREEN;

/**
 * Le immagini di un edificio, una per parte nello strato `shown`.
 * @param {{ building: string, x: number, y: number, layer: string, construction?: object | null }} placed
 *   l'edificio com'è nello stato, o come sarebbe piazzato: un cantiere ha l'immagine del cantiere su ogni parte, quella
 *   dei dati sulla parte di sopra e quella del cantiere del loro strato sulle altre
 * @param {string} [sides] i lati collegati: un condotto ha l'immagine della sua forma
 */
function spritesOf(game, data, placed, shown, sides = "")
{
	const { placement } = data.buildings[placed.building];
	return game.getParts(placed.building, placed, placed.layer)
		.map((part, index) => ({ part, image: placed.construction ? siteImage(data, placed, part.layer) : placement.parts[index].image }))
		.filter(({ part }) => part.layer === shown)
		.map(({ part, image }) => ({ x: part.x, y: part.y, image: buildingImage(image, sides) }));
}

/**
 * Dove porta un clic su un passaggio fra strati (`verticalPassage`) visto nello strato `shown`: dalla parte
 * di sopra si scende, da quella di sotto si sale. Per gli altri edifici niente.
 */
function passageOf(data, building, shown)
{
	if(!data.buildings[building.building].verticalPassage)
	{
		return {};
	}
	return { passage: building.layer === shown ? stepLayer(shown, 1) : building.layer };
}

/** Le caselle da `from` a `to` lungo l'asse dove il trascinamento è più lungo. */
function lineTiles(from, to)
{
	const horizontal = Math.abs(to.x - from.x) >= Math.abs(to.y - from.y);
	const length = horizontal ? to.x - from.x : to.y - from.y;
	const step = Math.sign(length);
	return Array.from({ length: Math.abs(length) + 1 }, (_, i) =>
		(horizontal ? { x: from.x + i * step, y: from.y } : { x: from.x, y: from.y + i * step }));
}

/** L'anteprima di un piazzamento in una casella: caselle verdi o rosse, immagini e il motivo. */
function previewAt(game, data, { item, layer }, tile)
{
	const result = game.canPlace(item, tile, layer);
	const tiles = game.previewPlacement(item, tile, layer).map((part) => ({ x: part.x, y: part.y, ok: !part.problem }));
	const problem = result === OK ? null : result;
	if(game.isRobot(item))
	{
		return { tiles, problem, sprites: [{ ...tile, image: robotImage(item) }] };
	}
	if(layer === ORBIT)
	{
		return { tiles, problem, sprites: [{ ...tile, image: thumbnailOf(data, item) }] };
	}
	const placed = [
		{ building: item, ...tile, layer },
		...game.getDeployments(item, tile).map((deployment) => ({ building: deployment.building, ...deployment.tile, layer }))
	];
	return { tiles, problem, sprites: placed.flatMap((each) => spritesOf(game, data, each, layer)) };
}

/** L'anteprima di una linea di condotti: una casella per elemento, il primo motivo. */
function previewLine(game, data, placement, from, to)
{
	const previews = lineTiles(from, to).map((tile) => previewAt(game, data, placement, tile));
	return {
		tiles: previews.flatMap((preview) => preview.tiles),
		problem: previews.find((preview) => preview.problem)?.problem ?? null,
		sprites: previews.flatMap((preview) => preview.sprites)
	};
}

/**
 * Che cosa si sta piazzando: prima dell'atterraggio il Modulo, poi lo strumento o l'edificio scelto, se lavora
 * nello strato che si guarda. Il Modulo si piazza nel suo strato: l'anteprima si vede solo lì.
 */
function placementOf(game, data, { hover, tool, lineStart }, chosenBuilding, layer)
{
	const landing = game.getLandingItem();
	const item = TOOLS[tool]?.items[layer];
	let placement = null;
	if(landing)
	{
		placement = { ...landing, mode: "single" };
	}
	else if(chosenBuilding)
	{
		placement = { item: chosenBuilding, layer, mode: "single" };
	}
	else if(item)
	{
		placement = { item, layer, mode: TOOLS[tool].mode };
	}
	if(!placement || placement.layer !== layer)
	{
		return null;
	}
	let preview = null;
	if(placement.mode === "line" && lineStart && hover)
	{
		preview = previewLine(game, data, placement, lineStart, hover);
	}
	else if(hover)
	{
		preview = previewAt(game, data, placement, hover);
	}
	return { ...placement, preview };
}

/** Gli edifici del selettore per lo strato: { item, category, image, problem }; prima dell'atterraggio col motivo `notLanded`. */
function buildablesOf(game, data, layer)
{
	return game.getBuildableItems(layer).map(({ item, problem }) => ({
		item,
		category: data.buildings[item].category,
		image: thumbnailOf(data, item),
		problem
	}));
}

/**
 * Il lavoro previsto di un edificio, per il pannello: rendimento, motivi, e per ogni materiale prodotto e consumato
 * la quantità del turno accanto a quella piena.
 */
function workOf(game, building, work)
{
	const full = game.getFullNeeds(building.id);
	const rows = (fullAmounts, done) => Object.entries(fullAmounts)
		.map(([material, amount]) => ({ material, amount: done[material] ?? 0, full: amount }));
	return {
		efficiency: work.efficiency,
		production: rows(full.production, work.production),
		consumption: rows(full.consumption, work.consumption),
		reasons: work.reasons
	};
}

/**
 * La copertura della manutenzione del turno previsto (docs/ui/ui.md), con il livello per il colore: "ok" se è piena,
 * "danger" se gli edifici si danneggiano, altrimenti "warning".
 */
function coverageOf({ coverage, damaging, percent, available, needed })
{
	const level = coverage >= 1 ? "ok" : (damaging ? "danger" : "warning");
	return { percent, level, available, needed };
}

/** Una percentuale per difetto: 100 solo se è piena. */
const percentOf = (share) => Math.floor(share * 100);

/** L'andamento di un valore rispetto all'inizio del turno. */
const trendOf = (value, start) => (value > start ? "up" : (value < start ? "down" : "same"));

/** Il livello del cibo: "danger" se le scorte durano meno dei turni di avviso. */
const foodLevel = (food) => (food.short ? "danger" : "ok");

/** Una quota dove pieno è bene, in percentuale: rossa sotto il pieno. */
const shareOf = (share) => ({ percent: percentOf(share), level: share < 1 ? "danger" : "ok" });

/** La felicità in percentuale: è un bonus, quindi sotto la soglia dei Coloni contenti è solo gialla. */
const happinessOf = ({ happiness, happy }) => ({ percent: percentOf(happiness), level: happy ? "ok" : "warning" });

/**
 * I valori della popolazione nella Barra della colonia (docs/ui/ui.md), alla fine del turno previsto: coloni,
 * Lavoratori attivi, cloni e malati con l'andamento rispetto a ora, tutti i robot, il cibo con l'andamento del saldo con il suo livello,
 * sussistenza e Qualità dell'aria in percentuale.
 */
function colonyOf(game)
{
	const population = game.getPopulation();
	const counted = (key) => ({ value: population[key], trend: trendOf(population[key], population.start[key]) });
	const food = game.getFood();
	return {
		colonists: counted("colonists"),
		workers: counted("activeWorkers"),
		clones: counted("clones"),
		sick: counted("sick"),
		robots: { value: game.getRobots().total },
		food: { stock: food.stock, net: food.net, turnsLeft: food.turnsLeft, level: foodLevel(food), trend: trendOf(food.net, 0) },
		subsistence: shareOf(population.subsistence),
		airQuality: shareOf(population.airQuality),
		wellness: shareOf(population.wellness),
		happiness: happinessOf(population),
		energy: energyOf(game.getEnergyBalance())
	};
}

/** L'energia della Barra della colonia: il margine del turno previsto, "danger" se la produzione non basta. */
function energyOf({ production, demand, reserve, capacity })
{
	return { margin: production - demand, production, demand, reserve, capacity, level: production < demand ? "danger" : "ok" };
}

/**
 * La sezione Popolazione del Report: il totale alla fine del turno previsto, le persone per fase con i cloni a parte,
 * i malati, gli arrivi in preparazione e le morti del turno; "danger" se qualcuno muore di fame o soffocato.
 */
function populationOf(game)
{
	const population = game.getPopulation();
	const { starvation, suffocation } = population.deaths;
	return {
		total: population.people,
		phases: { ...population.phases, clone: population.clones },
		sick: population.sick,
		preparing: population.preparing,
		deaths: population.deaths,
		illness: population.illness,
		cured: population.cured,
		level: starvation + suffocation > 0 ? "danger" : "ok"
	};
}

/**
 * La sezione Condizioni di vita del Report: i bisogni della Partita e sussistenza, benessere e felicità in percentuale;
 * "danger" se sussistenza o benessere non sono pieni, "warning" se la felicità è sotto la soglia dei Coloni contenti.
 */
function livingOf(game)
{
	const population = game.getPopulation();
	const { subsistence, wellness, happiness } = population;
	const level = subsistence < 1 || wellness < 1 ? "danger" : happinessOf(population).level;
	return {
		needs: game.getLivingConditions(),
		subsistence: percentOf(subsistence),
		wellness: percentOf(wellness),
		happiness: percentOf(happiness),
		level
	};
}

/**
 * Gli eventi del Report (docs/ui/reports.md, "Eventi in corso"): quelli in corso con i turni rimasti e i conti alla
 * rovescia visibili; null se non ce n'è nessuno, e la sezione non c'è.
 */
function eventsOf(game)
{
	const { active, countdowns } = game.getEvents();
	return active.length + countdowns.length > 0 ? { active, countdowns } : null;
}

/** Gli avvisi brevi: i pericoli dell'ultimo turno giocato, con il turno, perché si mostrino una volta sola. */
function noticesView(game)
{
	const report = game.getLastReport();
	return {
		turn: report?.turn ?? null,
		items: toastsOf(report?.facts ?? [])
	};
}

/**
 * La sezione Orbite e lanci: per orbita i posti occupati sui totali, i lanci disponibili, i satelliti dal primo che
 * scade, lo Scalo orbitale (null se chiuso; i posti con il componente, e il motivo per cui la navicella non parte o
 * null). Null finché la mappa orbitale è chiusa e non c'è un satellite.
 */
function orbitReportOf(orbit, canLaunchShip)
{
	if(!orbit.open && orbit.satellites.length === 0)
	{
		return null;
	}
	const satellites = [...orbit.satellites].sort((a, b) => a.turnsLeft - b.turnsLeft)
		.map(({ id, building, turnsLeft, expiring }) => ({ id, item: building, turnsLeft, expiring }));
	const dock = orbit.dock ? { ...orbit.dock, problem: canLaunchShip === OK ? null : canLaunchShip } : null;
	return { orbits: orbit.orbits, launches: orbit.launches.available, satellites, dock };
}

/**
 * La pagina Report (docs/ui/reports.md), dal turno previsto. Per ora le sezioni Edifici fermi, Energia, Manutenzione,
 * Cibo, Popolazione, Manodopera e robot, Materiali e Spazi.
 * - `food`: il cibo della Partita con il suo livello; `population`: vedi populationOf;
 * - `energy`: il bilancio dell'energia della Partita (prodotta, fabbisogno, riserve e capacità, chi produce e consuma);
 * - `workforce`: manodopera e robot della Partita (manodopera, unità di controllo, robot per tipo, robot al lavoro);
 * - `maintenance`: la copertura, le squadre d'emergenza e gli edifici danneggiati, con l'integrità massima;
 * - `materials` e `spaces`: i bilanci dei materiali e degli spazi della Partita;
 * - `stopped`: gli edifici completati che non lavorano o lavorano meno, uno per motivo, in ordine di comparsa.
 * - `orbit`: vedi orbitReportOf.
 */
function reportOf(game)
{
	const { work } = game.getForecastReport();
	const completed = game.getState().buildings.filter((building) => !building.construction && work[building.id]);

	const reasons = [];
	const stoppedBuildings = completed.filter((building) => work[building.id].efficiency < 1);
	for(const building of stoppedBuildings)
	{
		for(const { reason, material } of work[building.id].reasons)
		{
			let group = reasons.find((each) => each.reason === reason && each.material === material);
			if(!group)
			{
				group = { reason, ...(material ? { material } : {}), buildings: [] };
				reasons.push(group);
			}
			group.buildings.push({ id: building.id, item: building.building, efficiency: work[building.id].efficiency });
		}
	}
	const maintenance = game.getMaintenance();
	const food = game.getFood();
	return {
		orbit: orbitReportOf(game.getOrbit(), game.canLaunchShip()),
		food: { ...food, level: foodLevel(food) },
		population: populationOf(game),
		living: livingOf(game),
		workforce: game.getRobots(),
		energy: game.getEnergyBalance(),
		stopped: { count: stoppedBuildings.length, reasons },
		maintenance: {
			...coverageOf(maintenance),
			teams: maintenance.teams,
			damaged: maintenance.damaged
		},
		materials: game.getMaterialBalance(),
		spaces: game.getSpaces(),
		objectives: objectivesOf(game.getObjectives()),
		events: eventsOf(game),
		notifications: noticesOf(game.getLastReport()?.facts ?? [])
	};
}

/**
 * Le risorse della mappa dello strato (Game.getMapResources) con la loro immagine: un punto di interesse ha quella
 * del suo aspetto, e il nome e il testo se la missione glieli dà.
 * @returns {{ type: string, x: number, y: number, image: string, explored?: boolean, name?: string, text?: string }[]}
 */
function visibleResources(game, data, layer)
{
	return game.getMapResources(layer).map(({ type, x, y, aspect, explored, name, text }) => ({
		type, x, y, explored, name, text,
		image: resourceImage(aspect ? data.resources[type].aspects[aspect] : data.resources[type].image)
	})).filter((resource) => !resource.image.endsWith("undefined"));
}

/**
 * Il pannello della casella selezionata: l'edificio che c'è, oppure la casella stessa.
 * Di una casella nascosta si dice solo che lo è; la risorsa si vede se è visibile anche sulla mappa.
 */
function panelOf(game, data, tile, layer, resources, planet)
{
	const building = game.getBuildingAt(tile, layer);
	const debris = !building && game.getDebrisAt(tile, layer);
	if(debris)
	{
		return { kind: "debris", item: debris.building, image: debrisImage(layer), demolish: demolishOf(game, tile, layer) };
	}
	if(building)
	{
		const { placement, construction } = data.buildings[building.building];
		const colonySwitch = game.getColonySwitch(building.id);
		return {
			kind: "building",
			id: building.id,
			item: building.building,
			// Un cantiere ha l'immagine del cantiere dello strato guardato; un edificio quella della sua prima parte.
			image: buildingImage(building.construction ? siteImage(data, building, layer) : placement.parts[0].image),
			status: game.getBuildingStatus(building.id),
			progress: building.construction ? { points: building.construction.points, work: construction.work } : null,
			integrity: building.integrity,
			maxIntegrity: data.rules.maintenance.maxIntegrity,
			precedence: building.precedence,
			// Un cantiere non si spegne e non ha rendimento; chi fa arrivare persone ha l'interruttore di colonia del suo tipo.
			on: building.construction || colonySwitch ? null : building.on,
			colonySwitch,
			work: building.construction ? null : workOf(game, building, game.getForecastReport().work[building.id]),
			demolish: demolishOf(game, tile, layer)
		};
	}
	if(!game.isRevealed(tile, layer))
	{
		return { kind: "tile", hidden: true };
	}
	const { size, layers } = game.getState().site;
	const leveling = layers[layer][tile.x + tile.y * size.x];
	const resource = resources.find((each) => each.x === tile.x && each.y === tile.y);
	// L'immagine: la risorsa o il punto di interesse com'è sulla mappa, altrimenti il terreno.
	return {
		kind: "tile", hidden: false, morphology: morphology(leveling), leveling, resource: resource?.type ?? null,
		image: resource?.image ?? terrainImage(planet.type, layer, leveling),
		...(resource?.type === "pointOfInterest" ? { explored: resource.explored, name: resource.name, text: resource.text } : {})
	};
}

/** La demolizione dal pannello (di un edificio o delle Macerie): la casella e il problema, o null; null per chi non si demolisce mai. */
function demolishOf(game, tile, layer)
{
	const result = game.canDemolish(tile, layer);
	if(result !== OK && result.reason === "indestructible")
	{
		return null;
	}
	return { x: tile.x, y: tile.y, layer, problem: result === OK ? null : result };
}

/**
 * La mappa orbitale (docs/ui/ui.md, "Strati e mappa orbitale"): il terreno stellato, il pianeta al centro, i posti
 * aperti come risorse, satelliti e componenti della navicella come edifici; il pannello di un satellite (con la vita
 * residua), di un componente o di un posto.
 */
function orbitMapOf(orbit, data, planet, selected)
{
	const objects = [...orbit.satellites, ...orbit.components]
		.map(({ id, building, x, y }) => ({ id, x, y, image: thumbnailOf(data, building), site: false, disconnected: false }));
	const at = (list) => selected && list.find((each) => each.x === selected.x && each.y === selected.y);
	const satellite = at(orbit.satellites);
	const component = at(orbit.components);
	const slot = selected && orbit.slots.find((each) => each.x === selected.x && each.y === selected.y);
	let panel = null;
	if(satellite)
	{
		panel = { kind: "satellite", id: satellite.id, item: satellite.building, image: thumbnailOf(data, satellite.building), turnsLeft: satellite.turnsLeft };
	}
	else if(component)
	{
		panel = { kind: "component", id: component.id, item: component.building, image: thumbnailOf(data, component.building) };
	}
	else if(selected)
	{
		panel = { kind: "space", slot: slot?.type ?? null };
	}
	return {
		map: {
			terrain: planet.type,
			layer: ORBIT,
			size: orbit.size,
			cells: new Array(orbit.size.x * orbit.size.y).fill(0),
			terrainImages: [ORBIT_TERRAIN],
			revealed: null,
			planet: { ...orbit.center, radius: orbit.planetRadius, image: planetImage(planet.image) }
		},
		resources: orbit.slots.filter((each) => each.object === null).map(({ x, y, type }) => ({ x, y, image: resourceImage(data.resources[type].image) })),
		// Sulla minimappa dell'orbita il pianeta sullo spazio nero, i posti liberi come segnalatori e gli oggetti come edifici.
		minimap: {
			size: orbit.size,
			background: null,
			planet: { ...orbit.center, radius: orbit.planetRadius, image: planetImage(planet.image) },
			markers: orbit.slots.filter((each) => each.object === null).map(({ x, y }) => ({ x, y, color: MARKER_COLOR })),
			buildings: objects.map(({ x, y }) => ({ x, y }))
		},
		buildings: objects,
		panel
	};
}

/** La miniatura di un edificio: l'immagine della sua prima parte. */
const thumbnailOf = (data, item) => buildingImage(data.buildings[item].placement.parts[0].image);

/** Le miniature degli edifici che uno studio sblocca. */
const unlockedBuildings = (data, study) => data.studies[study].unlocks.buildings.map((item) => ({ item, image: thumbnailOf(data, item) }));

/** Gli stati degli studi che si vedono nell'albero: i bloccati e i rimossi no. */
const SHOWN_STUDIES = ["completed", "queued", "available"];

/**
 * Il riepilogo di laboratori o industrie (docs/ui/ui.md): le unità come le dà la Partita, i tipi di edificio con la
 * loro immagine.
 */
const facilitiesView = ({ units, buildings }, data) => ({
	units,
	buildings: buildings.map(({ building, ...counts }) => ({ building, image: thumbnailOf(data, building), ...counts }))
});

/**
 * Il pannello degli studi (docs/ui/ui.md, "Pannello degli studi"): l'albero con i soli studi completati, in coda e
 * disponibili, senza quelli nascosti dagli studi compressi; la coda con l'avanzamento e i turni stimati; le
 * informazioni dello studio scelto, con i requisiti solo se è bloccato; il riepilogo dei laboratori. Uno studio
 * disponibile o in coda ha i laboratori che gli mancano.
 */
function studiesOf(game, data, selected, collapsed)
{
	const studies = game.getStudies();
	const byId = Object.fromEntries(studies.map((study) => [study.id, study]));
	const visible = studies.filter((study) => SHOWN_STUDIES.includes(study.status)).map((study) => study.id);
	const { shown, collapsible, hiddenUnder } = collapseStudies(data.studies, visible, collapsed);
	const layout = studyTree(data.studies, shown);
	const chosen = byId[selected];
	return {
		tree: {
			...layout,
			nodes: layout.nodes.map((node) => ({
				...node,
				status: byId[node.id].status,
				image: illustrationImage(data.studies[node.id].image),
				unlocks: unlockedBuildings(data, node.id),
				missing: byId[node.id].missing,
				collapsible: collapsible.includes(node.id),
				collapsed: collapsed.includes(node.id),
				alert: (hiddenUnder[node.id] ?? []).some((id) => byId[id].status === "available")
			}))
		},
		queue: game.getResearchQueue().map(({ id, progress, points, turnsLeft, missing }) => ({
			id, image: illustrationImage(data.studies[id].image), progress, points, percent: percentOf(progress / points), turnsLeft, missing
		})),
		info: chosen
			? {
				id: chosen.id,
				image: illustrationImage(data.studies[chosen.id].image),
				status: chosen.status,
				points: chosen.points,
				progress: chosen.progress,
				turnsLeft: chosen.turnsLeft,
				costPerPoint: chosen.costPerPoint,
				// Di uno studio che si può già studiare, o studiato, i requisiti sono fatti: non servono.
				requires: chosen.status === "locked" ? data.studies[chosen.id].requires : null,
				unlocks: { buildings: unlockedBuildings(data, chosen.id), recipes: data.studies[chosen.id].unlocks.recipes }
			}
			: null,
		labs: facilitiesView(game.getLabs(), data)
	};
}

/**
 * Gli obiettivi (docs/ui/ui.md, "Riquadro degli obiettivi"): la tappa in corso, gli obiettivi con i loro requisiti,
 * quanti requisiti sono fatti e i turni rimasti; null se non c'è niente da mostrare (anche quando la colonia prosegue
 * dopo la vittoria).
 */
function objectivesOf({ stage, objectives, progress, turnsLeft })
{
	return !stage && objectives.length === 0 && turnsLeft === null ? null : { stage, objectives, progress, turnsLeft };
}

/**
 * La finestra che ferma il gioco (docs/ui/ui.md, "Fine della partita"): a partita finita la sconfitta con il motivo (e
 * l'obiettivo, se è una condizione di sconfitta) o la vittoria finché il giocatore non sceglie; altrimenti la tappa
 * nuova finché non la chiude.
 */
function windowOf({ stage, objectives, result, over }, turn, pointer)
{
	if(over)
	{
		const objective = objectives.find((each) => each.key === result.reason) ?? null;
		return result.outcome === "defeat" ? { kind: "defeat", reason: result.reason, objective, turn } : { kind: "victory", reason: result.reason, turn };
	}
	return stage && stage.index > (pointer.seenStage ?? -1) ? { kind: "stage", ...stage } : null;
}

/**
 * Il pannello della produzione (docs/ui/ui.md, "Pannello della produzione"): la lista di tutte le ricette sbloccate,
 * le informazioni della ricetta scelta e il riepilogo delle industrie.
 */
function productionOf(game, data, selected)
{
	const list = game.getProduction();
	const image = (recipe) => illustrationImage(data.recipes[recipe].image);
	const chosen = list.find((entry) => entry.recipe === selected);
	return {
		list: list.map(({ recipe, owned, quantity, progress, points, turnsLeft, blocked, missing }) => ({
			recipe, image: image(recipe), owned, quantity, progress, points, percent: percentOf(progress / points), turnsLeft, blocked, missing
		})),
		info: chosen
			? {
				recipe: chosen.recipe,
				image: image(chosen.recipe),
				points: chosen.points,
				progress: chosen.progress,
				turnsLeft: chosen.turnsLeft,
				costPerPoint: chosen.costPerPoint,
				result: chosen.result
			}
			: null,
		industries: facilitiesView(game.getIndustries(), data)
	};
}

/**
 * @param {object} game la Partita
 * @param {object} data i dati caricati
 * @param {{ layer?: string, hover?: object, tool?: string, building?: string, lineStart?: object,
 *   selected?: object }} [pointer] lo strato che si guarda (la superficie se manca), la casella sotto il puntatore,
 *   lo strumento scelto (una chiave di TOOLS) o l'edificio scelto nel selettore, mentre si traccia una linea
 *   la casella dove è cominciata, la casella selezionata per il pannello
 */
export function buildGameView(game, data, pointer = {})
{
	const state = game.getState();
	const layer = pointer.layer ?? LAYERS[0];
	const planet = data.planets.planets.find((candidate) => candidate.id === state.site.planet);
	const network = game.getNetwork();
	const landed = !game.getLandingItem();
	const enabledTools = landed ? toolsForLayer(layer) : [];
	const buildables = buildablesOf(game, data, layer);
	const chosenBuilding = buildables.some((entry) => entry.item === pointer.building) ? pointer.building : null;
	const orbit = game.getOrbit();
	const onOrbit = layer === ORBIT ? orbitMapOf(orbit, data, planet, pointer.selected) : null;
	const resources = onOrbit ? [] : visibleResources(game, data, layer);
	const robots = game.getRobots();
	const objectives = game.getObjectives();
	const pendingWindow = windowOf(objectives, state.turn, pointer);
	return {
		turn: state.turn,
		maintenance: landed ? coverageOf(game.getMaintenance()) : null,
		colony: landed ? colonyOf(game) : null,
		orbit: { open: orbit.open },
		map: onOrbit?.map ?? {
			terrain: planet.type,
			layer,
			size: state.site.size,
			cells: state.site.layers[layer],
			// L'immagine del terreno per ogni valore di spianatura delle caselle.
			terrainImages: Array.from({ length: LEVELING.inaccessible + 1 }, (_, leveling) => terrainImage(planet.type, layer, leveling)),
			// Gli indici delle caselle rivelate; null in superficie, dove lo sono tutte.
			revealed: layer === LAYERS[0] ? null : state.site.revealed[layer],
			// I bordi lungo i due lati inferiori del sito; la mappa orbitale non li ha.
			borders: MAP_BORDERS
		},
		// La minimappa come in OutpostTLH: la foto del sito, le risorse visibili dello strato e gli edifici.
		minimap: onOrbit?.minimap ?? {
			size: state.site.size,
			background: sitePhoto(data.sites[state.site.id].photo),
			markers: resources.map(({ type, x, y }) => ({ x, y, shape: data.resources[type].marker, color: data.resources[type].color ?? MARKER_COLOR })),
			buildings: state.buildings.flatMap((building) => game.getParts(building.building, building, building.layer))
				.filter((part) => part.layer === layer).map(({ x, y }) => ({ x, y }))
		},
		resources: onOrbit?.resources ?? resources.map(({ x, y, image }) => ({ x, y, image })),
		buildings: onOrbit?.buildings ?? state.buildings.flatMap((building) =>
		{
			const link = network[building.id];
			return spritesOf(game, data, building, layer, link?.sides)
				.map((sprite) => ({
					id: building.id,
					...sprite,
					site: Boolean(building.construction),
					disconnected: link ? !link.connected : false,
					...passageOf(data, building, layer)
				}));
		}).concat(game.getDebris(layer).map(({ x, y }) => ({ x, y, image: debrisImage(layer) }))),
		robots: robots.working
			.filter((robot) => robot.layer === layer)
			.map((robot) => ({ x: robot.at.x, y: robot.at.y, image: robotImage(robot.type) })),
		tool: enabledTools.includes(pointer.tool) ? pointer.tool : null,
		enabledTools,
		freeRobots: Object.fromEntries(robots.types.map(({ type, free }) => [type, free])),
		buildables,
		building: chosenBuilding,
		pickerOpen: Boolean(pointer.pickerOpen),
		placement: placementOf(game, data, pointer, chosenBuilding, layer),
		panel: onOrbit ? onOrbit.panel : pointer.selected ? panelOf(game, data, pointer.selected, layer, resources, planet) : null,
		// La casella del pannello, per centrarci la mappa con un clic sulla sua immagine.
		selected: pointer.selected ? { x: pointer.selected.x, y: pointer.selected.y, layer } : null,
		// Prima dell'atterraggio la mappa mostra dove conviene atterrare.
		page: pointer.page ?? null,
		reportSection: pointer.page === "report" ? pointer.reportSection ?? null : null,
		objectives: objectivesOf(objectives),
		window: pendingWindow,
		saves: pointer.savesOpen ? { ...game.getSaves(), inGame: true } : null,
		dialog: pointer.dialog ?? null,
		// Il pulsante Fine turno è spento mentre c'è una finestra aperta, come la tastiera.
		canEndTurn: !pendingWindow && !pointer.savesOpen && !pointer.dialog,
		notices: noticesView(game),
		report: pointer.page === "report" ? reportOf(game) : null,
		studies: pointer.page === "studies" ? studiesOf(game, data, pointer.study, pointer.collapsedStudies ?? []) : null,
		production: pointer.page === "production" ? productionOf(game, data, pointer.recipe) : null,
		focus: pointer.focus ?? null,
		landingZones: landed ? [] : game.getLandingZones().map((zone) => ({ ...zone, radius: data.rules.landingZones.radius }))
	};
}
