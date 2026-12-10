/**
 * Le frasi degli obiettivi e dei loro requisiti, per il riquadro degli obiettivi e il Report: un testo per misura in
 * data/texts/it/messages.json ("objective.<misura>" e "step.<requisito>"), riempito con parametri e valori.
 */

import { element } from "../shared/dom.js";

/** Una percentuale intera da una quota fra 0 e 1. */
const percent = (share) => Math.round(share * 100);

/** I segnaposto dei parametri: gli id del gioco diventano nomi da soli, gli altri si traducono qui. */
function paramsText({ params }, getText)
{
	return {
		...params,
		building: params.building ?? getText("objectiveAnyBuilding"),
		state: params.state ? getText(`objectiveState.${params.state}`) : undefined,
		who: params.who ? getText(`objectiveWho.${params.who}`) : undefined,
		happiness: params.happiness !== undefined ? percent(params.happiness) : undefined
	};
}

/** La frase di un obiettivo: esito, misura con valore attuale e da raggiungere, confronto, turni consecutivi. */
export function objectiveText(objective, getText)
{
	const parts = [getText(`objective.${objective.measure}`, { ...paramsText(objective, getText), current: objective.current, value: objective.value })];
	if(objective.compare === "atMost")
	{
		parts.push(getText("objectiveAtMost"));
	}
	if(objective.forTurns > 1)
	{
		parts.push(getText("objectiveStreak", { streak: objective.streak, forTurns: objective.forTurns }));
	}
	const text = parts.join(" ");
	return objective.outcome === "none" ? text : getText(`objectiveOutcome.${objective.outcome}`, { objective: text });
}

/** La frase di un requisito. */
export function stepText(step, getText)
{
	const values = step.step === "happiness" ? { ...step, current: percent(step.current), value: percent(step.value) } : step;
	return getText(`step.${step.step}`, values);
}

/** Una riga con il segno di fatto o da fare. */
export function checkRow(className, done, text)
{
	const row = element("div", `${className}${done ? " done" : ""}`);
	row.append(element("span", "objective-mark", done ? "✓" : "○"), element("span", "", text));
	return row;
}

/** Gli obiettivi uno per riga, ciascuno seguito dai suoi requisiti. */
export function objectiveRows(objectives, getText)
{
	return objectives.flatMap((objective) => [
		checkRow("objective-row", objective.reached, objectiveText(objective, getText)),
		...(objective.steps ?? []).map((step) => checkRow("objective-step", step.done, stepText(step, getText)))
	]);
}

/** Il titolo della tappa in corso, "Tappa 1 di 3: …", o null se non c'è. */
export const stageText = (stage, getText) => (stage ? getText("objectivesStage", { title: stage.title, index: stage.index + 1, count: stage.count }) : null);

/** I turni rimasti prima del limite, o null se non c'è limite. */
export const turnsLeftText = (turnsLeft, getText) => (turnsLeft === null ? null : getText("objectivesTurnsLeft", { turns: turnsLeft }));
