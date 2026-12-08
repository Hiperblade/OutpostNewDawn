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

/** Il centro dell'area d'atterraggio del sito: lì il Modulo ci sta. */
const landingCenter = (game) => ({ x: game.getState().site.landing.x + 1, y: game.getState().site.landing.y + 1 });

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

test("prima dell'atterraggio la mappa è in modalità di piazzamento del Modulo d'Atterraggio, senza anteprima finché il puntatore non è sul sito", () =>
{
	const view = buildGameView(newGame(), data);
	assert.deepEqual(view.placement, { item: "landingModule", layer: "surface", preview: null });
	assert.deepEqual(view.buildings, []);
});

test("sotto il puntatore l'anteprima mostra il Modulo e le parti che dispiega, ogni casella verde o rossa, e il motivo", () =>
{
	const game = newGame();
	const center = landingCenter(game);
	const good = buildGameView(game, data, { hover: center }).placement.preview;
	assert.equal(good.tiles.length, 9);
	assert.ok(good.tiles.every((tile) => tile.ok));
	assert.equal(good.problem, null);
	assert.deepEqual(good.sprites[0], { x: center.x, y: center.y, image: "images/buildings/landing_module.gif" });
	assert.equal(good.sprites.length, 9);

	const edge = buildGameView(game, data, { hover: { x: 0, y: center.y } }).placement.preview;
	assert.equal(edge.tiles.filter((tile) => !tile.ok).length, 3);
	assert.equal(edge.problem.reason, "outsideSite");
});

test("il clic sulla casella buona piazza il Modulo: la vista mostra il cantiere e niente più piazzamento né zone", () =>
{
	const game = createGame({ mission, cargo: { roboWorker: 10 }, data, seed: 3 });
	const center = landingCenter(game);
	assert.ok(COMMANDS.includes("place"));
	game.place("landingModule", center, "surface");
	const view = buildGameView(game, data, { hover: center });
	assert.equal(view.placement, null);
	assert.deepEqual(view.landingZones, []);
	assert.deepEqual(view.buildings, [{ id: 1, x: center.x, y: center.y, image: "images/buildings/landing_point.gif", site: true }]);

	game.advanceTurn();
	const built = buildGameView(game, data).buildings;
	assert.deepEqual(built.find((b) => b.id === 1), { id: 1, x: center.x, y: center.y, image: "images/buildings/landing_module.gif", site: false });
	assert.equal(built.length, 9);
});
