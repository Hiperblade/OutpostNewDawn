/**
 * Le misure degli obiettivi (docs/core/mission.md, "Obiettivi"). Ogni misura è un modulo che esporta:
 * - `defaults`: { params, value }, i parametri e il valore predefiniti, che l'editor propone; un parametro che vale null
 *   è obbligatorio, uno che non c'è è facoltativo;
 * - `kinds`: per ogni parametro che cosa vale: il nome di una raccolta dei dati (l'id deve esserci), "share" (un
 *   numero da 0 a 1) o l'elenco dei valori ammessi;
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

export const MEASURES = { buildings, study, material, population, happyColonists, pointsOfInterest, turn, shipsLaunched, terraformPoints };
