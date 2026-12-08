/**
 * La tastiera (docs/ui/ui.md, "Tastiera"): una sola tabella, comando della Partita → tasto.
 */

export const KEYS = {
	advanceTurn: "Enter"
};

/**
 * L'intenzione che un tasto manda a ui/game, oppure null.
 * @param {string} key il `KeyboardEvent.key`
 */
export function intentForKey(key)
{
	const command = Object.keys(KEYS).find((name) => KEYS[name] === key);
	return command ? { command, args: [] } : null;
}
