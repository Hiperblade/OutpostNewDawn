/**
 * Ingresso del gioco (docs/ui/ui.md, "Cartelle"): carica dati, testi, immagini, missioni e campagne, poi passa da una
 * schermata all'altra: menù iniziale, partita libera, missioni e campagne, Carico, partita. Con `?test` fa partire la
 * missione in prova dall'editor (ui/shared/test-mission.js), senza salvataggi.
 */

import { loadData } from "../core/data/load.js";
import { createGame, choosesCargo, defaultCargo, nextMission, campaignMission, readCampaignProgress } from "../core/game/game.js";
import { useTexts, getText } from "./shared/texts.js";
import { imageList, loadImages } from "./shared/images.js";
import { createMusic } from "./shared/sound.js";
import { randomSeed } from "./shared/seed.js";
import { readTestMission } from "./shared/test-mission.js";
import * as menu from "./start/menu.js";
import * as freeGame from "./start/free-game.js";
import * as missionsScreen from "./start/missions.js";
import * as cargoScreen from "./cargo/cargo-screen.js";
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

async function start()
{
	const data = await loadData((name) => readJson(`data/${name}.json`));
	const [names, descriptions, messages] = await Promise.all(
		["names", "descriptions", "messages"].map((name) => readJson(`data/texts/it/${name}.json`))
	);
	useTexts({ names, descriptions, messages });
	document.title = getText("title");
	const [missionIds, campaigns, tracks, images] = await Promise.all([
		readJson("data/missions/index.json"), readJson("data/campaigns.json"), readJson("data/music.json"), loadImages(imageList(data))
	]);
	// Anche le missioni delle campagne che l'elenco non offre da sole.
	const allMissions = [...new Set([...missionIds, ...campaigns.flatMap((campaign) => campaign.missions)])];
	const missions = Object.fromEntries(await Promise.all(allMissions.map(async (id) => [id, await readJson(`data/missions/${id}.json`)])));
	const music = createMusic(tracks);
	const env = { data, storage: browserStorage, clock: Date.now };
	/** La missione in prova dall'editor, o null. */
	const testing = readTestMission(window.location.search, localStorage);
	const root = document.getElementById("app");

	/** La schermata aperta: se ne vede una alla volta. */
	let current = null;
	const show = (screen, context) =>
	{
		current?.unmount();
		current = screen.mount(root, context);
	};

	const showMenu = (dialog = null) => show(menu, {
		...env, getText, music, dialog, useLoaded: showGame,
		open: {
			freeGame: () => showFreeGame(),
			missions: () => showMissions("missions"),
			campaigns: () => showMissions("campaigns"),
			tutorial: () => startMission(missions.tutorial, () => showMenu()),
			editor: () => window.location.assign("editor/editor.html")
		}
	});
	const showFreeGame = (choices = null) => show(freeGame, {
		data, getText, choices, onBack: () => showMenu(), onCargo: (mission, chosen) => showCargo(mission, () => showFreeGame(chosen))
	});
	const showMissions = (mode) => show(missionsScreen, {
		data, getText, mode, missions, missionIds, campaigns, progress: readCampaignProgress(browserStorage),
		onBack: () => showMenu(), onStart: (mission) => startMission(mission, () => showMissions(mode))
	});
	const showCargo = (mission, back) => show(cargoScreen, { data, getText, mission, onBack: back, onStart: (cargo) => launch(mission, cargo) });
	/** Una missione con un carico da scegliere passa dal Carico; le altre partono subito. */
	const startMission = (mission, back) => (choosesCargo(mission)
		? showCargo(mission, back)
		: launch(mission, defaultCargo(data, mission)));
	const launch = (mission, cargo) => showGame(createGame({ mission, cargo, seed: randomSeed(), ...env, storage: testing ? null : env.storage }));
	/** La missione dopo nella campagna della Partita, o null. */
	const nextOf = (game) =>
	{
		const mission = game.getMission();
		const next = nextMission(campaigns, mission);
		return next ? () => startMission(campaignMission(missions[next], mission.campaign), () => showMenu()) : null;
	};
	const showGame = (game) => show(gameScreen, { game, images, music, toMenu, nextMission: nextOf, ...env, storage: testing ? null : env.storage });
	// La prova di una missione: il menù è quello normale, senza `?test`.
	const toMenu = () => (testing ? window.location.assign("index.html") : showMenu());

	if(testing)
	{
		startMission(testing, toMenu);
	}
	else
	{
		showMenu();
	}
}

start().catch((error) =>
{
	console.error(error);
	const message = document.createElement("pre");
	message.textContent = error.message;
	document.getElementById("app").append(message);
});
