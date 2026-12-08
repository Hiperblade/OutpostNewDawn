/**
 * La tastiera (docs/ui/ui.md, "Tastiera"): una tabella per i comandi della Partita; i tasti degli strumenti
 * stanno con gli strumenti (ui/shared/tools.js).
 */

import { TOOLS } from "../shared/tools.js";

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
