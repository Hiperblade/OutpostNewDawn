import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../../../core/game/game.js";
import { loadData } from "../../../core/data/load.js";
import { buildGameView } from "../../../ui/game/game-view.js";
import { KEYS, intentForKey } from "../../../ui/game/keys.js";
import { COMMANDS } from "../../../ui/game/game-screen.js";
import { readData } from "../../helpers/files.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");
const newGame = () => createGame({ mission, data, seed: 3 });

test("la vista della partita ha il turno e la superficie del sito pronta da disegnare", () =>
{
	const game = newGame();
	const view = buildGameView(game, data);
	assert.equal(view.turn, 0);
	assert.equal(view.map.terrain, "desert");
	assert.equal(view.map.layer, "surface");
	assert.deepEqual(view.map.size, { x: 150, y: 300 });
	assert.equal(view.map.cells, game.getState().site.layers.surface);

	game.advanceTurn();
	assert.equal(buildGameView(game, data).turn, 1);
});

test("prima dell'atterraggio la vista mostra le zone di atterraggio consigliate, ciascuna con il suo raggio", () =>
{
	const game = newGame();
	const zones = buildGameView(game, data).landingZones;
	assert.deepEqual(zones.map(({ radius, ...zone }) => zone), game.getLandingZones());
	assert.ok(zones.every((zone) => zone.radius === 12));
});

test("Invio manda l'intenzione di far avanzare il turno; un tasto senza comando non manda niente", () =>
{
	assert.deepEqual(intentForKey("Enter"), { command: "advanceTurn", args: [] });
	assert.equal(intentForKey("q"), null);
});

test("ogni comando che l'interfaccia può mandare, tasti compresi, è un comando della Partita", () =>
{
	const game = newGame();
	for(const command of COMMANDS)
	{
		assert.equal(typeof game[command], "function", command);
	}
	assert.ok(Object.keys(KEYS).every((command) => COMMANDS.includes(command)));
	assert.ok(!COMMANDS.includes("getState"), "le letture non sono comandi");
});
