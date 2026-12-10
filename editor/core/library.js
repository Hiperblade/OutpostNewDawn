/**
 * I file dell'editor (docs/editor/editor.md, "File"): le missioni, il loro elenco `missions/index.json` e le campagne
 * `campaigns.json`, dentro la cartella `data/`. Le funzioni pure dicono come cambiano i file (`{ library, writes,
 * removes }`); `commit` li scrive con l'archivio, un adapter `{ read(path), write(path, text), remove(path) }` che
 * lavora con percorsi relativi a `data/`. Gli indici li aggiorna l'editor: chi crea contenuti non li tocca.
 */

import { withCargoRules } from "../../core/editor.js";

export const INDEX_PATH = "missions/index.json";
export const CAMPAIGNS_PATH = "campaigns.json";
export const missionPath = (id) => `missions/${id}.json`;

/** Il testo di un file JSON come lo scrive l'editor: tabulazioni e a capo finale. */
export const toJson = (value) => JSON.stringify(value, null, "\t") + "\n";

/**
 * I file letti con l'archivio: { index, campaigns, missions: { <id>: missione } }. Le missioni sono quelle dell'elenco
 * e delle campagne.
 */
export async function loadLibrary(storage)
{
	const index = JSON.parse(await storage.read(INDEX_PATH));
	const campaigns = JSON.parse(await storage.read(CAMPAIGNS_PATH));
	const ids = [...new Set([...index, ...campaigns.flatMap((campaign) => campaign.missions)])];
	// Le missioni scritte prima delle regole del Carico si convertono; il file cambia al prossimo salvataggio.
	const missions = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, withCargoRules(JSON.parse(await storage.read(missionPath(id))))])));
	return { index, campaigns, missions };
}

/** Le campagne con `id` al posto di `previous` (o senza, se `id` è null). */
const renamedIn = (campaigns, previous, id) => campaigns.map((campaign) => ({
	...campaign,
	missions: campaign.missions.flatMap((mission) => (mission !== previous ? [mission] : id === null ? [] : [id]))
}));

/**
 * Salvare una missione: il suo file, l'elenco (una missione nuova va in fondo). Se l'id è cambiato rispetto a
 * `previous`, il file vecchio sparisce e l'elenco e le campagne prendono l'id nuovo.
 */
export function savedMission(library, mission, previous = mission.id)
{
	const renamed = previous !== null && previous !== mission.id && previous in library.missions;
	const index = renamed
		? library.index.map((id) => (id === previous ? mission.id : id))
		: library.index.includes(mission.id) ? library.index : [...library.index, mission.id];
	const campaigns = renamed ? renamedIn(library.campaigns, previous, mission.id) : library.campaigns;
	const missions = { ...library.missions, [mission.id]: mission };
	if(renamed)
	{
		delete missions[previous];
	}
	return {
		library: { index, campaigns, missions },
		writes: [
			{ path: missionPath(mission.id), text: toJson(mission) },
			...(index !== library.index ? [{ path: INDEX_PATH, text: toJson(index) }] : []),
			...(campaigns !== library.campaigns ? [{ path: CAMPAIGNS_PATH, text: toJson(campaigns) }] : [])
		],
		removes: renamed ? [missionPath(previous)] : []
	};
}

/** Eliminare una missione: il suo file, il suo posto nell'elenco e nelle campagne; una campagna rimasta vuota sparisce. */
export function deletedMission(library, id)
{
	const missions = { ...library.missions };
	delete missions[id];
	const index = library.index.filter((each) => each !== id);
	const campaigns = renamedIn(library.campaigns, id, null).filter((campaign) => campaign.missions.length > 0);
	return {
		library: { index, campaigns, missions },
		writes: [{ path: INDEX_PATH, text: toJson(index) }, { path: CAMPAIGNS_PATH, text: toJson(campaigns) }],
		removes: [missionPath(id)]
	};
}

/** Salvare le campagne. */
export const savedCampaigns = (library, campaigns) => ({
	library: { ...library, campaigns },
	writes: [{ path: CAMPAIGNS_PATH, text: toJson(campaigns) }],
	removes: []
});

/** Scrive e cancella i file di un cambiamento con l'archivio; restituisce i file nuovi. */
export async function commit(storage, { library, writes, removes })
{
	for(const { path, text } of writes)
	{
		await storage.write(path, text);
	}
	for(const path of removes)
	{
		await storage.remove(path);
	}
	return library;
}
