/**
 * Il controllo degli eventi, di data/events.json e di quelli delle missioni (docs/core/events.md): durata, innesco,
 * effetti dell'elenco chiuso con i loro campi, selettori. La forma (le proprietà ammesse) la controlla lo schema dei
 * dati; qui il significato. `report(where, problem)` riceve i problemi.
 */

import { checkMeasure } from "../mission/measures/index.js";
import { SELECTOR_FIELDS } from "../buildings/select.js";
import { LAYERS, LEVELING } from "../map/site-generator.js";
import { EFFECTS, NEEDS_AREA } from "./effects.js";

/** I modificatori ambientali: quelli del primo tipo di pianeta, che li ha tutti. */
export const modifiersOf = (data) => Object.keys(Object.values(data.planets.planetTypes)[0].environment);

const isShare = (value) => typeof value === "number" && value >= 0 && value <= 1;
const isCount = (value) => Number.isInteger(value) && value >= 0;
/** Un numero intero o un intervallo [min, max] di interi. */
const isRange = (value) => isCount(value) || (Array.isArray(value) && value.length === 2 && value.every(isCount) && value[0] <= value[1]);

/** Il controllo di un selettore di edifici (o di risorse, con `resource` se `resources` è vero). */
function checkSelector(where, selector, data, report, resources = false)
{
	if(resources && selector?.resource !== undefined)
	{
		if(!(selector.resource in data.resources))
		{
			report(where, `la risorsa "${selector.resource}" non esiste`);
		}
		return;
	}
	const valid = {
		building: (value) => value in data.buildings,
		layer: (value) => LAYERS.includes(value),
		staffed: (value) => typeof value === "boolean",
		consumes: (value) => value in data.materials,
		produces: (value) => value in data.materials,
		category: (value) => Object.values(data.buildings).some((building) => building.category === value),
		state: (value) => ["built", "active", "stopped"].includes(value)
	};
	for(const [field, value] of Object.entries(selector ?? {}))
	{
		if(!SELECTOR_FIELDS.includes(field))
		{
			report(where, `il selettore non ha il campo "${field}"`);
		}
		else if(!valid[field](value))
		{
			report(where, `"${value}" non va bene per "${field}"`);
		}
	}
}

/** Per ogni effetto, il controllo dei suoi campi. */
const EFFECT_CHECKS = {
	modifyEnvironment: (where, { modifier, value, change }, { data, report }) =>
	{
		if(!modifiersOf(data).includes(modifier))
		{
			report(where, `il modificatore "${modifier}" non esiste`);
		}
		if((value === undefined) === (change === undefined) || (value !== undefined && !(value >= 0 && value <= 100)) || (change !== undefined && typeof change !== "number"))
		{
			report(where, "serve un nuovo valore da 0 a 100 (value) oppure una variazione (change)");
		}
	},
	damageBuildings: (where, { layers, damage, destroyChance }, { report }) =>
	{
		if(!Array.isArray(layers) || !layers.every((layer) => LAYERS.includes(layer)))
		{
			report(where, "gli strati non vanno bene");
		}
		if(!isCount(damage) || !isShare(destroyChance))
		{
			report(where, "servono il danno per turno e la probabilità di distruzione");
		}
	},
	stopBuildings: (where, { target, share }, { data, report }) =>
	{
		checkSelector(where, target, data, report);
		if(!isShare(share))
		{
			report(where, "la quota va da 0 a 1");
		}
	},
	disease: (where, { contagion, alien }, { report }) =>
	{
		if(!isShare(contagion) || typeof alien !== "boolean")
		{
			report(where, "servono il contagio da 0 a 1 e se l'epidemia è aliena");
		}
	},
	kill: (where, { people }, { report }) =>
	{
		if(!isRange(people))
		{
			report(where, "il numero di persone non va bene");
		}
	},
	destroyInRadius: (where, { target, radius }, { data, report }) =>
	{
		checkSelector(where, target, data, report, true);
		if(!isCount(radius))
		{
			report(where, "il raggio non va bene");
		}
	},
	changeTerrain: (where, { terrain }, { report }) =>
	{
		if(!(terrain in LEVELING))
		{
			report(where, `la morfologia "${terrain}" non esiste`);
		}
	},
	then: (where, { event }, { events, report }) =>
	{
		if(!(event in events))
		{
			report(where, `l'evento "${event}" non esiste`);
		}
	}
};

/**
 * Il controllo di un evento. `events` sono tutti gli eventi che può citare con `then`.
 * @param {(where: string, problem: string) => void} report
 */
export function checkEvent(where, event, data, events, report)
{
	if(!isRange(event.duration))
	{
		report(`${where}.duration`, "la durata è un numero di turni o un intervallo");
	}
	if(event.intensity !== undefined && !isRange(event.intensity))
	{
		report(`${where}.intensity`, "l'intensità è un numero o un intervallo");
	}
	const { probability, scaledBy, once, conditions = [] } = event.trigger ?? {};
	if(!isShare(probability))
	{
		report(`${where}.trigger`, "la probabilità va da 0 a 1");
	}
	if(scaledBy !== undefined && !modifiersOf(data).includes(scaledBy))
	{
		report(`${where}.trigger`, `il modificatore "${scaledBy}" non esiste`);
	}
	if(once !== undefined && typeof once !== "boolean")
	{
		report(`${where}.trigger`, "once è vero o falso");
	}
	conditions.forEach((condition, i) => checkMeasure(`${where}.trigger.conditions.${i}`, condition, data, report));
	let hasArea = false;
	(Array.isArray(event.effects) ? event.effects : []).forEach((effect, i) =>
	{
		const at = `${where}.effects.${i}`;
		if(!(effect.effect in EFFECTS))
		{
			report(at, `l'effetto "${effect.effect}" non esiste`);
			return;
		}
		if(NEEDS_AREA.includes(effect.effect) && !hasArea)
		{
			report(at, `"${effect.effect}" vuole prima un effetto con un'area (destroyInRadius)`);
		}
		hasArea ||= effect.effect === "destroyInRadius";
		EFFECT_CHECKS[effect.effect](at, effect, { data, events, report });
	});
	if(!Array.isArray(event.effects) || event.effects.length === 0)
	{
		report(`${where}.effects`, "un evento ha almeno un effetto");
	}
}

/** Il controllo di un elenco di modificatori ambientali `{ <modificatore>: 0-100 }`. */
export function checkEnvironment(where, environment, data, report)
{
	for(const [modifier, value] of Object.entries(environment ?? {}))
	{
		if(!modifiersOf(data).includes(modifier))
		{
			report(where, `il modificatore "${modifier}" non esiste`);
		}
		else if(!(typeof value === "number" && value >= 0 && value <= 100))
		{
			report(where, `${modifier} va da 0 a 100`);
		}
	}
}
