/**
 * La tastiera (docs/ui/ui.md, "Tastiera"): una tabella per i comandi della Partita; i tasti degli strumenti
 * stanno con gli strumenti (ui/shared/tools.js), quelli degli strati con gli strati (ui/shared/layers.js).
 */

import { TOOLS, BUILDINGS_BUTTON, PAGES, END_TURN_BUTTON } from "../shared/tools.js";
import { LAYER_BUTTONS, STEP_BUTTONS, stepLayer, canView } from "../shared/layers.js";

export const KEYS = {
	advanceTurn: END_TURN_BUTTON.key
};

/** Esc annulla lo strumento. */
export const CANCEL_KEY = "Escape";

/**
 * L'intenzione che un tasto manda a ui/game, oppure null.
 * @param {string} key il `KeyboardEvent.key`
 */
export function intentForKey(key)
{
	const command = Object.keys(KEYS).find((name) => KEYS[name] === key);
	return command ? { command, args: [] } : null;
}

/**
 * Lo strumento scelto con un tasto, o undefined se il tasto non c'entra.
 * @param {string} key
 */
export function toolForKey(key)
{
	return Object.keys(TOOLS).find((tool) => TOOLS[tool].key === key.toLowerCase());
}

/** Se il tasto apre o chiude il selettore degli edifici. */
export const isPickerKey = (key) => key.toLowerCase() === BUILDINGS_BUTTON.key;

/** La pagina che un tasto apre o chiude, o undefined se il tasto non c'entra. */
export const pageForKey = (key) => Object.keys(PAGES).find((page) => PAGES[page].key === key);

/**
 * Lo strato scelto con un tasto, o undefined se il tasto non c'entra o non si può andare là: l'Orbita (tasto 4, o Su
 * dalla superficie) solo con la mappa orbitale aperta.
 * @param {string} key
 * @param {string} current lo strato che si sta guardando
 * @param {boolean} [orbitOpen] se la mappa orbitale è aperta
 */
export function layerForKey(key, current, orbitOpen = false)
{
	const chosen = LAYER_BUTTONS.find((each) => each.key === key);
	if(chosen)
	{
		return canView(chosen.layer, orbitOpen) ? chosen.layer : undefined;
	}
	const button = Object.values(STEP_BUTTONS).find((each) => each.key === key);
	return button ? stepLayer(current, button.step, orbitOpen) : undefined;
}
