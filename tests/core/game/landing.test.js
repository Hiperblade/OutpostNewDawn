import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../../../core/game/game.js";
import { LEVELING } from "../../../core/map/site-generator.js";
import { loadData } from "../../../core/data/load.js";
import { readData } from "../../helpers/files.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");
const newGame = (options = {}) => createGame({ mission, data, seed: 5, ...options });

/** Il centro della zona d'atterraggio del sito: un 3×3 senza risorse e senza caselle inaccessibili. */
const landing = (game) => ({ x: game.getState().site.landing.x + 1, y: game.getState().site.landing.y + 1 });

/** Una casella con quella caratteristica, lontana dalla zona d'atterraggio. */
function findTile(game, test)
{
	const { size, layers } = game.getState().site;
	for(let x = 2; x < size.x - 2; x++)
	{
		for(let y = 2; y < size.y - 2; y++)
		{
			if(test(x, y, layers.surface[x + y * size.x]))
			{
				return { x, y };
			}
		}
	}
	throw new Error("nessuna casella adatta");
}

test("il Modulo d'Atterraggio si piazza dove c'è spazio per lui e per i moduli che dispiega", () =>
{
	const game = newGame();
	assert.equal(game.canPlace("landingModule", landing(game), "surface"), "ok");
	assert.equal(game.place("landingModule", landing(game), "surface"), "ok");
	const placed = game.getState().buildings;
	assert.equal(placed.length, 1);
	assert.deepEqual({ ...placed[0], id: undefined }, { id: undefined, building: "landingModule", ...landing(game), layer: "surface", construction: { points: 0 }, integrity: 1000, precedence: "normal", on: true });
});

test("vicino al bordo, su una risorsa o accanto a una risorsa il Modulo non si piazza, con il motivo", () =>
{
	const game = newGame();
	assert.deepEqual(game.canPlace("landingModule", { x: 0, y: 10 }, "surface"), { reason: "outsideSite", data: { x: -1, y: 9, layer: "surface" } });

	const resource = game.getState().site.resources.find((r) => r.layer === "surface");
	const onResource = game.canPlace("landingModule", resource, "surface");
	assert.equal(onResource.reason, "resource");
	assert.deepEqual(onResource.data, { x: resource.x, y: resource.y, layer: "surface", resource: resource.type });

	// Una risorsa sotto una casella dispiegata blocca anche lei: il Centro di Comando sta in (−1, −1).
	const beside = game.previewPlacement("landingModule", { x: resource.x + 1, y: resource.y + 1 }, "surface");
	const commandCenter = beside.find((part) => part.x === resource.x && part.y === resource.y);
	assert.equal(commandCenter.problem.reason, "resource");
	assert.notEqual(game.canPlace("landingModule", { x: resource.x + 1, y: resource.y + 1 }, "surface"), "ok");
});

test("il Modulo e le parti dispiegate non chiedono terreno spianato, ma non vanno su caselle inaccessibili", () =>
{
	const game = newGame();
	const { size, layers, resources } = game.getState().site;
	const level = (x, y) => layers.surface[x + y * size.x];
	const free = (x, y) => !resources.some((r) => Math.abs(r.x - x) <= 1 && Math.abs(r.y - y) <= 1);
	const rough = findTile(game, (x, y) =>
	{
		const area = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => level(x + dx, y + dy)));
		return free(x, y) && area.every((l) => l !== LEVELING.inaccessible) && area.some((l) => l === LEVELING.impervious);
	});
	assert.equal(game.canPlace("landingModule", rough, "surface"), "ok");

	// Solo la casella del Modulo di lancio, in (+1, +1), è inaccessibile.
	const cliff = findTile(game, (x, y) => free(x, y) && [-1, 0, 1].every((dx) => [-1, 0, 1].every((dy) =>
		(level(x + dx, y + dy) === LEVELING.inaccessible) === (dx === 1 && dy === 1))));
	assert.deepEqual(game.canPlace("landingModule", cliff, "surface"), { reason: "inaccessible", data: { x: cliff.x + 1, y: cliff.y + 1, layer: "surface" } });
});

test("prima dell'atterraggio si piazza solo il Modulo d'Atterraggio, e uno solo", () =>
{
	const game = newGame();
	assert.deepEqual(game.canPlace("pipeSurface", landing(game), "surface"), { reason: "notLanded", data: { item: "pipeSurface" } });
	assert.deepEqual(game.canPlace("commandCenter", landing(game), "surface"), { reason: "notAvailable", data: { item: "commandCenter" } });
	assert.equal(game.canPlace("landingModule", landing(game), "underground").reason, "wrongLayer");

	game.place("landingModule", landing(game), "surface");
	const elsewhere = findTile(game, (x, y) => Math.abs(x - landing(game).x) > 20);
	assert.deepEqual(game.canPlace("landingModule", elsewhere, "surface"), { reason: "limit", data: { item: "landingModule", limit: 1 } });
});

test("un comando rifiutato non cambia lo stato", () =>
{
	const game = newGame();
	const before = game.getState();
	assert.equal(game.place("landingModule", { x: 0, y: 0 }, "surface").reason, "outsideSite");
	assert.equal(game.getState(), before);
});

test("l'anteprima dà ogni casella del Modulo e dei moduli dispiegati, ciascuna con il suo motivo", () =>
{
	const game = newGame();
	const good = game.previewPlacement("landingModule", landing(game), "surface");
	assert.equal(good.length, 9);
	assert.ok(good.every((part) => part.problem === null));
	assert.deepEqual(new Set(good.map((p) => `${p.x - landing(game).x},${p.y - landing(game).y}`)).size, 9);

	const edge = game.previewPlacement("landingModule", { x: 0, y: 10 }, "surface");
	const outside = edge.filter((part) => part.problem?.reason === "outsideSite");
	assert.equal(outside.length, 3);
	assert.ok(edge.some((part) => part.problem === null));
});
