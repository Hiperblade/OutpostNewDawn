/**
 * Gli effetti degli eventi (docs/core/events.md, "Effetti"): un elenco chiuso, nome → comportamento. Ogni effetto può
 * avere `start` (alla partenza dell'evento: sceglie i bersagli), `apply` (a ogni turno dell'evento, dal turno dopo la
 * partenza; una volta sola negli eventi istantanei) ed `end` (alla fine di un evento duraturo).
 *
 * Ognuno riceve (state, context, entry, effect): `context` è quello del passo, con `data`, `random`, `addFact`
 * e `startEvent(id)`; `entry` l'evento in corso nello stato; `effect` la voce dell'effetto nei dati.
 */

import { selectBuildings } from "../buildings/select.js";
import { damageBuilding } from "../map/lifecycle.js";
import { partsOf } from "../map/placement.js";
import { LEVELING } from "../map/site-generator.js";
import { tileIndex } from "../map/tiles.js";
import { infect } from "../population/health.js";
import { removeAnyone } from "../population/people.js";

/** Un numero o un intervallo [min, max] di interi: estratto a caso nell'intervallo. */
export function amountOf(range, random)
{
	return Array.isArray(range) ? range[0] + Math.floor(random.next() * (range[1] - range[0] + 1)) : range;
}

/** `count` elementi scelti a caso, senza ripetizioni. */
function pickSome(items, count, random)
{
	const left = [...items];
	return Array.from({ length: Math.min(count, left.length) }, () => left.splice(Math.floor(random.next() * left.length), 1)[0]);
}

/** Il rischio di un edificio (docs/data/buildings.md): 1 se non lo dice. */
export const riskOf = (data, building) => data.buildings[building.building].risk ?? 1;

/**
 * I bersagli possibili di un effetto con `target`: le risorse del tipo `resource`, o gli edifici del selettore, con il
 * peso per la scelta (il rischio per gli edifici, 1 per le risorse) e il punto `{ x, y, layer }`.
 */
export function targetsOf(state, data, target)
{
	if(target.resource)
	{
		return state.site.resources.filter((resource) => resource.type === target.resource)
			.map(({ x, y, layer }) => ({ x, y, layer, weight: 1 }));
	}
	return selectBuildings(state, data, target)
		.map((building) => ({ x: building.x, y: building.y, layer: building.layer, weight: riskOf(data, building) }));
}

/** Un bersaglio scelto in proporzione al peso. */
function pickWeighted(targets, random)
{
	let pick = random.next() * targets.reduce((total, target) => total + target.weight, 0);
	return targets.find((target) => (pick -= target.weight) < 0) ?? targets[targets.length - 1];
}

/** Le caselle dell'area `{ x, y, layer, radius }` dentro il sito: il quadrato di lato 2 × raggio + 1. */
function tilesOf(state, { x, y, radius })
{
	const { size } = state.site;
	const tiles = [];
	for(let ty = Math.max(0, y - radius); ty <= Math.min(size.y - 1, y + radius); ty++)
	{
		for(let tx = Math.max(0, x - radius); tx <= Math.min(size.x - 1, x + radius); tx++)
		{
			tiles.push({ x: tx, y: ty });
		}
	}
	return tiles;
}

/** Se l'edificio ha una parte nell'area. */
function isInArea(data, building, area)
{
	return partsOf(data, building.building, building, building.layer).some((part) => part.layer === area.layer
		&& Math.abs(part.x - area.x) <= area.radius && Math.abs(part.y - area.y) <= area.radius);
}

/** Gli edifici attivi che rallentano le epidemie: ognuno dimezza il contagio. */
const slowingBuildings = (state, data) => state.buildings
	.filter((building) => !building.construction && building.on !== false && data.buildings[building.building].operation?.slowsEpidemic);

export const EFFECTS = {
	/** Cambia un modificatore ambientale per la durata dell'evento: `value` lo sostituisce, `change` gli somma. */
	modifyEnvironment: {
		start(state, context, entry, { modifier, value, change })
		{
			entry.environment = [...(entry.environment ?? []), value === undefined ? { modifier, change } : { modifier, value }];
		}
	},

	/** Ferma per tutta la durata una quota degli edifici del selettore, scelti a caso alla partenza. */
	stopBuildings: {
		start(state, { data, random, addFact }, entry, { target, share })
		{
			const candidates = selectBuildings(state, data, target);
			const stopped = pickSome(candidates, Math.round(candidates.length * share), random).map((building) => building.id);
			entry.stopped = [...(entry.stopped ?? []), ...stopped];
			if(stopped.length > 0)
			{
				addFact({ type: "buildingsStopped", event: entry.id, count: stopped.length });
			}
		}
	},

	/**
	 * A ogni turno danneggia tutti gli edifici e i cantieri degli strati indicati: `damage` × intensità, e ciascuno
	 * è distrutto con probabilità `destroyChance` × intensità. Gli edifici indistruttibili non si toccano.
	 */
	damageBuildings: {
		apply(state, { data, random, addFact }, entry, { layers, damage, destroyChance })
		{
			let damaged = 0;
			for(const building of state.buildings.filter((each) => layers.includes(each.layer) && !data.buildings[each.building].indestructible))
			{
				const destroyed = random.next() < destroyChance * entry.intensity;
				damageBuilding(state, data, building, destroyed ? building.integrity : damage * entry.intensity, addFact);
				damaged += 1;
			}
			if(damaged > 0)
			{
				addFact({ type: "eventDamage", event: entry.id, count: damaged });
			}
		}
	},

	/**
	 * A ogni turno ogni colono sano si ammala con probabilità `contagion`, dimezzata da ogni edificio che rallenta le
	 * epidemie; un'epidemia aliena non contagia più con lo studio del Vaccino. Alla fine, per altrettanti turni, i
	 * malati guariscono più facilmente.
	 */
	disease: {
		apply(state, { data, random, addFact }, entry, { contagion, alien })
		{
			if(alien && state.studies.completed.includes("vaccine"))
			{
				return;
			}
			const infected = infect(state, random, contagion / 2 ** slowingBuildings(state, data).length);
			if(infected > 0)
			{
				addFact({ type: "peopleInfected", event: entry.id, count: infected });
			}
		},
		end(state, context, entry)
		{
			state.events.recovery = Math.max(state.events.recovery, entry.duration);
		}
	},

	/** Muoiono `people` persone (un numero o un intervallo) scelte a caso fra coloni e cloni. */
	kill: {
		apply(state, { random, addFact }, entry, { people })
		{
			const count = removeAnyone(state, amountOf(people, random), random);
			if(count > 0)
			{
				addFact({ type: "peopleKilled", event: entry.id, count });
			}
		}
	},

	/**
	 * Alla partenza sceglie il bersaglio fra le risorse o gli edifici di `target` (gli edifici in proporzione al rischio);
	 * poi distrugge gli edifici dello stesso strato con una parte entro `radius` caselle. L'area resta per changeTerrain.
	 */
	destroyInRadius: {
		start(state, { data, random }, entry, { target, radius })
		{
			const { x, y, layer } = pickWeighted(targetsOf(state, data, target), random);
			entry.area = { x, y, layer, radius };
		},
		apply(state, { data, addFact }, entry)
		{
			state.buildings.filter((building) => isInArea(data, building, entry.area))
				.forEach((building) => damageBuilding(state, data, building, building.integrity, addFact));
		}
	},

	/** La stessa area di destroyInRadius prende la morfologia `terrain`. */
	changeTerrain: {
		apply(state, { addFact }, entry, { terrain })
		{
			const cells = state.site.layers[entry.area.layer];
			tilesOf(state, entry.area).forEach(({ x, y }) => cells[tileIndex(state.site.size, x, y)] = LEVELING[terrain]);
			addFact({ type: "terrainChanged", event: entry.id, layer: entry.area.layer, area: entry.area });
		}
	},

	/** Alla fine dell'evento ne parte un altro. */
	then: {
		end(state, { startEvent }, entry, { event })
		{
			startEvent(event);
		}
	}
};

/** Gli effetti che scelgono un bersaglio: un evento con uno di questi parte solo se c'è un bersaglio possibile. */
export const TARGETED = ["destroyInRadius"];

/** Gli effetti che hanno bisogno dell'area di un effetto precedente. */
export const NEEDS_AREA = ["changeTerrain"];
