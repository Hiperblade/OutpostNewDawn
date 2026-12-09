/**
 * La schermata di gioco (docs/ui/ui.md, "Viste"): tiene la Partita e collega le viste.
 *
 * Il flusso è unico: una vista manda un'intenzione, la schermata chiama il comando della Partita,
 * ricalcola la vista della partita e la passa a `update` di tutte le viste.
 */

import { buildGameView } from "./game-view.js";
import { intentForKey, toolForKey, layerForKey, isPickerKey, pageForKey, CANCEL_KEY } from "./keys.js";
import { createPointer, withSavesToggled, withDialog, withTool, withBuilding, withPickerToggled, withLayer, cancelled, afterCommand, withPageToggled, withReportSection, withStageSeen, withStudySelected, withRecipeSelected, withFocus } from "./pointer.js";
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
import * as savesWindow from "./saves-window.js";
import { getText } from "../shared/texts.js";
import { loadGame, loadGameText, deleteSave, OK } from "../../core/game/game.js";
import { SAVES_BUTTON } from "../shared/tools.js";

/** I comandi della Partita che le viste possono chiedere; le letture non ci sono. */
export const COMMANDS = ["advanceTurn", "place", "setPrecedence", "turnOn", "turnOff", "demolish", "enqueue", "dequeue", "reorder", "setQuantity", "continueAfterVictory"];

/**
 * @param {HTMLElement} element
 * @param {{ game: object, data: object, images: Map<string, HTMLImageElement>, storage: object, clock: () => number,
 *   dialog?: object }} options `storage` e `clock` sono gli adapter dei salvataggi; `dialog` un riquadro da mostrare
 *   subito (un salvataggio automatico che non si è caricato)
 */
export function mount(element, { game: startingGame, data, images, storage, clock, dialog = null })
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
	/** Il selettore dei file per "Carica da file": il testo scelto diventa la Partita. */
	const filePicker = document.createElement("input");
	filePicker.type = "file";
	filePicker.accept = ".json,application/json";
	filePicker.hidden = true;
	filePicker.addEventListener("change", async () =>
	{
		const [chosen] = filePicker.files;
		filePicker.value = "";
		if(chosen)
		{
			useLoaded(loadGameText(await chosen.text(), { data, storage, clock }));
		}
	});
	screen.append(filePicker);
	/**
	 * Le azioni che chiedono conferma (testi `confirm.<azione>`): il giocatore ha detto Sì. Il selettore dei file si
	 * apre dentro il clic su Sì, perché il browser lo apre solo da un gesto del giocatore.
	 */
	const CONFIRMED = {
		loadFile: () => { closeDialog(); filePicker.click(); },
		overwrite: (slot) => saveHere(slot),
		load: (slot) => useLoaded(loadGame(slot, { data, storage, clock })),
		delete: (slot) => showResult(deleteSave(storage, slot)),
		restart: () => restart(),
		menu: () => toMenu()
	};
	const confirm = () => CONFIRMED[pointer.dialog.action](pointer.dialog.slot);

	const context = {
		data, images, getText, send, hover, selectTool, selectBuilding, togglePicker, setLineStart, selectLayer, select, cancel,
		togglePage, selectStudy, selectRecipe, focusBuilding, focusTile, openReportSection, seeStage, restart, toMenu,
		toggleSaves, ask, closeDialog, saveHere, confirm, saveToFile
	};
	const views = [mapView, colonyBar, toolbar, buildingPicker, buildingPanel, layerBar, objectivesBox, reportPage, studiesPage, productionPage, outcomeWindow, savesWindow]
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
