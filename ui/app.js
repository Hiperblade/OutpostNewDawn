/**
 * Ingresso del gioco: carica dati e testi, poi passa alla prima schermata.
 * Per ora la pagina resta vuota: le schermate arrivano con i ticket successivi.
 */

import { loadData } from "../core/data/load.js";
import { useTexts, getText } from "./shared/texts.js";

/** L'adapter del browser per i file JSON (ADR 0004). */
async function readJson(path)
{
	const response = await fetch(path);
	if(!response.ok)
	{
		throw new Error(`${path}: ${response.status} ${response.statusText}`);
	}
	return response.json();
}

async function start()
{
	const data = await loadData((name) => readJson(`data/${name}.json`));
	const [names, descriptions, messages] = await Promise.all(
		["names", "descriptions", "messages"].map((name) => readJson(`data/texts/it/${name}.json`))
	);
	useTexts({ names, descriptions, messages });
	document.title = getText("title");
	return data;
}

start().catch((error) =>
{
	console.error(error);
	const message = document.createElement("pre");
	message.textContent = error.message;
	document.getElementById("app").append(message);
});
