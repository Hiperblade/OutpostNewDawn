/**
 * L'esito della partita (docs/core/mission.md, "Stato degli obiettivi"; docs/core/turn.md): a fine turno gli
 * obiettivi, le tappe, la vittoria e la sconfitta. Lo stato sta in `state.outcome`:
 * { stage, reached, streaks, terraformPoints, shipsLaunched, arrived, result, continued }
 * - `stage`: l'indice della tappa in corso; `reached`: le chiavi degli obiettivi raggiunti, che restano raggiunti;
 * - `streaks`: per chiave, i turni consecutivi in cui l'obiettivo è soddisfatto;
 * - `terraformPoints`, `shipsLaunched`: i contatori che non si ricavano dallo stato;
 * - `arrived`: se nella colonia sono già arrivate persone;
 * - `result`: null, oppure { outcome: "victory" | "defeat", reason }; `continued`: se dopo la vittoria si prosegue.
 */

import { OK } from "../map/placement.js";
import { MEASURES } from "./measures/index.js";
import { activeObjectives, currentStage, isStageComplete, allStagesDone, turnsLeft, TURN_LIMIT } from "./mission.js";
import { objectiveSteps } from "./requirements.js";
import { census } from "../population/census.js";

export function initialOutcome()
{
	return { stage: 0, reached: [], streaks: {}, terraformPoints: 0, shipsLaunched: 0, arrived: false, result: null, continued: false };
}

/** Il valore della misura di un obiettivo; `report` è il resoconto dell'ultimo turno. */
export const measureOf = (objective, state, data, report) => MEASURES[objective.measure].measure(state, objective.params, data, report);

/** Se il valore soddisfa il confronto dell'obiettivo. */
export const isMet = (objective, current) => (objective.compare === "atLeast" ? current >= objective.value : current <= objective.value);

/** Se la partita è finita: persa, oppure vinta e la colonia non prosegue. */
export const isOver = (state) => state.outcome.result !== null && !state.outcome.continued;

/** Se la partita è persa: non si salva più e il salvataggio automatico non c'è. */
export const isLost = (state) => state.outcome.result?.outcome === "defeat";

/** I comandi a partita finita: "ok" oppure il motivo `gameOver` con l'esito. */
export const checkPlaying = (state) => (isOver(state) ? { reason: "gameOver", data: { outcome: state.outcome.result.outcome } } : OK);

/** Proseguire dopo la vittoria: "ok" oppure il motivo `notWon`. */
export const checkContinue = (state) => (state.outcome.result?.outcome === "victory" && !state.outcome.continued ? OK : { reason: "notWon", data: {} });

/**
 * Gli obiettivi come li vede il giocatore: la tappa in corso, gli obiettivi della tappa e quelli sempre attivi (il
 * limite di turni ha `turnsLeft`), ciascuno con valore attuale, turni consecutivi, se è raggiunto e i requisiti; quanti
 * requisiti sono fatti (un obiettivo senza requisiti ne conta uno, se stesso); l'esito e se la partita è finita.
 * `report` è il resoconto dell'ultimo turno.
 */
export function objectivesStatus(mission, state, data, report)
{
	const { reached, streaks, result, continued } = state.outcome;
	const objectives = activeObjectives(mission, state).filter((objective) => objective.key !== TURN_LIMIT).map((objective) =>
	{
		const current = measureOf(objective, state, data, report);
		const streak = streaks[objective.key] ?? 0;
		const done = reached.includes(objective.key);
		return {
			...objective,
			current,
			streak,
			reached: done,
			steps: objectiveSteps(objective, state, data, { current, streak, met: done || isMet(objective, current) })
		};
	});
	const steps = objectives.flatMap((objective) => objective.steps ?? [{ done: objective.reached }]);
	return {
		stage: currentStage(mission, state),
		objectives,
		progress: { done: steps.filter((step) => step.done).length, total: steps.length },
		turnsLeft: turnsLeft(mission, state),
		result,
		continued,
		over: isOver(state)
	};
}

export function continueAfterVictory(state)
{
	state.outcome.continued = true;
}

/** Il Quartier generale c'è se almeno un edificio che lo è sta in piedi, anche da cantiere. */
const hasHeadquarters = (state, data) => state.buildings.some((building) => data.buildings[building.building].network?.headquarter);

/**
 * Il passo dell'esito, a turno chiuso: conta i punti di terraformazione del turno, aggiorna le serie di turni e gli
 * obiettivi raggiunti, apre la tappa dopo, poi decide vittoria e sconfitta, in quest'ordine: chi vince all'ultimo
 * turno vince. Fatti `objectiveReached` { objective }, `stageCompleted` { stage }, `victory` e `defeat` { reason }:
 * la chiave dell'obiettivo, "stages" se sono finite le tappe, "headquarters" o "extinction".
 */
export function outcomeStep(state, { data, mission, report })
{
	const { outcome } = state;
	if(isOver(state))
	{
		return;
	}
	const addFact = (fact) => report.facts.push(fact);
	outcome.terraformPoints += Object.values(report.work ?? {}).reduce((total, work) => total + (work.production.terraformPoint ?? 0), 0);
	const people = census(state, data).people;
	outcome.arrived ||= people > 0;

	const objectives = activeObjectives(mission, state);
	for(const objective of objectives.filter((each) => !outcome.reached.includes(each.key)))
	{
		const streak = isMet(objective, measureOf(objective, state, data, report)) ? (outcome.streaks[objective.key] ?? 0) + 1 : 0;
		outcome.streaks[objective.key] = streak;
		if(streak >= objective.forTurns)
		{
			outcome.reached.push(objective.key);
			delete outcome.streaks[objective.key];
			addFact({ type: "objectiveReached", objective: objective.key });
		}
	}
	const reachedWith = (wanted) => objectives.find((each) => each.outcome === wanted && outcome.reached.includes(each.key));
	const end = (result) =>
	{
		outcome.result = result;
		outcome.continued = false;
		addFact({ type: result.outcome, reason: result.reason });
	};

	if(!outcome.continued)
	{
		const stage = allStagesDone(mission, state) ? null : outcome.stage;
		if(stage !== null && isStageComplete(mission, state, stage))
		{
			outcome.stage += 1;
			addFact({ type: "stageCompleted", stage });
		}
		const victory = reachedWith("victory");
		if(victory || (stage !== null && allStagesDone(mission, state)))
		{
			end({ outcome: "victory", reason: victory?.key ?? "stages" });
			return;
		}
		const defeat = reachedWith("defeat");
		if(defeat)
		{
			end({ outcome: "defeat", reason: defeat.key });
			return;
		}
	}
	// Le sconfitte della colonia valgono anche dopo la vittoria.
	if(state.buildings.length > 0 && !hasHeadquarters(state, data))
	{
		end({ outcome: "defeat", reason: "headquarters" });
	}
	else if(outcome.arrived && people === 0)
	{
		end({ outcome: "defeat", reason: "extinction" });
	}
}
