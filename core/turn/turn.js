/**
 * Il turno (docs/core/turn.md): i passi in ordine, poi la chiusura. Turno vero e previsione sono lo stesso codice.
 */

import { STEPS } from "./steps.js";
import { settleStock } from "../colony/stock.js";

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
	closeTurn(state, stepContext);
	return report;
}

/**
 * Il turno previsto, su una copia dello stato: { state, report }, lo stato alla fine del turno e il suo resoconto.
 * Il generatore casuale del contesto deve essere già una copia: la previsione lo consuma.
 */
export function forecast(state, context)
{
	const copy = structuredClone(state);
	const report = runTurn(copy, context);
	return { state: copy, report };
}

/**
 * La chiusura del turno: le scorte si conservano fino alla capacità (per ora solo l'energia, fatto `energyLost`),
 * i flussi ripartono da zero, il turno avanza.
 */
export function closeTurn(state, { data, report })
{
	const lost = settleStock(state, data);
	if(lost.power)
	{
		report.facts.push({ type: "energyLost", amount: lost.power });
	}
	state.turn += 1;
}
