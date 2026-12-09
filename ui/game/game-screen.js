/**
 * La schermata di gioco (docs/ui/ui.md, "Viste"): tiene la Partita e collega le viste.
 *
 * Il flusso è unico: una vista manda un'intenzione, la schermata chiama il comando della Partita,
 * ricalcola la vista della partita e la passa a `update` di tutte le viste.
 */

import { buildGameView } from "./game-view.js";
import { intentForKey, toolForKey, layerForKey, isPickerKey, pageForKey, CANCEL_KEY } from "./keys.js";
import { createPointer, withTool, withBuilding, withPickerToggled, withLayer, cancelled, afterCommand, withPageToggled, withReportSection, withStageSeen, withStudySelected, withRecipeSelected, withFocus } from "./pointer.js";
import * as mapView from "../isometric/map-view.js";
import * as layerBar from "../isometric/layer-bar.js";
import * as colonyBar from "../shared/colony-bar.js";
import * as toolbar from "./toolbar.js";
import * as buildingPicker from "./building-picker.js";
import * as buildingPanel from "./building-panel.js";
import * as reportPage from "../reports/report-page.js";
import * as studiesPage from "../reports/studies-page.js";
import * as productionPage from "../reports/production-page.js";
import * as objectivesBox from "./objectives-box.js";
import * as outcomeWindow from "./outcome-window.js";
import { getText } from "../shared/texts.js";

/** I comandi della Partita che le viste possono chiedere; le letture non ci sono. */
export const COMMANDS = ["advanceTurn", "place", "setPrecedence", "turnOn", "turnOff", "demolish", "enqueue", "dequeue", "reorder", "setQuantity", "continueAfterVictory"];

/**
 * @param {HTMLElement} element
 * @param {{ game: object, data: object, images: Map<string, HTMLImageElement> }} options
 */
export function mount(element, { game: startingGame, data, images })
{
	/** La Partita: "Ricomincia la partita" la sostituisce con una nuova. */
	let game = startingGame;
	const screen = document.createElement("div");
	screen.className = "game-screen";
	element.append(screen);

	/** Lo stato del puntatore (ui/game/pointer.js): lo cambiano solo le funzioni qui sotto. */
	let pointer = createPointer();

	/** Un'intenzione è { command, args } con il nome di un comando della Partita. */
	function send(intent)
	{
		if(!COMMANDS.includes(intent.command))
		{
			throw new Error(`comando sconosciuto: ${intent.command}`);
		}
		const result = game[intent.command](...intent.args);
		change(afterCommand(pointer, intent, result));
	}

	/** Cambia lo stato del puntatore e ridisegna. */
	function change(next)
	{
		pointer = next;
		refresh();
	}

	const hover = (tile) => change({ ...pointer, hover: tile });
	const selectTool = (tool) => change(withTool(pointer, tool));
	const selectBuilding = (building) => change(withBuilding(pointer, building));
	const togglePicker = () => change(withPickerToggled(pointer));
	const select = (tile) => change({ ...pointer, selected: tile });
	const cancel = () => change(cancelled(pointer));
	const selectLayer = (layer) => change(withLayer(pointer, layer, data));
	const setLineStart = (tile) => change({ ...pointer, lineStart: tile });
	const togglePage = (page) => change(withPageToggled(pointer, page));
	const selectStudy = (study) => change(withStudySelected(pointer, study));
	const selectRecipe = (recipe) => change(withRecipeSelected(pointer, recipe));
	const focusBuilding = (id) => change(withFocus(pointer, game.getState().buildings.find((building) => building.id === id)));
	const focusTile = (tile, layer) => change(withFocus(pointer, { ...tile, layer }));
	const openReportSection = (section) => change(withReportSection(pointer, section));
	const seeStage = (index) => change(withStageSeen(pointer, index));
	const restart = () =>
	{
		game = game.restart(Math.floor(Math.random() * 2 ** 31));
		change(createPointer());
	};
	// Il menù arriverà con il suo ticket: per ora si torna all'avvio dell'applicazione.
	const toMenu = () => window.location.reload();

	const context = {
		data, images, getText, send, hover, selectTool, selectBuilding, togglePicker, setLineStart, selectLayer, select, cancel,
		togglePage, selectStudy, selectRecipe, focusBuilding, focusTile, openReportSection, seeStage, restart, toMenu
	};
	const views = [mapView, colonyBar, toolbar, buildingPicker, buildingPanel, layerBar, objectivesBox, reportPage, studiesPage, productionPage, outcomeWindow]
		.map((view) => view.mount(screen, context));

	/** L'ultima vista della partita: mentre c'è una finestra aperta la tastiera non comanda il gioco. */
	let current = null;

	function refresh()
	{
		current = buildGameView(game, data, pointer);
		views.forEach((each) => each.update(current));
	}

	function onKeyDown(event)
	{
		if(current.window)
		{
			return;
		}
		if(event.key === CANCEL_KEY)
		{
			cancel();
			return;
		}
		const page = pageForKey(event.key);
		if(page)
		{
			event.preventDefault();
			togglePage(page);
			return;
		}
		if(isPickerKey(event.key))
		{
			togglePicker();
			return;
		}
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
