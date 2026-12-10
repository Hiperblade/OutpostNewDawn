/**
 * L'editor delle missioni e delle campagne (docs/editor/editor.md): legge i file da `data/` (la cartella aperta, o in
 * sola lettura dal gioco), tiene la bozza con annulla e ripeti, mostra gli errori del controllo del core e prova la
 * missione nel gioco. Questo modulo tiene lo stato della pagina e ridisegna; le viste sono in editor/ui.
 */

import { loadData } from "../core/data/load.js";
import { withCargoRules } from "../core/editor.js";
import { useTexts, getText } from "../ui/shared/texts.js";
import { element, button } from "../ui/shared/dom.js";
import { writeTestMission, TEST_URL } from "../ui/shared/test-mission.js";
import { createDraft, applyChange, undo, redo } from "./core/draft.js";
import { loadLibrary, savedMission, deletedMission, savedCampaigns, commit, toJson, missionPath, CAMPAIGNS_PATH } from "./core/library.js";
import { newMission, duplicateMission, freeId } from "./core/missions.js";
import { missionEditorView, campaignsEditorView } from "./ui/editor-view.js";
import { tabContent } from "./ui/mission-tabs.js";
import { campaignsContent } from "./ui/campaigns-editor.js";
import { canOpenFolder, pickDataFolder, folderStorage, serverStorage, download, chooseFile } from "./ui/files.js";

async function readJson(path)
{
	const response = await fetch(path);
	if(!response.ok)
	{
		throw new Error(`${path}: ${response.status} ${response.statusText}`);
	}
	return response.json();
}

/** La chiave della copia della bozza nell'archivio del browser: { mode, previous, file }. */
const DRAFT_KEY = "editor.draft";

const data = await loadData((name) => readJson(`../data/${name}.json`));
const [names, descriptions, messages, editorTexts] = await Promise.all(
	["names", "descriptions", "messages", "editor"].map((name) => readJson(`../data/texts/it/${name}.json`))
);
useTexts({ names, descriptions, messages: { ...messages, ...editorTexts } });
document.title = getText("editorTitle");

const state = {
	storage: serverStorage("../data/"),
	library: null,
	mode: "missions",
	// La missione in modifica: la sua bozza e l'id del file da cui viene (null per una nuova).
	draft: null,
	previous: null,
	tab: "general",
	// La casella scelta sulla scheda Mappa.
	mapTile: null,
	campaigns: null,
	message: canOpenFolder() ? getText("editorReadOnly") : getText("editorReadOnlyBrowser"),
	// La bozza non salvata trovata all'apertura, da riprendere o scartare.
	resume: JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null")
};
state.library = await loadLibrary(state.storage);
state.campaigns = createDraft(state.library.campaigns);

const writable = () => state.storage.writable;

/** Dopo un cambiamento dei file: le campagne in modifica restano se hanno modifiche, altrimenti si rileggono. */
function refreshCampaigns()
{
	if(state.campaigns.past.length === 0)
	{
		state.campaigns = createDraft(state.library.campaigns);
	}
}

/** L'id del file da cui viene la missione in modifica, se c'è ancora fra i file; altrimenti è una missione nuova. */
const knownId = (id) => (id !== null && id in state.library.missions ? id : null);

/** Se il file importato o ripreso ha la forma giusta: una missione (con un id) o l'elenco delle campagne. */
const fits = (mode, file) => (mode === "missions"
	? typeof file === "object" && file !== null && !Array.isArray(file) && typeof file.id === "string"
	: Array.isArray(file) && file.every((campaign) => Array.isArray(campaign?.missions)));

/** Tiene una copia della bozza, così chiudere la pagina non la perde. */
function keepDraft()
{
	const file = state.mode === "missions" ? state.draft?.file : state.campaigns.file;
	if(file)
	{
		localStorage.setItem(DRAFT_KEY, JSON.stringify({ mode: state.mode, previous: state.previous, file }));
	}
}

if(state.resume && !fits(state.resume.mode, state.resume.file))
{
	state.resume = null;
}

const forgetDraft = () => localStorage.removeItem(DRAFT_KEY);

/** La bozza aperta: quella della missione o quella delle campagne. */
const currentDraft = () => (state.mode === "missions" ? state.draft : state.campaigns);

function setDraft(draft)
{
	if(state.mode === "missions")
	{
		state.draft = draft;
	}
	else
	{
		state.campaigns = draft;
	}
}

function change(edit)
{
	setDraft(applyChange(currentDraft(), edit));
	keepDraft();
	render();
}

function notify(message)
{
	state.message = message;
	render();
}

/** Esegue un'azione sui file e riporta l'errore invece di fermare la pagina. */
async function act(action)
{
	try
	{
		await action();
	}
	catch(error)
	{
		console.error(error);
		state.message = error.message;
	}
	render();
}

function openMission(mission, previous)
{
	state.mode = "missions";
	state.draft = createDraft(mission);
	state.previous = previous;
	state.tab = "general";
	state.mapTile = null;
	render();
}

const actions = {
	openFolder: () => act(async () =>
	{
		const folder = await pickDataFolder().catch(() => { throw new Error(getText("editorWrongFolder")); });
		if(folder)
		{
			state.storage = folderStorage(folder);
			state.library = await loadLibrary(state.storage);
			refreshCampaigns();
			state.previous = knownId(state.previous);
			state.message = getText("editorFolderOpen");
		}
	}),
	newMission: () => openMission(newMission(data, freeId("mission", Object.keys(state.library.missions))), null),
	duplicate: () => openMission(duplicateMission(state.draft.file, freeId(`${state.draft.file.id}-copy`, Object.keys(state.library.missions))), null),
	delete: () => act(async () =>
	{
		const id = state.previous;
		if(window.confirm(getText("editorConfirmDelete", { id })))
		{
			state.library = await commit(state.storage, deletedMission(state.library, id));
			refreshCampaigns();
			state.draft = null;
			state.previous = null;
			forgetDraft();
			state.message = getText("editorDeleted", { id });
		}
	}),
	save: () => act(async () =>
	{
		if(state.mode === "missions")
		{
			const mission = state.draft.file;
			state.library = await commit(state.storage, savedMission(state.library, mission, state.previous));
			state.previous = mission.id;
			refreshCampaigns();
			state.message = getText("editorSaved", { file: missionPath(mission.id) });
		}
		else
		{
			state.library = await commit(state.storage, savedCampaigns(state.library, state.campaigns.file));
			state.message = getText("editorSaved", { file: CAMPAIGNS_PATH });
		}
		forgetDraft();
	}),
	export: () =>
	{
		const missions = state.mode === "missions";
		const file = missions ? `${state.draft.file.id}.json` : CAMPAIGNS_PATH;
		download(file, toJson(currentDraft().file));
		notify(getText("editorExported", { file, folder: missions ? "missions/" : "" }));
	},
	import: () => act(async () =>
	{
		const chosen = await chooseFile();
		if(!chosen)
		{
			return;
		}
		let file;
		try
		{
			file = JSON.parse(chosen.text);
		}
		catch
		{
			throw new Error(getText("editorImportFailed", { file: chosen.name }));
		}
		if(!fits(state.mode, file))
		{
			throw new Error(getText(state.mode === "missions" ? "editorNotMission" : "editorNotCampaigns", { file: chosen.name }));
		}
		if(state.mode === "missions")
		{
			file = withCargoRules(file);
		}
		if(currentDraft())
		{
			setDraft(applyChange(currentDraft(), { path: [], value: file }));
		}
		else
		{
			state.draft = createDraft(file);
			state.previous = knownId(file.id);
		}
		keepDraft();
		state.message = getText("editorImported", { file: chosen.name });
	}),
	test: () =>
	{
		writeTestMission(localStorage, state.draft.file);
		window.open(TEST_URL, "_blank");
	},
	undo: () => { setDraft(undo(currentDraft())); keepDraft(); render(); },
	redo: () => { setDraft(redo(currentDraft())); keepDraft(); render(); }
};

/** La barra in alto: cartella, missioni o campagne, messaggio. */
function header()
{
	const bar = element("header", "editor-header");
	bar.append(
		element("h1", "", getText("editorTitle")),
		button("", getText("editorOpenFolder"), actions.openFolder, !canOpenFolder()),
		button(state.mode === "missions" ? "selected" : "", getText("editorMissions"), () => { state.mode = "missions"; render(); }),
		button(state.mode === "campaigns" ? "selected" : "", getText("editorCampaigns"), () => { state.mode = "campaigns"; render(); }),
		element("span", "message", state.message)
	);
	return bar;
}

/** Le missioni dei file, da aprire, e Nuova. */
function missionList()
{
	const list = element("aside", "mission-list");
	list.append(button("", getText("editorNew"), actions.newMission));
	for(const [id, mission] of Object.entries(state.library.missions))
	{
		const entry = button(id === state.previous ? "selected" : "", mission.title || id, () => openMission(structuredClone(mission), id));
		entry.title = id;
		list.append(entry);
	}
	return list;
}

/** I pulsanti della bozza aperta. */
function toolbar(view, { missions })
{
	const bar = element("div", "toolbar");
	bar.append(
		button("", getText("editorSave"), actions.save, !view.canSave),
		button("", getText("editorExport"), actions.export),
		button("", getText("editorImport"), actions.import),
		...(missions ? [
			button("", getText("editorDuplicate"), actions.duplicate),
			button("", getText("editorDelete"), actions.delete, !writable() || state.previous === null),
			button("", getText("editorTest"), actions.test, !view.canTest)
		] : []),
		button("", getText("editorUndo"), actions.undo, !view.canUndo),
		button("", getText("editorRedo"), actions.redo, !view.canRedo)
	);
	return bar;
}

/** Gli errori del controllo del core; uno con la scheda porta lì. */
function errorList(errors)
{
	const box = element("div", errors.length > 0 ? "errors" : "errors none", errors.length > 0 ? getText("editorErrors", { count: errors.length }) : getText("editorNoErrors"));
	for(const error of errors)
	{
		const row = element("div", "error-row", error.text);
		if(error.tab)
		{
			row.addEventListener("click", () => { state.tab = error.tab; render(); });
		}
		box.append(row);
	}
	return box;
}

function missionEditor()
{
	const main = element("main", "editor-main");
	if(!state.draft)
	{
		main.append(element("div", "muted", getText("editorChoose")));
		return main;
	}
	const taken = Object.keys(state.library.missions).filter((id) => id !== state.previous);
	const view = missionEditorView(state.draft, state.tab, data, { writable: writable(), taken, selected: state.mapTile });
	const tabs = element("nav", "tabs");
	for(const tab of view.tabs)
	{
		const label = getText(`editorTab.${tab.id}`) + (tab.errors > 0 ? ` (${tab.errors})` : "");
		tabs.append(button(`${tab.selected ? "selected" : ""} ${tab.errors > 0 ? "has-errors" : ""}`, label, () => { state.tab = tab.id; render(); }));
	}
	main.append(toolbar(view, { missions: true }), errorList(view.errors), tabs,
		tabContent(view, { mission: state.draft.file, data, getText, change, select: (tile) => { state.mapTile = tile; render(); } }));
	return main;
}

function campaignsEditor()
{
	const main = element("main", "editor-main");
	const view = campaignsEditorView(state.campaigns, state.library, data, { writable: writable() });
	main.append(toolbar(view, { missions: false }), errorList(view.errors),
		...campaignsContent(view, { campaigns: state.campaigns.file, getText, change }));
	return main;
}

/** La bozza non salvata dell'ultima volta: si riprende o si scarta. */
function resumeBar()
{
	const { mode, file } = state.resume;
	const bar = element("div", "resume", getText("editorResume", { name: mode === "missions" ? file.title || file.id : getText("editorCampaigns") }));
	bar.append(
		button("", getText("editorResumeYes"), () =>
		{
			state.mode = mode;
			// Una bozza scritta prima delle regole del Carico si converte.
			setDraft(createDraft(mode === "missions" ? withCargoRules(file) : file));
			if(mode === "missions")
			{
				state.previous = knownId(state.resume.previous);
			}
			state.resume = null;
			render();
		}),
		button("", getText("editorResumeNo"), () => { state.resume = null; forgetDraft(); render(); })
	);
	return bar;
}

const root = document.getElementById("editor");

function render()
{
	root.replaceChildren(
		header(),
		...(state.resume ? [resumeBar()] : []),
		element("div", "editor-body")
	);
	const body = root.lastChild;
	body.append(...(state.mode === "missions" ? [missionList(), missionEditor()] : [campaignsEditor()]));
}

document.addEventListener("keydown", (event) =>
{
	// Nei campi di testo annulla e ripeti sono quelli del campo.
	const typing = event.target.tagName === "TEXTAREA" || (event.target.tagName === "INPUT" && event.target.type !== "checkbox");
	if(!(event.ctrlKey || event.metaKey) || typing || !currentDraft())
	{
		return;
	}
	const key = event.key.toLowerCase();
	if(key === "z" && !event.shiftKey)
	{
		event.preventDefault();
		actions.undo();
	}
	else if(key === "y" || (key === "z" && event.shiftKey))
	{
		event.preventDefault();
		actions.redo();
	}
});

render();
