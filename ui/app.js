/**
 * Ingresso del gioco: carica dati, testi e immagini, poi apre la prima schermata.
 * Per ora si apre subito una Partita della missione di prova; il menù iniziale arriva con il suo ticket.
 */

import { loadData } from "../core/data/load.js";
import { createGame } from "../core/game/game.js";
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
	const game = createGame({ mission, cargo: defaultCargo(data.cargo), data, seed: Math.floor(Math.random() * 2 ** 31) });
	gameScreen.mount(document.getElementById("app"), { game, data, images });
}

start().catch((error) =>
{
	console.error(error);
	const message = document.createElement("pre");
	message.textContent = error.message;
	document.getElementById("app").append(message);
});
