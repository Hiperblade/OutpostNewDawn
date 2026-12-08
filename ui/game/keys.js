/**
 * La tastiera (docs/ui/ui.md, "Tastiera"): una tabella per i comandi della Partita; i tasti degli strumenti
 * stanno con gli strumenti (ui/shared/tools.js).
 */

import { TOOLS } from "../shared/tools.js";
import { LAYERS } from "../../core/map/site-generator.js";

export const KEYS = {
	advanceTurn: "Enter"
};

/** I tasti degli strati, in ordine dalla superficie in giù; Su e Giù salgono e scendono di uno. */
export const LAYER_KEYS = ["1", "2", "3"];
const LAYER_STEP_KEYS = { PageUp: -1, PageDown: 1 };

/** Lo strato `step` sotto `layer` (sopra se negativo), o undefined oltre gli estremi. */
export const stepLayer = (layer, step) => LAYERS[LAYERS.indexOf(layer) + step];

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
 * Lo strumento scelto con un tasto: il nome dello strumento, null per annullare, undefined se il tasto non c'entra.
 * @param {string} key
 */
export function toolForKey(key)
{
	if(key === CANCEL_KEY)
	{
		return null;
	}
	return Object.keys(TOOLS).find((tool) => TOOLS[tool].key === key.toLowerCase());
}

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
	const step = LAYER_STEP_KEYS[key];
	return step ? stepLayer(current, step) : undefined;
}
