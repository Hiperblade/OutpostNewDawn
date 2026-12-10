/**
 * Controllo dei dati del gioco: restituisce l'elenco dei problemi trovati, vuoto se va tutto bene.
 * Ogni problema è una frase che dice dove sta e cosa non va.
 */

import { SCHEMAS, REQUIRED, checkSchema, checkRequired } from "./schema.js";
import { SHAPES } from "../map/site-generator.js";
// Le chiavi di `capacity` che indicano uno spazio invece di un materiale.
import { SPACES } from "../colony/stock.js";
// Nei costi per punto la manodopera non è un materiale.
import { LABOR } from "../production/queues.js";
import { checkEvent, checkEnvironment } from "../events/validate.js";
import { checkOrbitSlots, checkOrbitData, checkOrbitalBuildings } from "../orbit/validate.js";

const BUILDING_MATERIAL_FIELDS = ["production", "consumption", "waste", "disposal"];

/** I parametri delle misure (obiettivi, condizioni degli eventi) che citano un id, e dove cercarlo. */
const PARAM_REFERENCES = {
	study: ["studies", "studio"],
	discovery: ["discoveries", "scoperta"],
	building: ["buildings", "edificio"],
	consumes: ["materials", "materiale"],
	material: ["materials", "materiale"]
};

export function validateData(data)
{
	const problems = [];
	const report = (where, message) => problems.push(`${where}: ${message}`);

	// Prima la forma: i controlli dei riferimenti leggono campi che devono esserci.
	for(const [file, schema] of Object.entries(SCHEMAS))
	{
		for(const [id, entry] of Object.entries(data[file]))
		{
			checkSchema(`${file}.${id}`, entry, schema, report);
			checkRequired(`${file}.${id}`, entry, REQUIRED[file] ?? [], report);
		}
	}
	if(problems.length > 0)
	{
		return problems;
	}

	const checkIds = (where, ids, table, what) =>
	{
		for(const id of ids ?? [])
		{
			if(!(id in table))
			{
				report(where, `${what} inesistente "${id}"`);
			}
		}
	};
	const checkMaterials = (where, amounts, allowed = []) =>
	{
		const unknown = Object.keys(amounts ?? {}).filter((material) => !allowed.includes(material));
		checkIds(where, unknown, data.materials, "materiale");
	};

	for(const [id, building] of Object.entries(data.buildings))
	{
		const where = `buildings.${id}`;
		const operation = building.operation ?? {};
		for(const field of BUILDING_MATERIAL_FIELDS)
		{
			checkMaterials(`${where}.${field}`, operation[field]);
		}
		checkMaterials(`${where}.capacity`, operation.capacity, SPACES);
		// Un materiale che sta in uno spazio non ha capacità propria: la capacità va data allo spazio.
		for(const material of Object.keys(operation.capacity ?? {}).filter((key) => data.materials[key]?.space))
		{
			report(`${where}.capacity`, `"${material}" sta nello spazio "${data.materials[material].space}": la capacità va data allo spazio`);
		}
		const requires = building.placement.requires;
		checkIds(`${where}.placement`, requires ? [requires] : [], data.resources, "richiede la risorsa");
		const deployed = (building.lifecycle?.deploys ?? []).map((deploy) => deploy.building);
		checkIds(`${where}.lifecycle`, deployed, data.buildings, "dispiega l'edificio");
		checkParts(where, building.placement.parts, report);
	}

	for(const [id, recipe] of Object.entries(data.recipes))
	{
		checkMaterials(`recipes.${id}.costPerPoint`, recipe.costPerPoint, [LABOR]);
		if(Object.keys(recipe.costPerPoint).length === 0)
		{
			// Una ricetta senza costo produrrebbe pezzi senza fine in un turno.
			report(`recipes.${id}.costPerPoint`, "vuoto: una ricetta costa almeno qualcosa per punto");
		}
		checkMaterials(`recipes.${id}.result`, recipe.result);
	}

	for(const [id, study] of Object.entries(data.studies))
	{
		const where = `studies.${id}`;
		checkMaterials(`${where}.costPerPoint`, study.costPerPoint);
		if(Object.keys(study.costPerPoint).length === 0)
		{
			// Uno studio senza costo si completerebbe gratis in un turno.
			report(`${where}.costPerPoint`, "vuoto: uno studio costa almeno un'unità di ricerca per punto");
		}
		checkIds(where, study.requires.studies, data.studies, "richiede lo studio");
		checkIds(where, study.requires.discoveries, data.discoveries, "richiede la scoperta");
		checkIds(where, study.unlocks.buildings, data.buildings, "sblocca l'edificio");
		checkIds(where, study.unlocks.recipes, data.recipes, "sblocca la ricetta");
	}

	for(const [id, resource] of Object.entries(data.resources))
	{
		checkIds(`resources.${id}`, resource.discovery ? [resource.discovery] : [], data.discoveries, "scoperta");
	}
	for(const [id, category] of Object.entries(data.cargo))
	{
		checkMaterials(`cargo.${id}`, category.items);
	}
	for(const planet of data.planets.planets)
	{
		checkIds(`planets.${planet.id}`, [planet.type], data.planets.planetTypes, "tipo di pianeta");
	}
	for(const file of ["objectives", "events"])
	{
		for(const [id, entry] of Object.entries(data[file]))
		{
			forEachParams(entry, (params) =>
			{
				for(const [key, [table, what]] of Object.entries(PARAM_REFERENCES))
				{
					checkIds(`${file}.${id}`, key in params ? [params[key]] : [], data[table], what);
				}
			});
		}
	}

	for(const [id, site] of Object.entries(data.sites))
	{
		checkSite(`sites.${id}`, id, site, report);
	}

	for(const [id, event] of Object.entries(data.events))
	{
		checkEvent(`events.${id}`, event, data, data.events, report);
	}
	for(const [id, site] of Object.entries(data.sites))
	{
		checkEnvironment(`sites.${id}.environment`, site.environment, data, report);
	}
	checkOrbitData(data.orbit, report);
	checkOrbitalBuildings(data, report);
	for(const [type, planetType] of Object.entries(data.planets.planetTypes))
	{
		checkOrbitSlots(`planets.planetTypes.${type}.orbitSlots`, planetType.orbitSlots, data, report);
	}
	for(const planet of data.planets.planets)
	{
		checkEnvironment(`planets.${planet.id}.environment`, planet.environment, data, report);
	}

	checkProducers(data, report);
	checkStudyCycles(data, report);
	checkUnlocks(data, report);
	checkDiscoverySources(data, report);
	return problems;
}

/**
 * Un sito: l'id è quello del file, le forme sono note, le quote sono fra 0 e 100 e insieme non passano
 * il 100%, la scala è almeno 1.
 */
function checkSite(where, id, site, report)
{
	if(site.id !== id)
	{
		report(where, `l'id dentro il file è "${site.id}"`);
	}
	for(const [layer, params] of Object.entries(site.terrain ?? {}))
	{
		const at = `${where}.terrain.${layer}`;
		if(!(params.shape in SHAPES))
		{
			report(at, `forma sconosciuta "${params.shape}"`);
		}
		for(const key of ["rough", "impervious", "inaccessible"])
		{
			if(!(params[key] >= 0 && params[key] <= 100))
			{
				report(at, `"${key}" deve stare fra 0 e 100, vale ${params[key]}`);
			}
		}
		if(!(params.scale >= 1))
		{
			report(at, `"scale" deve essere almeno 1, vale ${params.scale}`);
		}
		const total = params.rough + params.impervious + params.inaccessible;
		if(total > 100)
		{
			report(at, `le quote fanno ${total}%, più di 100`);
		}
	}
}

/** Chiama `visit` su ogni oggetto `params` che si trova dentro `value`, a qualsiasi profondità. */
function forEachParams(value, visit)
{
	if(value === null || typeof value !== "object")
	{
		return;
	}
	for(const [key, child] of Object.entries(value))
	{
		if(key === "params" && child !== null && typeof child === "object")
		{
			visit(child);
		}
		forEachParams(child, visit);
	}
}

/** Due parti dello stesso edificio non possono stare sulla stessa casella dello stesso strato. */
function checkParts(where, parts, report)
{
	const seen = new Set();
	for(const part of parts)
	{
		const key = `${part.dx},${part.dy},${part.layer}`;
		if(seen.has(key))
		{
			report(`${where}.placement`, `parti sovrapposte in (${key})`);
		}
		seen.add(key);
	}
}

/**
 * Ogni materiale consumato deve avere almeno una fonte: un edificio che lo produce o lo consegna,
 * una ricetta, oppure il carico iniziale.
 */
function checkProducers(data, report)
{
	const sources = new Set();
	const addSources = (amounts) => Object.keys(amounts ?? {}).forEach((material) => sources.add(material));
	for(const building of Object.values(data.buildings))
	{
		addSources(building.operation?.production);
		addSources(building.lifecycle?.delivers);
	}
	for(const recipe of Object.values(data.recipes))
	{
		addSources(recipe.result);
	}
	for(const category of Object.values(data.cargo))
	{
		addSources(category.items);
	}

	const firstConsumer = new Map();
	const addConsumer = (where, amounts) =>
	{
		for(const material of Object.keys(amounts ?? {}))
		{
			if(material !== LABOR && !firstConsumer.has(material))
			{
				firstConsumer.set(material, where);
			}
		}
	};
	for(const [id, building] of Object.entries(data.buildings))
	{
		const where = `buildings.${id}`;
		addConsumer(where, building.operation?.consumption);
		addConsumer(where, building.placement.cost);
		addConsumer(where, building.construction?.costPerTurn);
		addConsumer(where, building.arrivals?.perPerson);
	}
	for(const [id, recipe] of Object.entries(data.recipes))
	{
		addConsumer(`recipes.${id}`, recipe.costPerPoint);
	}
	for(const [id, study] of Object.entries(data.studies))
	{
		addConsumer(`studies.${id}`, study.costPerPoint);
	}

	for(const [material, where] of firstConsumer)
	{
		if(!sources.has(material))
		{
			report(where, `consuma "${material}", ma nessuno lo produce`);
		}
	}
}

/** I requisiti degli studi non devono chiudersi in un ciclo, altrimenti nessuno di quegli studi si potrebbe fare. */
function checkStudyCycles(data, report)
{
	const checked = new Set();
	const visit = (id, path) =>
	{
		if(path.includes(id))
		{
			const cycle = path.slice(path.indexOf(id)).concat(id);
			report("studies", `ciclo fra i requisiti: ${cycle.join(" → ")}`);
			return;
		}
		if(checked.has(id) || !(id in data.studies))
		{
			return;
		}
		for(const required of data.studies[id].requires.studies)
		{
			visit(required, path.concat(id));
		}
		checked.add(id);
	};
	for(const id of Object.keys(data.studies))
	{
		visit(id, []);
	}
}

/**
 * Ogni scoperta arriva da qualche parte (GLOSSARY.md, "Scoperta"): è la scoperta di una risorsa, una voce del carico o
 * la scoperta dell'effetto `discover` di un evento.
 */
function checkDiscoverySources(data, report)
{
	const sources = new Set([
		...Object.values(data.resources).map((resource) => resource.discovery),
		...Object.values(data.cargo).flatMap((category) => Object.keys(category.items)),
		...Object.values(data.events).flatMap((event) => event.effects.filter((effect) => effect.effect === "discover").map((effect) => effect.discovery))
	]);
	for(const id of Object.keys(data.discoveries).filter((each) => !sources.has(each)))
	{
		report(`discoveries.${id}`, "nessuna risorsa, voce del carico o evento la fa arrivare");
	}
}

/**
 * Ogni edificio e ogni ricetta li sblocca uno studio. Fanno eccezione gli edifici che il giocatore
 * non sceglie: quelli dispiegati da un altro edificio e il Modulo d'Atterraggio, sempre disponibile.
 */
function checkUnlocks(data, report)
{
	const studies = Object.values(data.studies);
	const buildings = new Set(studies.flatMap((study) => study.unlocks.buildings));
	const recipes = new Set(studies.flatMap((study) => study.unlocks.recipes));
	for(const [id, building] of Object.entries(data.buildings))
	{
		if(!buildings.has(id) && !building.deployedOnly && !building.alwaysAvailable)
		{
			report(`buildings.${id}`, "nessuno studio lo sblocca");
		}
	}
	for(const id of Object.keys(data.recipes))
	{
		if(!recipes.has(id))
		{
			report(`recipes.${id}`, "nessuno studio la sblocca");
		}
	}
}
