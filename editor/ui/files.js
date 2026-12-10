import { getText } from "../../ui/shared/texts.js";

/**
 * Gli archivi dei file per l'editor (editor/core/library.js): percorsi relativi a `data/`.
 * - La cartella aperta con "Apri cartella" (File System Access, Chrome ed Edge): legge e scrive.
 * - Il server del gioco: solo lettura; i file si esportano e si importano uno alla volta.
 */

/** Se il browser sa aprire una cartella. */
export const canOpenFolder = () => "showDirectoryPicker" in window;

/** La cartella che l'utente sceglie, se è `data/` (ha `missions/`); null se rinuncia. Lancia se non è quella giusta. */
export async function pickDataFolder()
{
	let folder;
	try
	{
		folder = await window.showDirectoryPicker({ mode: "readwrite" });
	}
	catch(error)
	{
		if(error.name === "AbortError")
		{
			return null;
		}
		throw error;
	}
	await folder.getDirectoryHandle("missions");
	return folder;
}

/** La cartella che contiene il file del percorso, e il nome del file. */
async function locate(root, path, create = false)
{
	const parts = path.split("/");
	const name = parts.pop();
	let folder = root;
	for(const part of parts)
	{
		folder = await folder.getDirectoryHandle(part, { create });
	}
	return { folder, name };
}

/** L'archivio della cartella `data/` aperta. */
export const folderStorage = (root) => ({
	writable: true,
	async read(path)
	{
		const { folder, name } = await locate(root, path);
		return (await (await folder.getFileHandle(name)).getFile()).text();
	},
	async write(path, text)
	{
		const { folder, name } = await locate(root, path, true);
		const writable = await (await folder.getFileHandle(name, { create: true })).createWritable();
		await writable.write(text);
		await writable.close();
	},
	async remove(path)
	{
		const { folder, name } = await locate(root, path);
		await folder.removeEntry(name);
	}
});

/** L'archivio dei file del gioco, in sola lettura. @param {string} base l'indirizzo di `data/` */
export const serverStorage = (base) => ({
	writable: false,
	async read(path)
	{
		const response = await fetch(`${base}${path}`, { cache: "no-cache" });
		if(!response.ok)
		{
			throw new Error(`${path}: ${response.status} ${response.statusText}`);
		}
		return response.text();
	},
	write: async () => { throw new Error(getText("editorReadOnly")); },
	remove: async () => { throw new Error(getText("editorReadOnly")); }
});

/** Scarica un file di testo. */
export function download(name, text)
{
	const link = document.createElement("a");
	link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
	link.download = name;
	link.click();
	URL.revokeObjectURL(link.href);
}

/** Il file JSON che l'utente sceglie dal disco: { name, text }, o null se rinuncia. */
export function chooseFile()
{
	return new Promise((resolve) =>
	{
		const input = document.createElement("input");
		input.type = "file";
		input.accept = ".json,application/json";
		input.addEventListener("change", async () => resolve(input.files[0] ? { name: input.files[0].name, text: await input.files[0].text() } : null));
		input.addEventListener("cancel", () => resolve(null));
		input.click();
	});
}
