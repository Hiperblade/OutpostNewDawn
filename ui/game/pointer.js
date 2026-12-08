/**
 * Lo stato del puntatore della schermata di gioco (docs/ui/ui.md, "Interfaccia"): ciò che serve alla vista
 * della partita oltre alla Partita. Ogni funzione restituisce un nuovo stato, senza toccare quello che riceve.
 *
 * - `layer`: lo strato che si guarda;
 * - `hover`: la casella sotto il puntatore, o null;
 * - `tool` / `building`: lo strumento della barra o l'edificio scelto nel selettore, mai tutti e due;
 * - `lineStart`: mentre si traccia una linea di condotti, la casella dove è cominciata;
 * - `pickerOpen`: se il selettore degli edifici è aperto;
 * - `selected`: la casella selezionata per il pannello, o null.
 */

import { LAYERS } from "../shared/layers.js";
import { OK } from "../../core/game/game.js";

export function createPointer()
{
	return { layer: LAYERS[0], hover: null, tool: null, building: null, lineStart: null, pickerOpen: false, selected: null };
}

/** Sceglie uno strumento, o lo annulla con null: l'edificio scelto si annulla. */
export const withTool = (pointer, tool) => ({ ...pointer, tool, building: null, lineStart: null });

/** Sceglie un edificio dal selettore, che si chiude: lo strumento si annulla. */
export const withBuilding = (pointer, building) => ({ ...pointer, building, tool: null, lineStart: null, pickerOpen: false });

export const withPickerToggled = (pointer) => ({ ...pointer, pickerOpen: !pointer.pickerOpen });

/**
 * Cambia lo strato che si guarda; la telecamera resta dov'è e lo strumento scelto pure.
 * L'edificio scelto si annulla se non va in quello strato.
 */
export function withLayer(pointer, layer, data)
{
	const building = pointer.building && data.buildings[pointer.building].placement.layer === layer ? pointer.building : null;
	return { ...pointer, layer, building, lineStart: null };
}

/** Esc e il tasto destro: annullano il piazzamento; se non c'è, chiudono il selettore; se è chiuso, il pannello. */
export function cancelled(pointer)
{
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
