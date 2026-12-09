/**
 * I passi del turno, in ordine (docs/core/turn.md). Ogni passo è `(state, context)`: cambia lo stato
 * e aggiunge fatti a `context.report`. Li esporta il modulo che li possiede; qui si mettono solo in fila.
 *
 * Gli altri passi arrivano con i ticket di eventi, orbite ed esito.
 */

import { workStep } from "../production/work.js";
import { maintenanceStep } from "../production/maintenance.js";
import { robotsStep } from "../robots/robots.js";
import { laborStep } from "../population/census.js";
import { populationStep } from "../population/population-step.js";
import { arrivalsStep } from "../population/arrivals.js";

export const STEPS = [laborStep, workStep, maintenanceStep, robotsStep, populationStep, arrivalsStep];
