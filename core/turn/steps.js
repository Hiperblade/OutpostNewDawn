/**
 * I passi del turno, in ordine (docs/core/turn.md). Ogni passo è `(state, context)`: cambia lo stato
 * e aggiunge fatti a `context.report`. Li esporta il modulo che li possiede; qui si mettono solo in fila.
 *
 * L'esito si valuta a turno chiuso, dopo la chiusura.
 */

import { workStep } from "../production/work.js";
import { maintenanceStep } from "../production/maintenance.js";
import { robotsStep } from "../robots/robots.js";
import { laborStep } from "../population/census.js";
import { populationStep } from "../population/population-step.js";
import { arrivalsStep } from "../population/arrivals.js";
import { outcomeStep } from "../mission/outcome.js";
import { activeEventsStep, newEventsStep } from "../events/events.js";
import { orbitStep } from "../orbit/orbit.js";

export const STEPS = [activeEventsStep, laborStep, workStep, maintenanceStep, orbitStep, robotsStep, populationStep, arrivalsStep, newEventsStep];

/** I passi che la previsione salta: i nuovi eventi si scoprono solo giocando il turno. */
export const SKIPPED_IN_FORECAST = [newEventsStep];

/** I passi dopo la chiusura del turno, sullo stato già chiuso: scorte assestate e turno avanzato. */
export const AFTER_CLOSE = [outcomeStep];
