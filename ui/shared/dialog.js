/**
 * Il riquadro in sovrimpressione (docs/ui/ui.md, "Conferme ed errori"): titolo, testo e scelte. Lo usano le finestre
 * di fine partita e le conferme dei salvataggi; lo stile sta in ui/style.css (`.dialog-window`, sopra un `.dialog-overlay`).
 */

import { element } from "./dom.js";

/**
 * Il riquadro con le sue scelte; la prima prende il fuoco quando il riquadro entra nella pagina (`focusFirst`).
 * @param {{ title: string, text: string, choices: { text: string, action: () => void }[] }} content testi già tradotti
 * @param {string} [kind] la classe in più del riquadro
 */
export function dialogBox({ title, text, choices }, kind = "")
{
	const box = element("div", `dialog-window ${kind}`.trim());
	const buttons = element("div", "dialog-choices");
	for(const { text: label, action } of choices)
	{
		const button = element("button", "dialog-choice", label);
		button.addEventListener("click", action);
		buttons.append(button);
	}
	box.append(element("div", "dialog-title", title), element("div", "dialog-text", text), buttons);
	return box;
}

/** Dà il fuoco alla prima scelta del riquadro. */
export const focusFirst = (box) => box.querySelector(".dialog-choice")?.focus();

/**
 * Un controllo per ridisegnare un riquadro solo quando il suo contenuto cambia: la vista si ricalcola anche per un
 * passaggio del puntatore, e ridisegnare riporterebbe il fuoco sulla prima scelta.
 * @returns {(content: unknown) => boolean} se `content` è diverso dall'ultima volta
 */
export function changeTracker()
{
	let last;
	return (content) =>
	{
		const key = JSON.stringify(content ?? null);
		const changed = key !== last;
		last = key;
		return changed;
	};
}
