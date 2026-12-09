/**
 * La finestra che ferma il gioco (docs/ui/ui.md, "Fine della partita"): l'inizio di una tappa, con il suo testo; la
 * vittoria (Continua a giocare, Menù); la sconfitta con il motivo (Ricomincia la partita, Menù). Mostra `view.window`.
 * Prossima missione arriverà con le campagne.
 */

import { element } from "../shared/dom.js";
import { objectiveText } from "../reports/objective-text.js";

/** Il motivo della sconfitta: una condizione di sconfitta, il limite di turni o la colonia perduta. */
function defeatText(window, getText)
{
	return window.objective
		? getText("defeatReason.objective", { objective: objectiveText(window.objective, getText) })
		: getText(`defeatReason.${window.reason}`);
}

/** Il contenuto e le scelte di ogni finestra. */
function contentOf(window, context)
{
	const { getText } = context;
	const choice = (text, action) => ({ text, action });
	if(window.kind === "stage")
	{
		return {
			title: getText("windowStage", { title: window.title, index: window.index + 1, count: window.count }),
			text: window.text,
			choices: [choice("windowNext", () => context.seeStage(window.index))]
		};
	}
	if(window.kind === "victory")
	{
		return {
			title: getText("windowVictory"),
			text: getText("windowVictoryText", { turn: window.turn }),
			choices: [choice("windowContinue", () => context.send({ command: "continueAfterVictory", args: [] })), choice("windowMenu", () => context.toMenu())]
		};
	}
	return {
		title: getText("windowDefeat"),
		text: `${defeatText(window, getText)} ${getText("windowDefeatTurn", { turn: window.turn })}`,
		choices: [choice("windowRestart", () => context.restart()), choice("windowMenu", () => context.toMenu())]
	};
}

/**
 * @param {HTMLElement} parent
 * @param {{ getText: Function, send: Function, seeStage: (index: number) => void, restart: () => void, toMenu: () => void }} context
 */
export function mount(parent, context)
{
	const overlay = element("div", "outcome-overlay");
	overlay.hidden = true;
	parent.append(overlay);
	return {
		update(view)
		{
			overlay.hidden = !view.window;
			if(!view.window)
			{
				return;
			}
			const { title, text, choices } = contentOf(view.window, context);
			const box = element("div", `outcome-window ${view.window.kind}`);
			const buttons = element("div", "outcome-choices");
			for(const { text: label, action } of choices)
			{
				const button = element("button", "outcome-choice", context.getText(label));
				button.addEventListener("click", action);
				buttons.append(button);
			}
			box.append(element("div", "outcome-title", title), element("div", "outcome-text", text), buttons);
			overlay.replaceChildren(box);
			buttons.firstChild.focus();
		},
		unmount()
		{
			overlay.remove();
		}
	};
}
