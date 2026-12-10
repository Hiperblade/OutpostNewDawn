/**
 * Le misure degli obiettivi (docs/core/mission.md, "Obiettivi"). Ogni misura è un modulo che esporta:
 * - `defaults`: { params, value }, i parametri e il valore predefiniti, che l'editor propone; un parametro che vale null
 *   è obbligatorio, uno che non c'è è facoltativo;
 * - `kinds`: per ogni parametro che cosa vale: il nome di una raccolta dei dati (l'id deve esserci),
 *   "buildingCategory" (una categoria di edifici), "share" (un numero da 0 a 1) o l'elenco dei valori ammessi;
 * - `measure(state, params, data, report)`: un numero; `report` è il resoconto dell'ultimo turno;
 * - `needs(params)`, se c'è: ciò che bisogna avere per arrivare alla misura, { study } o { building } o { material },
 *   da cui i requisiti ricavano la catena di studi;
 * - `conditions(state, params)`, se c'è: altri requisiti della misura, { step, current, value, done }.
 */

import * as buildings from "./buildings.js";
import * as study from "./study.js";
import * as material from "./material.js";
import * as population from "./population.js";
import * as happyColonists from "./happy-colonists.js";
import * as pointsOfInterest from "./points-of-interest.js";
import * as turn from "./turn.js";
import * as shipsLaunched from "./ships-launched.js";
import * as terraformPoints from "./terraform-points.js";
import * as discovery from "./discovery.js";
import * as wellbeing from "./wellbeing.js";
import * as happiness from "./happiness.js";
import * as uncontainedNests from "./uncontained-nests.js";

export const MEASURES = {
	buildings, study, material, population, happyColonists, pointsOfInterest, turn, shipsLaunched, terraformPoints,
	discovery, wellbeing, happiness, uncontainedNests
};

/** I confronti di una misura con il suo valore. */
export const COMPARES = ["atLeast", "atMost"];

/** Se la misura `current` soddisfa il confronto con il valore. */
export const isMet = ({ compare = "atLeast", value }, current) => (compare === "atLeast" ? current >= value : current <= value);

/** Se `value` va bene per un parametro del tipo `kind` (vedi `kinds` sopra). */
export function fitsKind(kind, value, data)
{
	if(Array.isArray(kind))
	{
		return kind.includes(value);
	}
	if(kind === "share")
	{
		return value >= 0 && value <= 1;
	}
	if(kind === "buildingCategory")
	{
		return Object.values(data.buildings).some((building) => building.category === value);
	}
	return value in data[kind];
}

/**
 * Il controllo di una misura con i suoi parametri, il confronto e il valore: lo usano gli obiettivi delle missioni e
 * le condizioni degli eventi. `report(where, problem)` riceve i problemi.
 */
export function checkMeasure(where, { measure: name, params = {}, compare, value }, data, report)
{
	const measure = MEASURES[name];
	if(!measure)
	{
		report(where, `la misura "${name}" non esiste`);
		return;
	}
	Object.entries(measure.defaults.params).filter(([param, each]) => each === null && params[param] === undefined)
		.forEach(([param]) => report(where, `manca il parametro "${param}"`));
	for(const [param, each] of Object.entries(params))
	{
		const kind = measure.kinds[param];
		if(kind === undefined)
		{
			report(where, `la misura "${name}" non ha il parametro "${param}"`);
		}
		else if(!fitsKind(kind, each, data))
		{
			report(where, `"${each}" non va bene per "${param}"`);
		}
	}
	if(compare !== undefined && !COMPARES.includes(compare))
	{
		report(where, `il confronto "${compare}" non esiste`);
	}
	if(value !== undefined && typeof value !== "number")
	{
		report(where, `il valore "${value}" non è un numero`);
	}
}
