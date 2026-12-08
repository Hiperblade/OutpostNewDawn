/**
 * Il turno (docs/core/turn.md): i passi in ordine, poi la chiusura. Turno vero e previsione sono lo stesso codice.
 */

import { STEPS } from "./steps.js";

/**
 * Gioca un turno sullo stato che riceve, cambiandolo.
 * @param {object} state
 * @param {{ data: object, random: { next: () => number }, mission: object }} context
 * @returns {{ turn: number, facts: object[] }} il resoconto del turno
 */
export function runTurn(state, context)
{
	const report = { turn: state.turn, facts: [] };
	const stepContext = { ...context, report };
	for(const step of STEPS)
	{
		step(state, stepContext);
	}
	closeTurn(state);
	return report;
}

/**
 * Lo stato previsto alla fine del turno, su una copia dello stato.
 * Il generatore casuale del contesto deve essere già una copia: la previsione lo consuma.
 */
export function forecast(state, context)
{
	const copy = structuredClone(state);
	runTurn(copy, context);
	return copy;
}

/**
 * La chiusura del turno. Per ora solo il turno che avanza; la conservazione dei materiali
 * arriva con i materiali (settleStock, docs/core/colony.md).
 */
export function closeTurn(state)
{
	state.turn += 1;
}
