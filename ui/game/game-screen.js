/**
 * La schermata di gioco (docs/ui/ui.md, "Viste"): tiene la Partita e collega le viste.
 *
 * Il flusso è unico: una vista manda un'intenzione, la schermata chiama il comando della Partita,
 * ricalcola la vista della partita e la passa a `update` di tutte le viste.
 */

import { buildGameView } from "./game-view.js";
import { intentForKey, toolForKey, layerForKey, isPickerKey, pageForKey, CANCEL_KEY } from "./keys.js";
import { createPointer, withSavesToggled, withDialog, withTool, withBuilding, withPickerToggled, withLayer, cancelled, afterCommand, withPageToggled, withReportSection, withStageSeen, withStudySelected, withStudyCollapsed, withRecipeSelected, withFocus } from "./pointer.js";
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
import * as noticesBox from "./notices-box.js";
import * as outcomeWindow from "./outcome-window.js";
import * as savesWindow from "../shared/saves-window.js";
import { randomSeed } from "../shared/seed.js";
import { getText } from "../shared/texts.js";
import { OK } from "../../core/game/game.js";
import { loadActions } from "../shared/saves-actions.js";
import { SAVES_BUTTON } from "../shared/tools.js";

/** I comandi della Partita che le viste possono chiedere; le letture non ci sono. */
export const COMMANDS = ["advanceTurn", "place", "setPrecedence", "turnOn", "turnOff", "demolish", "enqueue", "dequeue", "reorder", "setQuantity", "continueAfterVictory", "launchShip"];

/**
 * @param {HTMLElement} element
 * @param {{ game: object, data: object, images: Map<string, HTMLImageElement>, storage: object, clock: () => number,
 *   music: object, toMenu: () => void, nextMission?: (game: object) => (() => void) | null, dialog?: object }} options
 *   `storage` e `clock` sono gli adapter dei salvataggi; `music` la musica di sottofondo (ui/shared/sound.js);
 *   `toMenu` torna al menù iniziale; `nextMission` dà la funzione che avvia la missione dopo nella campagna, o null; `dialog` un riquadro
 *   da mostrare subito
 */
export function mount(element, { game: startingGame, data, images, storage, clock, music, toMenu, nextMission = () => null, dialog = null })
{
	/** La Partita: "Ricomincia la partita" e i caricamenti la sostituiscono. */
	let game = startingGame;
	const screen = document.createElement("div");
	screen.className = "game-screen";
	element.append(screen);

	/** Lo stato del puntatore (ui/game/pointer.js): lo cambiano solo le funzioni qui sotto. */
	/** Il puntatore di una Partita che entra: se è già stata giocata (ripresa o caricata), la sua tappa è già vista. */
	const pointerFor = (entering) => withStageSeen(createPointer(), entering.getState().turn > 0 ? entering.getObjectives().stage?.index ?? -1 : -1);
	let pointer = withDialog(pointerFor(game), dialog);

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
	const toggleStudyCollapse = (study) => change(withStudyCollapsed(pointer, study));
	const selectRecipe = (recipe) => change(withRecipeSelected(pointer, recipe));
	const focusBuilding = (id) => change(withFocus(pointer, game.getState().buildings.find((building) => building.id === id)));
	const focusTile = (tile, layer) => change(withFocus(pointer, { ...tile, layer }));
	const openReportSection = (section) => change(withReportSection(pointer, section));
	const seeStage = (index) => change(withStageSeen(pointer, index));
	const restart = () =>
	{
		game = game.restart(randomSeed());
		change(createPointer());
	};

	// I salvataggi (docs/ui/ui.md, "Salvataggi"): un comando che non riesce mostra il suo motivo nel riquadro.
	const toggleSaves = () => change(withSavesToggled(pointer));
	const ask = (action, slot = null) => change(withDialog(pointer, { kind: "confirm", action, slot }));
	const closeDialog = () => change(withDialog(pointer, null));
	const showResult = (result) => change(withDialog(pointer, result === OK ? null : { kind: "error", ...result }));
	const saveHere = (slot) => showResult(game.save(slot));
	/** Una Partita caricata prende il posto di quella in corso. */
	const useLoaded = (loaded) =>
	{
		if(loaded.reason)
		{
			showResult(loaded);
			return;
		}
		game = loaded;
		change(pointerFor(game));
	};
	const saveToFile = () =>
	{
		const { mission, turn } = game.getState();
		const link = document.createElement("a");
		link.href = URL.createObjectURL(new Blob([game.saveText()], { type: "application/json" }));
		link.download = getText("saveFileName", { mission, turn });
		link.click();
		// Il browser legge l'indirizzo dopo il clic: si libera più tardi.
		setTimeout(() => URL.revokeObjectURL(link.href), 1000);
	};
	const loading = loadActions({ data, storage, clock }, { parent: screen, useLoaded, showResult, closeDialog });
	/** Le azioni che chiedono conferma (testi `confirm.<azione>`): il giocatore ha detto Sì. */
	const CONFIRMED = {
		...loading.confirmed,
		overwrite: (slot) => saveHere(slot),
		restart: () => restart(),
		menu: () => toMenu()
	};
	const confirm = () => CONFIRMED[pointer.dialog.action](pointer.dialog.slot);

	const context = {
		data, images, getText, send, hover, selectTool, selectBuilding, togglePicker, setLineStart, selectLayer, select, cancel,
		togglePage, selectStudy, toggleStudyCollapse, selectRecipe, focusBuilding, focusTile, openReportSection, seeStage, restart, toMenu,
		toggleSaves, ask, closeDialog, saveHere, confirm, saveToFile, music,
		// La missione dopo nella campagna della Partita in corso, che un caricamento può cambiare.
		nextMission: () => nextMission(game)
	};
	const views = [mapView, colonyBar, toolbar, buildingPicker, buildingPanel, layerBar, objectivesBox, noticesBox, reportPage, studiesPage, productionPage, outcomeWindow, savesWindow]
		.map((view) => view.mount(screen, context));

	/** L'ultima vista della partita: mentre c'è una finestra o un riquadro aperto la tastiera non comanda il gioco. */
	let current = null;

	function refresh()
	{
		current = buildGameView(game, data, pointer);
		views.forEach((each) => each.update(current));
	}

	function onKeyDown(event)
	{
		if(current.dialog || current.saves)
		{
			if(event.key === CANCEL_KEY || (event.key === SAVES_BUTTON.key && !current.dialog))
			{
				event.preventDefault();
				cancel();
			}
			return;
		}
		if(current.window)
		{
			return;
		}
		if(event.key === SAVES_BUTTON.key)
		{
			event.preventDefault();
			toggleSaves();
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
		const layer = layerForKey(event.key, pointer.layer, current.orbit.open);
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
