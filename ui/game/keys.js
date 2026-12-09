/**
 * La tastiera (docs/ui/ui.md, "Tastiera"): una tabella per i comandi della Partita; i tasti degli strumenti
 * stanno con gli strumenti (ui/shared/tools.js), quelli degli strati con gli strati (ui/shared/layers.js).
 */

import { TOOLS, BUILDINGS_BUTTON, REPORT_BUTTON, STUDIES_BUTTON } from "../shared/tools.js";
import { LAYERS, LAYER_KEYS, STEP_BUTTONS, stepLayer } from "../shared/layers.js";

export const KEYS = {
	advanceTurn: "Enter"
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

/** Se il tasto apre o chiude la pagina Report. */
export const isReportKey = (key) => key === REPORT_BUTTON.key;

/** Se il tasto apre o chiude il pannello degli studi. */
export const isStudiesKey = (key) => key === STUDIES_BUTTON.key;

/**
 * Lo strato scelto con un tasto, o undefined se il tasto non c'entra o non si può andare oltre.
 * Su dalla superficie andrà all'Orbita, che non c'è ancora.
 * @param {string} key
 * @param {string} current lo strato che si sta guardando
 */
export function layerForKey(key, current)
{
	const index = LAYER_KEYS.indexOf(key);
	if(index >= 0)
	{
		return LAYERS[index];
	}
	const button = Object.values(STEP_BUTTONS).find((each) => each.key === key);
	return button ? stepLayer(current, button.step) : undefined;
}
