/**
 * Le azioni dei salvataggi che il menù e la partita hanno in comune (docs/ui/ui.md, "Salvataggi"): caricare uno slot,
 * eliminarlo, caricare da file. Il selettore dei file si apre dentro il clic su Sì, perché il browser lo apre solo da
 * un gesto del giocatore.
 */

import { loadGame, loadGameText, deleteSave } from "../../core/game/game.js";

/**
 * @param {{ data: object, storage: object, clock: () => number }} env
 * @param {{ parent: HTMLElement, useLoaded: (loaded: object) => void, showResult: (result: object | string) => void,
 *   closeDialog: () => void }} handlers `useLoaded` riceve una Partita o il motivo per cui non si è caricata
 * @returns {{ confirmed: Record<string, (slot: number | string) => void>, remove: () => void }} le azioni confermate
 */
export function loadActions({ data, storage, clock }, { parent, useLoaded, showResult, closeDialog })
{
	const picker = document.createElement("input");
	picker.type = "file";
	picker.accept = ".json,application/json";
	picker.hidden = true;
	picker.addEventListener("change", async () =>
	{
		const [chosen] = picker.files;
		picker.value = "";
		if(chosen)
		{
			useLoaded(loadGameText(await chosen.text(), { data, storage, clock }));
		}
	});
	parent.append(picker);
	return {
		confirmed: {
			load: (slot) => useLoaded(loadGame(slot, { data, storage, clock })),
			loadFile: () => { closeDialog(); picker.click(); },
			delete: (slot) => showResult(deleteSave(storage, slot))
		},
		remove: () => picker.remove()
	};
}
