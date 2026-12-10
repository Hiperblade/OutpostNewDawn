import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../../../core/game/game.js";
import { loadData } from "../../../core/data/load.js";
import { buildGameView } from "../../../ui/game/game-view.js";
import { KEYS, intentForKey } from "../../../ui/game/keys.js";
import { COMMANDS } from "../../../ui/game/game-screen.js";
import { readData } from "../../helpers/files.js";
import { landedGame, clearRow, offset } from "../../helpers/game.js";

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

test("il turno finisce dal pulsante solo senza finestre aperte: né la tappa, né i salvataggi, né le domande", () =>
{
	const game = newGame();
	assert.equal(buildGameView(game, data).canEndTurn, false, "la finestra della prima tappa");
	const seen = { seenStage: game.getObjectives().stage.index };
	assert.equal(buildGameView(game, data, seen).canEndTurn, true);
	assert.equal(buildGameView(game, data, { ...seen, savesOpen: true }).canEndTurn, false);
	assert.equal(buildGameView(game, data, { ...seen, dialog: { action: "restart" } }).canEndTurn, false);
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
	assert.deepEqual(view.placement, { item: "landingModule", layer: "surface", mode: "single", preview: null });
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
	assert.deepEqual(view.buildings, [{ id: 1, x: center.x, y: center.y, image: "images/buildings/landing_point.gif", site: true, disconnected: false }]);

	game.advanceTurn();
	const built = buildGameView(game, data).buildings;
	assert.deepEqual(built.find((b) => b.id === 1), { id: 1, x: center.x, y: center.y, image: "images/buildings/landing_module.gif", site: false, disconnected: false });
	assert.equal(built.length, 9);
});

/** Una partita atterrata, con il carico che porta le Ruspe. */
function landedView()
{
	const { game, center } = landedGame({ mission, data });
	return { game, center };
}

test("dopo l'atterraggio non c'è piazzamento finché non si sceglie uno strumento; i robot al lavoro si vedono", () =>
{
	const { game, center } = landedView();
	assert.equal(buildGameView(game, data).placement, null);
	const [tile] = clearRow(game, center, 1);
	game.place("dozer", tile, "surface");
	assert.deepEqual(buildGameView(game, data).robots, [{ x: tile.x, y: tile.y, image: "images/interface/RoboDozer.gif" }]);
});

test("con la Ruspa l'anteprima è la casella sotto il puntatore, verde o rossa con il motivo", () =>
{
	const { game, center } = landedView();
	const [tile] = clearRow(game, center, 1);
	const good = buildGameView(game, data, { tool: "dozer", hover: tile }).placement;
	assert.equal(good.item, "dozer");
	assert.equal(good.mode, "single");
	assert.deepEqual(good.preview.tiles, [{ x: tile.x, y: tile.y, ok: true }]);
	assert.deepEqual(good.preview.sprites, [{ x: tile.x, y: tile.y, image: "images/interface/RoboDozer.gif" }]);

	const bad = buildGameView(game, data, { tool: "dozer", hover: center }).placement.preview;
	assert.equal(bad.problem.reason, "indestructible");
});

test("con il Condotto si traccia una linea retta lungo l'asse più lungo del trascinamento", () =>
{
	const { game, center } = landedView();
	const from = offset(center, 20, 0);
	const view = buildGameView(game, data, { tool: "pipe", lineStart: from, hover: offset(from, 3, 1) }).placement;
	assert.equal(view.mode, "line");
	assert.deepEqual(view.preview.tiles.map(({ x, y }) => [x - from.x, y - from.y]), [[0, 0], [1, 0], [2, 0], [3, 0]]);

	const vertical = buildGameView(game, data, { tool: "pipe", lineStart: from, hover: offset(from, -1, -2) }).placement.preview;
	assert.deepEqual(vertical.tiles.map(({ x, y }) => [x - from.x, y - from.y]), [[0, 0], [0, -1], [0, -2]]);
});

test("un condotto completato ha l'immagine dei suoi lati collegati; gli edifici scollegati sono segnati", () =>
{
	const { game, center } = landedView();
	game.advanceTurn(); // i condotti dispiegati si completano
	const view = buildGameView(game, data);
	const pipe = view.buildings.find((b) => b.x === center.x - 1 && b.y === center.y);
	assert.equal(pipe.image, "images/buildings/pipe_nesw_surface.gif");
	assert.ok(view.buildings.every((b) => !b.disconnected));

	const [tile] = clearRow(game, center, 1);
	game.place("dozer", tile, "surface");
	game.advanceTurn();
	game.place("pipeSurface", tile, "surface");
	assert.equal(buildGameView(game, data).buildings.find((b) => b.x === tile.x && b.y === tile.y).disconnected, true);
});
