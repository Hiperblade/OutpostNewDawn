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
 * - `page`: la pagina aperta sopra la mappa (una chiave di PAGES in ui/shared/tools.js), o null; `reportSection`: la
 *   sezione del Report da espandere quando si apre, o null;
 * - `seenStage`: l'indice dell'ultima tappa di cui il giocatore ha chiuso la finestra, -1 all'inizio;
 * - `study` / `recipe`: lo studio scelto nel pannello degli studi e la ricetta scelta in quello della produzione, o null;
 * - `collapsedStudies`: gli studi compressi nell'albero (solo nell'interfaccia, non nel salvataggio);
 * - `focus`: la casella su cui centrare la mappa, { x, y, serial }, o null; `serial` cresce a ogni richiesta;
 * - `savesOpen`: se la finestra dei salvataggi è aperta;
 * - `dialog`: il riquadro in sovrimpressione sopra tutto, o null: una conferma { kind: "confirm", action, slot } o
 *   un errore { kind: "error", reason, data } (ui/shared/saves-window.js).
 */

import { LAYERS, ORBIT } from "../shared/layers.js";
import { placementLayer } from "../../core/game/game.js";
import { OK } from "../../core/game/game.js";

export function createPointer()
{
	return { layer: LAYERS[0], hover: null, tool: null, building: null, lineStart: null, pickerOpen: false, selected: null, page: null, reportSection: null, study: null, recipe: null, collapsedStudies: [], seenStage: -1, focus: null, savesOpen: false, dialog: null };
}

/** Apre o chiude la finestra dei salvataggi. */
export const withSavesToggled = (pointer) => ({ ...pointer, savesOpen: !pointer.savesOpen, dialog: null });

/** Mostra un riquadro in sovrimpressione, o lo chiude con null. */
export const withDialog = (pointer, dialog) => ({ ...pointer, dialog });

/** Sceglie uno strumento, o lo annulla con null: l'edificio scelto si annulla. */
export const withTool = (pointer, tool) => ({ ...pointer, tool, building: null, lineStart: null });

/** Sceglie un edificio dal selettore, che si chiude: lo strumento si annulla. */
export const withBuilding = (pointer, building) => ({ ...pointer, building, tool: null, lineStart: null, pickerOpen: false });

export const withPickerToggled = (pointer) => ({ ...pointer, pickerOpen: !pointer.pickerOpen });

/** Apre o chiude una pagina; aprendone una si chiude quella che era aperta. */
export const withPageToggled = (pointer, page) => ({ ...pointer, page: pointer.page === page ? null : page, reportSection: null });

/** Apre il Report con una sezione espansa (il riquadro degli obiettivi apre la sezione Obiettivi). */
export const withReportSection = (pointer, section) => ({ ...pointer, page: "report", reportSection: section });

/** Il giocatore ha chiuso la finestra della tappa `index`. */
export const withStageSeen = (pointer, index) => ({ ...pointer, seenStage: Math.max(pointer.seenStage, index) });

/** Sceglie lo studio di cui il pannello degli studi mostra le informazioni. */
export const withStudySelected = (pointer, study) => ({ ...pointer, study });

/** Comprime uno studio dell'albero, o lo riapre se è compresso. */
export function withStudyCollapsed(pointer, study)
{
	const collapsed = pointer.collapsedStudies ?? [];
	return { ...pointer, collapsedStudies: collapsed.includes(study) ? collapsed.filter((each) => each !== study) : [...collapsed, study] };
}

/** Sceglie la ricetta di cui il pannello della produzione mostra le informazioni. */
export const withRecipeSelected = (pointer, recipe) => ({ ...pointer, recipe });

/**
 * Un clic su un edificio o un robot del Report: la pagina si chiude, la mappa va nel suo strato e si centra sulla sua
 * casella, che resta selezionata per il pannello. Il piazzamento in corso si annulla.
 * @param {{ x: number, y: number, layer: string }} target
 */
export function withFocus(pointer, { x, y, layer })
{
	return {
		...pointer,
		page: null,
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
	const building = pointer.building && placementLayer(data, pointer.building) === layer ? pointer.building : null;
	// La casella scelta resta fra gli strati del sito, non passa fra il sito e la mappa orbitale.
	const selected = (layer === ORBIT) === (pointer.layer === ORBIT) ? pointer.selected : null;
	return { ...pointer, layer, building, lineStart: null, selected };
}

/**
 * Esc e il tasto destro: chiudono il riquadro in sovrimpressione, poi la finestra dei salvataggi, poi la pagina aperta; se non c'è annullano il piazzamento; se non c'è, chiudono il
 * selettore; se è chiuso, il pannello.
 */
export function cancelled(pointer)
{
	if(pointer.dialog)
	{
		return { ...pointer, dialog: null };
	}
	if(pointer.savesOpen)
	{
		return { ...pointer, savesOpen: false };
	}
	if(pointer.page)
	{
		return { ...pointer, page: null };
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

/** I fatti di un salvataggio non riuscito durante il turno: quello automatico e l'avanzamento della campagna. */
const SAVE_FAILURES = ["autosaveFailed", "campaignSaveFailed"];

/**
 * Dopo un comando: un edificio esce dalla modalità di piazzamento se il piazzamento è riuscito; condotti e robot no.
 * Un turno il cui salvataggio non è riuscito lo dice nel riquadro.
 */
export function afterCommand(pointer, intent, result)
{
	const placed = intent.command === "place" && result === OK && intent.args[0] === pointer.building;
	const next = placed ? { ...pointer, building: null } : pointer;
	const unsaved = result?.facts?.find((fact) => SAVE_FAILURES.includes(fact.type));
	return unsaved ? withDialog(next, { kind: "error", reason: unsaved.type, data: {} }) : next;
}
