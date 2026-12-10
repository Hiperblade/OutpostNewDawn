/**
 * Il turno (docs/core/turn.md): i passi in ordine, la chiusura, poi l'esito. Turno vero e previsione sono lo stesso codice.
 */

import { STEPS, AFTER_CLOSE, SKIPPED_IN_FORECAST } from "./steps.js";
import { settleStock, createLedger } from "../colony/stock.js";
import { learnSurfaceDeposits } from "../map/deposits.js";

/**
 * Gioca un turno sullo stato che riceve, cambiandolo.
 * @param {object} state
 * @param {{ data: object, random: { next: () => number }, mission: object }} context
 * @param {{ outcome?: boolean, newEvents?: boolean }} options `outcome` false salta l'esito: la previsione non vince e
 *   non perde; `newEvents` false salta i nuovi eventi: la previsione non svela gli imprevisti
 * @returns {{ turn: number, facts: object[] }} il resoconto del turno
 */
export function runTurn(state, context, { outcome = true, newEvents = true } = {})
{
	const report = { turn: state.turn, facts: [] };
	// Il registro del turno: scorte a inizio turno e ciò che arriva senza essere prodotto.
	const stepContext = { ...context, report, ledger: createLedger(state) };
	for(const step of STEPS.filter((each) => newEvents || !SKIPPED_IN_FORECAST.includes(each)))
	{
		step(state, stepContext);
	}
	closeTurn(state, stepContext);
	if(outcome)
	{
		AFTER_CLOSE.forEach((step) => step(state, stepContext));
	}
	return report;
}

/**
 * Il turno previsto, su una copia dello stato: { state, report }, lo stato alla fine del turno e il suo resoconto.
 * Senza l'esito e senza nuovi eventi: obiettivi, tappe, vittoria, sconfitta e imprevisti si decidono solo giocando il turno.
 * Il generatore casuale del contesto deve essere già una copia: la previsione lo consuma.
 */
export function forecast(state, context)
{
	const copy = structuredClone(state);
	const report = runTurn(copy, context, { outcome: false, newEvents: false });
	return { state: copy, report };
}

/**
 * La chiusura del turno: i giacimenti di superficie vicini agli edifici diventano conosciuti; l'eccedenza del turno si conserva fino alla capacità e il resto va perso (fatto
 * `materialsLost`), i flussi ripartono da zero, il turno avanza. `ledger` è il registro del turno (createLedger).
 */
export function closeTurn(state, { data, report, ledger })
{
	learnSurfaceDeposits(state, data, (fact) => report.facts.push(fact));
	const lost = settleStock(state, data, ledger);
	if(Object.keys(lost).length > 0)
	{
		report.facts.push({ type: "materialsLost", materials: lost });
	}
	state.turn += 1;
}
