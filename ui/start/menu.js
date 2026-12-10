/**
 * Il menù iniziale (docs/ui/ui.md, "Menù iniziale"): Continua (solo se c'è il salvataggio automatico), Partita libera,
 * Missioni, Campagne, Tutorial; Carica; Editor; il pulsante Musica. Carica apre la finestra dei salvataggi, dove dal
 * menù si carica ed elimina soltanto.
 */

import { element, button } from "../shared/dom.js";
import { musicButton } from "../shared/sound.js";
import * as savesWindow from "../shared/saves-window.js";
import { loadActions } from "../shared/saves-actions.js";
import { listSaves, AUTOSAVE, OK } from "../../core/game/game.js";

/**
 * @param {HTMLElement} parent
 * @param {{ data: object, storage: object, clock: () => number, getText: Function, music: object,
 *   open: { freeGame: () => void, missions: () => void, campaigns: () => void, tutorial: () => void, editor: () => void },
 *   useLoaded: (loaded: object) => void, dialog?: object }} context `useLoaded` riceve una Partita caricata
 */
export function mount(parent, context)
{
	const { data, storage, clock, getText, music, open } = context;
	const screen = element("div", "start-screen menu-screen");
	parent.append(screen);

	/** La finestra dei salvataggi e il riquadro: lo stato del menù. */
	let state = { savesOpen: false, dialog: context.dialog ?? null };
	const change = (next) =>
	{
		state = { ...state, ...next };
		refresh();
	};
	const closeDialog = () => change({ dialog: null });
	const showResult = (result) => change({ dialog: result === OK ? null : { kind: "error", ...result } });
	const useLoaded = (loaded) => (loaded.reason ? showResult(loaded) : context.useLoaded(loaded));
	const loading = loadActions({ data, storage, clock }, { parent: screen, useLoaded, showResult, closeDialog });
	const saves = savesWindow.mount(screen, {
		getText,
		toggleSaves: () => change({ savesOpen: !state.savesOpen, dialog: null }),
		ask: (action, slot = null) => change({ dialog: { kind: "confirm", action, slot } }),
		confirm: () => loading.confirmed[state.dialog.action](state.dialog.slot),
		closeDialog
	});

	const entry = (text, action) => button("menu-entry", getText(text), action);
	const entries = element("div", "menu-entries");
	const musicToggle = musicButton(music, getText, "menu-entry menu-music");
	screen.append(element("h1", "menu-title", getText("title")), entries);

	function refresh()
	{
		const slots = listSaves(storage);
		const hasAutosave = slots.some(({ slot, summary }) => slot === AUTOSAVE && summary);
		entries.replaceChildren(
			...(hasAutosave ? [entry("menuContinue", () => loading.confirmed.load(AUTOSAVE))] : []),
			entry("menuFreeGame", open.freeGame),
			entry("menuMissions", open.missions),
			entry("menuCampaigns", open.campaigns),
			entry("menuTutorial", open.tutorial),
			entry("menuLoad", () => change({ savesOpen: true })),
			entry("menuEditor", open.editor),
			musicToggle.element
		);
		saves.update({ saves: state.savesOpen ? { slots, canSave: false, inGame: false } : null, dialog: state.dialog });
	}

	function onKeyDown(event)
	{
		if(event.key === "Escape" && (state.dialog || state.savesOpen))
		{
			change(state.dialog ? { dialog: null } : { savesOpen: false });
		}
	}
	window.addEventListener("keydown", onKeyDown);
	refresh();

	return {
		unmount()
		{
			window.removeEventListener("keydown", onKeyDown);
			musicToggle.remove();
			saves.unmount();
			loading.remove();
			screen.remove();
		}
	};
}
