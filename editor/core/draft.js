/**
 * La bozza dell'editor (docs/editor/editor.md, "Codice"): il file in modifica con la sua storia per annulla e ripeti.
 * Una modifica è `{ path, value }`: il percorso dei campi (nomi e indici) e il valore nuovo; `undefined` toglie il
 * campo. La bozza non si tocca mai: ogni operazione ne restituisce una nuova.
 */

/** Quanti passi si possono annullare. */
export const HISTORY_LIMIT = 100;

/** La bozza di un file appena aperto: niente da annullare né da ripetere. */
export const createDraft = (file) => ({ file, past: [], future: [] });

/** Il valore con il campo al percorso cambiato, senza toccare l'originale; `undefined` toglie il campo. */
export function setIn(value, path, next)
{
	if(path.length === 0)
	{
		return next;
	}
	const [key, ...rest] = path;
	const copy = Array.isArray(value) ? [...value] : { ...value };
	const changed = setIn(value?.[key] ?? (typeof rest[0] === "number" ? [] : {}), rest, next);
	if(changed === undefined && !Array.isArray(copy))
	{
		delete copy[key];
	}
	else
	{
		copy[key] = changed;
	}
	return copy;
}

/** Il valore al percorso, o undefined. */
export const getIn = (value, path) => path.reduce((each, key) => each?.[key], value);

/** La bozza dopo la modifica: la storia si allunga (fino a HISTORY_LIMIT passi) e non c'è più niente da ripetere. */
export function applyChange(draft, { path, value })
{
	return { file: setIn(draft.file, path, value), past: [...draft.past, draft.file].slice(-HISTORY_LIMIT), future: [] };
}

export const canUndo = (draft) => draft.past.length > 0;
export const canRedo = (draft) => draft.future.length > 0;

/** La bozza com'era prima dell'ultima modifica; uguale se non c'è niente da annullare. */
export function undo(draft)
{
	if(!canUndo(draft))
	{
		return draft;
	}
	return { file: draft.past.at(-1), past: draft.past.slice(0, -1), future: [draft.file, ...draft.future] };
}

/** La bozza con la modifica annullata rifatta; uguale se non c'è niente da ripetere. */
export function redo(draft)
{
	if(!canRedo(draft))
	{
		return draft;
	}
	return { file: draft.future[0], past: [...draft.past, draft.file], future: draft.future.slice(1) };
}
