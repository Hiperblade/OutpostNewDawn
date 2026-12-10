/**
 * La prova di una missione dall'editor (docs/editor/editor.md, "Prova missione"): l'editor scrive la missione in
 * modifica nell'archivio del browser e apre il gioco con `?test`; il gioco la legge e la fa partire senza salvataggi
 * né campagna.
 */

/** La chiave della missione in prova nell'archivio del browser. */
const TEST_KEY = "editor.test";

/** L'indirizzo del gioco in prova, relativo alla pagina dell'editor. */
export const TEST_URL = "../index.html?test";

/** Scrive la missione da provare. @param {{ setItem: (key: string, text: string) => void }} storage */
export const writeTestMission = (storage, mission) => storage.setItem(TEST_KEY, JSON.stringify(mission));

/**
 * La missione da provare, senza campagna, se l'indirizzo ha `?test` e l'archivio ne ha una; altrimenti null.
 * @param {string} search la parte `?…` dell'indirizzo
 * @param {{ getItem: (key: string) => string | null }} storage
 */
export function readTestMission(search, storage)
{
	const text = new URLSearchParams(search).has("test") ? storage.getItem(TEST_KEY) : null;
	if(!text)
	{
		return null;
	}
	const { campaign, ...mission } = JSON.parse(text);
	return mission;
}
