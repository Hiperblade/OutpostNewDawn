/**
 * I passi del turno, in ordine (docs/core/turn.md). Ogni passo è `(state, context)`: cambia lo stato
 * e aggiunge fatti a `context.report`. Li esporta il modulo che li possiede; qui si mettono solo in fila.
 *
 * Gli altri passi arrivano con i ticket di robot, popolazione, eventi ed esito.
 */

import { workStep } from "../production/work.js";
import { maintenanceStep } from "../production/maintenance.js";
import { robotsStep } from "../robots/robots.js";

export const STEPS = [workStep, maintenanceStep, robotsStep];
