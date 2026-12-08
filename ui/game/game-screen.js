/**
 * La schermata di gioco (docs/ui/ui.md, "Viste"): tiene la Partita e collega le viste.
 *
 * Il flusso è unico: una vista manda un'intenzione, la schermata chiama il comando della Partita,
 * ricalcola la vista della partita e la passa a `update` di tutte le viste.
 */

import { buildGameView } from "./game-view.js";
import { intentForKey } from "./keys.js";
import * as mapView from "../isometric/map-view.js";
import * as colonyBar from "../shared/colony-bar.js";
import { getText } from "../shared/texts.js";

/** I comandi della Partita che le viste possono chiedere; le letture non ci sono. */
export const COMMANDS = ["advanceTurn", "place"];

/**
 * @param {HTMLElement} element
 * @param {{ game: object, data: object, images: Map<string, HTMLImageElement> }} options
 */
export function mount(element, { game, data, images })
{
	const screen = document.createElement("div");
	screen.className = "game-screen";
	element.append(screen);

	/** La casella sotto il puntatore: serve alla vista della partita per l'anteprima del piazzamento. */
	let hovered = null;
	const context = { data, images, getText, send, hover };
	const views = [mapView, colonyBar].map((view) => view.mount(screen, context));

	/** Un'intenzione è { command, args } con il nome di un comando della Partita. */
	function send(intent)
	{
		if(!COMMANDS.includes(intent.command))
		{
			throw new Error(`comando sconosciuto: ${intent.command}`);
		}
		game[intent.command](...intent.args);
		refresh();
	}

	function hover(tile)
	{
		hovered = tile;
		refresh();
	}

	function refresh()
	{
		const view = buildGameView(game, data, { hover: hovered });
		views.forEach((each) => each.update(view));
	}

	function onKeyDown(event)
	{
		const intent = intentForKey(event.key);
		// Tenere premuto il tasto non ripete il comando: un turno per pressione.
		if(intent && !event.repeat)
		{
			event.preventDefault();
			send(intent);
		}
	}

	window.addEventListener("keydown", onKeyDown);
	refresh();

	return {
		unmount()
		{
			window.removeEventListener("keydown", onKeyDown);
			views.forEach((each) => each.unmount());
			screen.remove();
		}
	};
}
