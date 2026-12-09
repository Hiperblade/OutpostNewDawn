/**
 * Lo strumento dei siti (docs/editor/editor.md), per chi sviluppa: cambia seme e parametri di un sito,
 * mostra subito la mappa generata con le statistiche e salva i parametri nel file del sito.
 */

import { loadData } from "../core/data/load.js";
import { generateSite } from "../core/map/site-generator.js";
import { useTexts } from "../ui/shared/texts.js";
import { siteStats } from "../core/map/site-stats.js";
import * as siteGrid from "./ui/site-grid.js";
import * as sitePanel from "./ui/site-panel.js";

async function readJson(path)
{
	const response = await fetch(path);
	if(!response.ok)
	{
		throw new Error(`${path}: ${response.status} ${response.statusText}`);
	}
	return response.json();
}

const data = await loadData((name) => readJson(`../data/${name}.json`));
const [names, descriptions, messages] = await Promise.all(
	["names", "descriptions", "messages"].map((name) => readJson(`../data/texts/it/${name}.json`))
);
useTexts({ names, descriptions, messages });

const state = {
	siteId: Object.keys(data.sites)[0],
	file: null,
	layer: "surface",
	folder: null,
	message: ""
};

function selectSite(id)
{
	state.siteId = id;
	state.file = structuredClone(data.sites[id]);
	state.message = "";
}

/**
 * Il file del sito come va salvato. Gli strati con i valori predefiniti non ci sono già
 * (li toglie "usa i valori predefiniti"); se non ne resta nessuno, sparisce anche `terrain`.
 */
function fileToSave()
{
	const file = structuredClone(state.file);
	if(file.terrain && Object.keys(file.terrain).length === 0)
	{
		delete file.terrain;
	}
	return JSON.stringify(file, null, "\t") + "\n";
}

const panel = sitePanel.mount(document.getElementById("panel"), {
	siteIds: Object.keys(data.sites),
	canOpenFolder: "showDirectoryPicker" in window,
	onSelectSite: (id) =>
	{
		selectSite(id);
		render();
	},
	onSelectLayer: (layer) =>
	{
		state.layer = layer;
		render();
	},
	onSeed: (seed) =>
	{
		state.file.seed = seed;
		render();
	},
	onUseDefaults: (useDefaults) =>
	{
		state.file.terrain ??= {};
		if(useDefaults)
		{
			delete state.file.terrain[state.layer];
		}
		else
		{
			state.file.terrain[state.layer] = { ...data.rules.terrainDefaults[state.layer] };
		}
		render();
	},
	onParams: (change) =>
	{
		state.file.terrain ??= {};
		state.file.terrain[state.layer] = { ...currentParams(), ...change };
		render();
	},
	onOpenFolder: async () =>
	{
		try
		{
			const folder = await window.showDirectoryPicker({ mode: "readwrite" });
			await folder.getDirectoryHandle("sites");
			state.folder = folder;
			state.message = "Cartella aperta.";
		}
		catch(error)
		{
			state.message = error.name === "AbortError" ? "" : "Scegli la cartella data/ del progetto, quella che contiene sites/.";
		}
		render();
	},
	onSave: async () =>
	{
		const fileName = `${state.siteId}.json`;
		if(state.folder)
		{
			const sites = await state.folder.getDirectoryHandle("sites");
			const writable = await (await sites.getFileHandle(fileName, { create: true })).createWritable();
			await writable.write(fileToSave());
			await writable.close();
			data.sites[state.siteId] = structuredClone(state.file);
			state.message = `Salvato sites/${fileName}.`;
		}
		else
		{
			const link = document.createElement("a");
			link.href = URL.createObjectURL(new Blob([fileToSave()], { type: "application/json" }));
			link.download = fileName;
			link.click();
			URL.revokeObjectURL(link.href);
			state.message = `Esportato ${fileName}: mettilo in data/sites/.`;
		}
		render();
	}
});
const grid = siteGrid.mount(document.getElementById("map"));

function currentParams()
{
	return state.file.terrain?.[state.layer] ?? data.rules.terrainDefaults[state.layer];
}

function render()
{
	let site = null;
	let error = null;
	try
	{
		site = generateSite(state.file, data);
	}
	catch(problem)
	{
		error = problem.message;
	}
	panel.update({
		siteId: state.siteId,
		file: state.file,
		layer: state.layer,
		params: currentParams(),
		usesDefaults: !state.file.terrain?.[state.layer],
		stats: site && siteStats(site, data.rules.playableSite),
		error,
		message: state.message,
		folderOpen: Boolean(state.folder)
	});
	if(site)
	{
		grid.update({ site, layer: state.layer, resources: data.resources, landingArea: data.rules.playableSite.landingArea });
	}
}

selectSite(state.siteId);
render();
