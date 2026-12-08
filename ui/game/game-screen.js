/**
 * La schermata di gioco (docs/ui/ui.md, "Viste"): tiene la Partita e collega le viste.
 *
 * Il flusso è unico: una vista manda un'intenzione, la schermata chiama il comando della Partita,
 * ricalcola la vista della partita e la passa a `update` di tutte le viste.
 */

import { buildGameView } from "./game-view.js";
import { intentForKey, toolForKey, layerForKey } from "./keys.js";
import { LAYERS } from "../../core/map/site-generator.js";
import * as mapView from "../isometric/map-view.js";
import * as layerBar from "../isometric/layer-bar.js";
import * as colonyBar from "../shared/colony-bar.js";
import * as toolbar from "../shared/toolbar.js";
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

	/**
	 * Lo stato del puntatore, che serve alla vista della partita: lo strato che si guarda, la casella sotto
	 * il puntatore, lo strumento scelto e, mentre si traccia una linea di condotti, la casella dove è cominciata.
	 */
	const pointer = { layer: LAYERS[0], hover: null, tool: null, lineStart: null };
	const context = { data, images, getText, send, hover, selectTool, setLineStart, selectLayer };
	const views = [mapView, colonyBar, toolbar, layerBar].map((view) => view.mount(screen, context));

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
		pointer.hover = tile;
		refresh();
	}

	/** Sceglie uno strumento della barra, o lo annulla con null. */
	function selectTool(tool)
	{
		Object.assign(pointer, { tool, lineStart: null });
		refresh();
	}

	/** Cambia lo strato che si guarda; la telecamera resta dov'è e lo strumento scelto pure. */
	function selectLayer(layer)
	{
		Object.assign(pointer, { layer, lineStart: null });
		refresh();
	}

	/** La casella dove comincia la linea di condotti; null quando la linea è finita. */
	function setLineStart(tile)
	{
		pointer.lineStart = tile;
		refresh();
	}

	function refresh()
	{
		const view = buildGameView(game, data, pointer);
		views.forEach((each) => each.update(view));
	}

	function onKeyDown(event)
	{
		const tool = toolForKey(event.key);
		if(tool !== undefined)
		{
			selectTool(tool);
			return;
		}
		const layer = layerForKey(event.key, pointer.layer);
		if(layer)
		{
			event.preventDefault();
			selectLayer(layer);
			return;
		}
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
