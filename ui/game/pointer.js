/**
 * Lo stato del puntatore della schermata di gioco (docs/ui/ui.md, "Interfaccia"): ciò che serve alla vista
 * della partita oltre alla Partita. Ogni funzione restituisce un nuovo stato, senza toccare quello che riceve.
 *
 * - `layer`: lo strato che si guarda;
 * - `hover`: la casella sotto il puntatore, o null;
 * - `tool` / `building`: lo strumento della barra o l'edificio scelto nel selettore, mai tutti e due;
 * - `lineStart`: mentre si traccia una linea di condotti, la casella dove è cominciata;
 * - `pickerOpen`: se il selettore degli edifici è aperto;
 * - `selected`: la casella selezionata per il pannello, o null;
 * - `reportOpen`: se la pagina Report è aperta;
 * - `focus`: la casella su cui centrare la mappa, { x, y, serial }, o null; `serial` cresce a ogni richiesta.
 */

import { LAYERS } from "../shared/layers.js";
import { OK } from "../../core/game/game.js";

export function createPointer()
{
	return { layer: LAYERS[0], hover: null, tool: null, building: null, lineStart: null, pickerOpen: false, selected: null, reportOpen: false, focus: null };
}

/** Sceglie uno strumento, o lo annulla con null: l'edificio scelto si annulla. */
export const withTool = (pointer, tool) => ({ ...pointer, tool, building: null, lineStart: null });

/** Sceglie un edificio dal selettore, che si chiude: lo strumento si annulla. */
export const withBuilding = (pointer, building) => ({ ...pointer, building, tool: null, lineStart: null, pickerOpen: false });

export const withPickerToggled = (pointer) => ({ ...pointer, pickerOpen: !pointer.pickerOpen });

export const withReportToggled = (pointer) => ({ ...pointer, reportOpen: !pointer.reportOpen });

/**
 * Un clic su un edificio o un robot del Report: il Report si chiude, la mappa va nel suo strato e si centra sulla sua
 * casella, che resta selezionata per il pannello. Il piazzamento in corso si annulla.
 * @param {{ x: number, y: number, layer: string }} target
 */
export function withFocus(pointer, { x, y, layer })
{
	return {
		...pointer,
		reportOpen: false,
		pickerOpen: false,
		tool: null,
		building: null,
		lineStart: null,
		layer,
		selected: { x, y },
		focus: { x, y, serial: (pointer.focus?.serial ?? 0) + 1 }
	};
}

/**
 * Cambia lo strato che si guarda; la telecamera resta dov'è e lo strumento scelto pure.
 * L'edificio scelto si annulla se non va in quello strato.
 */
export function withLayer(pointer, layer, data)
{
	const building = pointer.building && data.buildings[pointer.building].placement.layer === layer ? pointer.building : null;
	return { ...pointer, layer, building, lineStart: null };
}

/**
 * Esc e il tasto destro: chiudono il Report; se è chiuso annullano il piazzamento; se non c'è, chiudono il selettore;
 * se è chiuso, il pannello.
 */
export function cancelled(pointer)
{
	if(pointer.reportOpen)
	{
		return { ...pointer, reportOpen: false };
	}
	if(pointer.tool || pointer.building || pointer.lineStart)
	{
		return { ...pointer, tool: null, building: null, lineStart: null };
	}
	if(pointer.pickerOpen)
	{
		return { ...pointer, pickerOpen: false };
	}
	return { ...pointer, selected: null };
}

/** Dopo un comando: un edificio esce dalla modalità di piazzamento se il piazzamento è riuscito; condotti e robot no. */
export function afterCommand(pointer, intent, result)
{
	const placed = intent.command === "place" && result === OK && intent.args[0] === pointer.building;
	return placed ? { ...pointer, building: null } : pointer;
}
