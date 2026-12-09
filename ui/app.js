/**
 * Ingresso del gioco: carica dati, testi e immagini, poi apre la prima schermata.
 * Per ora si riprende il salvataggio automatico, se c'è, altrimenti si apre una Partita della missione di prova; il
 * menù iniziale arriva con il suo ticket.
 */

import { loadData } from "../core/data/load.js";
import { createGame, loadGame, AUTOSAVE } from "../core/game/game.js";
import { useTexts, getText } from "./shared/texts.js";
import { imageList, loadImages } from "./shared/images.js";
import * as gameScreen from "./game/game-screen.js";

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

/** L'adapter del browser per i salvataggi (ADR 0004): read, write, remove, list per chiave. */
const browserStorage = {
	read: (key) => localStorage.getItem(key),
	write: (key, text) => localStorage.setItem(key, text),
	remove: (key) => localStorage.removeItem(key),
	list: () => Object.keys(localStorage)
};

/** Il carico con le quantità proposte da data/cargo.json: per ora non c'è la schermata per sceglierlo. */
function defaultCargo(cargo)
{
	return Object.fromEntries(Object.values(cargo).flatMap((group) =>
		Object.entries(group.items).map(([item, { amount }]) => [item, amount])));
}

async function start()
{
	const data = await loadData((name) => readJson(`data/${name}.json`));
	const [names, descriptions, messages] = await Promise.all(
		["names", "descriptions", "messages"].map((name) => readJson(`data/texts/it/${name}.json`))
	);
	useTexts({ names, descriptions, messages });
	document.title = getText("title");
	const [mission, images] = await Promise.all([readJson("data/missions/trial.json"), loadImages(imageList(data))]);
	const env = { data, storage: browserStorage, clock: Date.now };
	// Un salvataggio automatico che non si carica non ferma il gioco: si parte da capo e si dice perché.
	const saved = loadGame(AUTOSAVE, env);
	const game = saved.reason
		? createGame({ mission, cargo: defaultCargo(data.cargo), seed: Math.floor(Math.random() * 2 ** 31), ...env })
		: saved;
	const dialog = saved.reason && saved.reason !== "notFound" ? { kind: "error", ...saved } : null;
	gameScreen.mount(document.getElementById("app"), { game, images, dialog, ...env });
}

start().catch((error) =>
{
	console.error(error);
	const message = document.createElement("pre");
	message.textContent = error.message;
	document.getElementById("app").append(message);
});
