/**
 * La misura `buildings`: gli edifici completati che rispondono al selettore (docs/core/events.md, "Selettori"):
 * di un tipo, di uno strato, con personale, che consumano o producono un materiale, di una categoria; `state` dice se
 * contano tutti (`built`) o, fra quelli con il lavoro nel resoconto dell'ultimo turno, quelli che hanno lavorato
 * (`active`) o no, fermi, a riposo, spenti o scollegati (`stopped`). Prima del primo turno, o per un edificio finito in
 * questo turno, il lavoro non c'è: non è né attivo né fermo.
 */

import { selectBuildings, SELECTOR_KINDS } from "../../buildings/select.js";

export const defaults = { params: { state: "built" }, value: 1 };

export const kinds = SELECTOR_KINDS;

/** Ciò che serve per arrivare alla misura, per i requisiti: l'edificio, se è indicato. */
export const needs = ({ building }) => (building ? { building } : null);

/** @param {object} report il resoconto dell'ultimo turno, con `work` */
export const measure = (state, params, data, report) => selectBuildings(state, data, params, report?.work ?? null).length;
