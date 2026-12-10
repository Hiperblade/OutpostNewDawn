/**
 * Le proprietà ammesse nei dati (ADR 0005: ogni proprietà corrisponde a un comportamento del core).
 * Una proprietà che non sta qui è un errore. Per un oggetto annidato si indica il suo schema;
 * `ITEMS` vale per ogni elemento di un elenco; `ANY` accetta qualsiasi contenuto.
 */
export const ANY = Symbol("ANY");
export const ITEMS = Symbol("ITEMS");

const AMOUNTS = ANY;

/** I parametri del generatore per uno strato del sito (docs/data/sites.md). */
const TERRAIN = { rough: ANY, impervious: ANY, inaccessible: ANY, scale: ANY, shape: ANY };

export const SCHEMAS = {
	buildings: {
		category: ANY, priority: ANY, indestructible: ANY, verticalPassage: ANY,
		deployedOnly: ANY, alwaysAvailable: ANY, risk: ANY,
		placement: {
			layer: ANY, requires: ANY, robot: ANY, hiddenBelow: ANY, levelGround: ANY, limit: ANY, cost: AMOUNTS, launch: ANY, map: ANY,
			parts: { [ITEMS]: { dx: ANY, dy: ANY, layer: ANY, image: ANY } }
		},
		construction: { work: ANY, costPerTurn: AMOUNTS, image: ANY },
		operation: {
			staff: ANY, habitat: ANY, consumption: AMOUNTS, production: AMOUNTS, waste: AMOUNTS, capacity: AMOUNTS,
			disposal: AMOUNTS, cures: ANY, environment: ANY, slowsEpidemic: ANY, detects: ANY
		},
		arrivals: { kind: ANY, size: ANY, work: ANY, workPerTurn: ANY, perPerson: AMOUNTS },
		network: { ports: ANY, headquarter: ANY },
		lifecycle: {
			deploys: { [ITEMS]: { building: ANY, dx: ANY, dy: ANY } },
			revealsNearTiles: ANY, delivers: AMOUNTS, deliversCargo: ANY, lifetime: ANY, opensSlots: ANY
		}
	},
	studies: {
		image: ANY, points: ANY, costPerPoint: AMOUNTS, startState: ANY,
		requires: { studies: ANY, discoveries: ANY },
		unlocks: { buildings: ANY, recipes: ANY }
	},
	recipes: { image: ANY, points: ANY, costPerPoint: AMOUNTS, result: AMOUNTS },
	resources: { category: ANY, layer: ANY, image: ANY, color: ANY, discovery: ANY, aspects: ANY, map: ANY },
	materials: { category: ANY, space: ANY, flow: ANY },
	sites: { id: ANY, photo: ANY, size: { x: ANY, y: ANY }, seed: ANY, environment: ANY, terrain: { surface: TERRAIN, underground: TERRAIN, deep: TERRAIN } },
	events: {
		duration: ANY, intensity: ANY,
		trigger: { probability: ANY, scaledBy: ANY, once: ANY, conditions: { [ITEMS]: { measure: ANY, params: ANY, compare: ANY, value: ANY, visible: ANY } } },
		effects: {
			[ITEMS]: {
				effect: ANY, target: ANY, share: ANY, layers: ANY, damage: ANY, destroyChance: ANY, modifier: ANY, value: ANY, change: ANY,
				contagion: ANY, alien: ANY, people: ANY, radius: ANY, terrain: ANY, event: ANY, discovery: ANY
			}
		}
	}
};

/** I campi che il controllo dei riferimenti dà per scontati: senza, il dato non si può leggere. */
export const REQUIRED = {
	buildings: ["placement", "placement.layer", "placement.parts"],
	studies: ["points", "costPerPoint", "requires.studies", "requires.discoveries", "unlocks.buildings", "unlocks.recipes"],
	recipes: ["points", "costPerPoint", "result"],
	sites: ["id", "seed"],
	events: ["duration", "trigger", "trigger.probability", "effects"]
};

/** Segnala ogni campo obbligatorio che manca, indicato come percorso con i punti. */
export function checkRequired(where, value, paths, report)
{
	for(const path of paths)
	{
		const found = path.split(".").reduce((node, key) => node?.[key], value);
		if(found === undefined)
		{
			report(where, `manca "${path}"`);
		}
	}
}

/** Confronta un valore con il suo schema e segnala ogni proprietà sconosciuta. */
export function checkSchema(where, value, schema, report)
{
	if(schema === ANY || value === null || typeof value !== "object")
	{
		return;
	}
	if(Array.isArray(value))
	{
		value.forEach((item, index) => checkSchema(`${where}[${index}]`, item, schema[ITEMS] ?? ANY, report));
		return;
	}
	for(const [key, child] of Object.entries(value))
	{
		if(!(key in schema))
		{
			report(where, `proprietà sconosciuta "${key}"`);
			continue;
		}
		checkSchema(`${where}.${key}`, child, schema[key], report);
	}
}
