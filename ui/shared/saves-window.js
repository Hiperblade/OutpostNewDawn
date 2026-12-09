/**
 * La finestra dei salvataggi (docs/ui/ui.md, "Salvataggi") e il riquadro delle conferme e degli errori sopra tutto.
 *
 * La finestra mostra `view.saves` { slots, canSave, inGame }: il salvataggio automatico (si può solo caricare) e i
 * cinque slot, ciascuno con pianeta e sito, turno, data e ora, o "Vuoto"; in fondo Carica da file e, in partita, Salva
 * su file, Ricomincia la partita e Torna al menù. Dal menù (`inGame` falso) si carica ed elimina soltanto. Il riquadro mostra `view.dialog`: una conferma prima di sovrascrivere, caricare, eliminare, ricominciare o
 * tornare al menù, oppure il motivo di un caricamento o di un salvataggio fallito.
 */

import { element, group, button as textButton } from "./dom.js";
import { dialogBox, focusFirst, changeTracker } from "./dialog.js";
import { AUTOSAVE } from "../../core/game/game.js";

/** Il nome dello slot e ciò che contiene. */
function slotTexts({ slot, summary }, getText)
{
	const name = slot === AUTOSAVE ? getText("saveAuto") : getText("saveSlot", { slot });
	const content = summary
		? getText("saveSummary", { planet: summary.planet, site: summary.site, turn: summary.turn, date: new Date(summary.savedAt).toLocaleString("it-IT") })
		: getText("saveEmpty");
	return { name, content };
}

/** Un pulsante della finestra. */
const button = (text, action, disabled = false) => textButton("saves-button", text, action, disabled);

/** Le azioni di una riga: Salva qui (solo in partita), Carica, Elimina; il salvataggio automatico si può solo caricare. */
function slotActions({ slot, summary }, { canSave, inGame }, context)
{
	const { getText, ask, saveHere } = context;
	if(slot === AUTOSAVE)
	{
		return [button(getText("saveLoad"), () => ask("load", slot), !summary)];
	}
	return [
		// Uno slot vuoto si scrive subito; uno pieno chiede conferma.
		...(inGame ? [button(getText("saveHere"), () => (summary ? ask("overwrite", slot) : saveHere(slot)), !canSave)] : []),
		button(getText("saveLoad"), () => ask("load", slot), !summary),
		button(getText("saveDelete"), () => ask("delete", slot), !summary)
	];
}

/** Il contenuto del riquadro: la conferma con Sì e No, oppure l'errore con OK. */
function dialogContent(dialog, context)
{
	const { getText, confirm, closeDialog } = context;
	if(dialog.kind === "error")
	{
		return {
			title: getText("saveErrorTitle"),
			text: getText(`saveError.${dialog.reason}`, { ...dialog.data, ids: dialog.data?.ids?.join(", ") }),
			choices: [{ text: getText("dialogOk"), action: closeDialog }]
		};
	}
	return {
		title: getText(`confirm.${dialog.action}`, { slot: dialog.slot }),
		text: getText(`confirm.${dialog.action}.text`, { slot: dialog.slot }),
		choices: [{ text: getText("dialogYes"), action: confirm }, { text: getText("dialogNo"), action: closeDialog }]
	};
}

/**
 * @param {HTMLElement} parent
 * @param {{ getText: Function, toggleSaves: () => void, ask: (action: string, slot?: number | string) => void,
 *   saveHere: (slot: number) => void, confirm: () => void, closeDialog: () => void, saveToFile: () => void }} context
 */
export function mount(parent, context)
{
	const { getText } = context;
	const overlay = element("div", "dialog-overlay saves-overlay");
	const dialogOverlay = element("div", "dialog-overlay dialog-top");
	overlay.hidden = true;
	dialogOverlay.hidden = true;
	parent.append(overlay, dialogOverlay);
	const savesChanged = changeTracker();
	const dialogChanged = changeTracker();
	return {
		update(view)
		{
			overlay.hidden = !view.saves;
			if(view.saves && savesChanged(view.saves))
			{
				const rows = view.saves.slots.map((entry) =>
				{
					const { name, content } = slotTexts(entry, getText);
					return group("saves-row", [
						element("div", "saves-name", name),
						element("div", "saves-content", content),
						group("saves-actions", slotActions(entry, view.saves, context))
					]);
				});
				// Dal menù si carica soltanto: niente da salvare, ricominciare o lasciare.
				const inGame = view.saves.inGame ? [
					button(getText("saveToFile"), context.saveToFile, !view.saves.canSave),
					button(getText("windowRestart"), () => context.ask("restart")),
					button(getText("saveToMenu"), () => context.ask("menu"))
				] : [];
				const footer = group("saves-footer", [
					button(getText("loadFromFile"), () => context.ask("loadFile")),
					...inGame,
					button(getText("saveClose"), context.toggleSaves)
				]);
				overlay.replaceChildren(group("dialog-window saves-window", [element("div", "dialog-title", getText("savesTitle")), ...rows, footer]));
			}
			dialogOverlay.hidden = !view.dialog;
			if(dialogChanged(view.dialog) && view.dialog)
			{
				const box = dialogBox(dialogContent(view.dialog, context), view.dialog.kind);
				dialogOverlay.replaceChildren(box);
				focusFirst(box);
			}
		},
		unmount()
		{
			overlay.remove();
			dialogOverlay.remove();
		}
	};
}
