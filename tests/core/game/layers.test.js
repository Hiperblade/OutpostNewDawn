import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { morphology } from "../../../core/map/site-generator.js";
import { readData } from "../../helpers/files.js";
import { landedGame, buildingAt as at, offset, levelTiles, levelingAt, completeAt } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

/** Le caselle accanto a una porta libera dei condotti dispiegati intorno al Modulo d'Atterraggio. */
const NEAR_NETWORK = [[0, -2], [2, -1], [1, -2], [-2, 0], [-2, 1], [0, 2]];

const resourceAt = (game, tile, layer) => game.getState().site.resources
	.find((r) => r.layer === layer && r.x === tile.x && r.y === tile.y);

/**
 * Una casella collegata alla rete, spianata, sotto cui il sottosuolo non ha risorse e non è inaccessibile:
 * lì il Condotto verticale si piazza.
 */
function verticalPipeTile(game, center)
{
	const tile = NEAR_NETWORK.map(([dx, dy]) => offset(center, dx, dy)).find((candidate) =>
		game.canPlace("dozer", candidate, "surface") === "ok"
		&& !resourceAt(game, candidate, "underground")
		&& morphology(levelingAt(game, candidate, "underground")) !== "inaccessible");
	assert.ok(tile, "nessuna casella per il condotto verticale");
	return levelTiles(game, [tile])[0];
}

const index = (game, tile) => tile.x + tile.y * game.getState().site.size.x;

test("il Condotto verticale si piazza con la parte di sotto su una casella nascosta", () =>
{
	const { game, center } = landedGame({ mission, data });
	const tile = verticalPipeTile(game, center);
	assert.ok(!game.getState().site.revealed.underground.includes(index(game, tile)));
	assert.equal(game.place("verticalPipeSurface", tile, "surface"), "ok");
	assert.equal(at(game, tile).building, "verticalPipeSurface");
	assert.equal(game.canPlace("pipeUnderground", offset(tile, 1, 0), "underground").reason, "notRevealed",
		"gli altri edifici non vanno su una casella nascosta");
});

test("completato, il Condotto verticale rivela le caselle intorno alla parte di sotto; il resoconto lo dice", () =>
{
	const { game, center } = landedGame({ mission, data });
	const tile = verticalPipeTile(game, center);
	game.place("verticalPipeSurface", tile, "surface");
	const reports = completeAt(game, tile);

	const around = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => offset(tile, dx, dy)));
	assert.deepEqual([...game.getState().site.revealed.underground].sort((a, b) => a - b),
		around.map((each) => index(game, each)).sort((a, b) => a - b));
	assert.deepEqual(game.getState().site.revealed.deep, []);
	const fact = reports.at(-1).facts.find((each) => each.type === "tilesRevealed");
	assert.equal(fact.layer, "underground");
	assert.equal(fact.tiles.length, 9);
});

test("le risorse di un tipo mai visto, rivelate, diventano scoperte una volta sola", () =>
{
	const wide = structuredClone(data);
	wide.buildings.verticalPipeSurface.lifecycle.revealsNearTiles = 20;
	const { game, center } = landedGame({ mission, data: wide });
	assert.deepEqual(game.getState().discoveries, []);
	const tile = verticalPipeTile(game, center);
	game.place("verticalPipeSurface", tile, "surface");
	const facts = completeAt(game, tile).flatMap((report) => report.facts);

	// Nel sito di prova, a 20 caselle dal Modulo, il sottosuolo ha diversi giacimenti di minerali: una sola scoperta.
	const minerals = game.getState().site.resources.filter((r) => r.layer === "underground" && r.type === "mineral"
		&& Math.abs(r.x - tile.x) <= 20 && Math.abs(r.y - tile.y) <= 20);
	assert.ok(minerals.length > 1);
	assert.deepEqual(game.getState().discoveries, ["resourceMineral"]);
	assert.deepEqual(facts.filter((each) => each.type === "discovery"), [{ type: "discovery", id: "resourceMineral" }]);
});

test("un condotto del sottosuolo accanto alla parte di sotto è collegato alla rete attraverso il Condotto verticale", () =>
{
	const { game, center } = landedGame({ mission, data });
	const tile = verticalPipeTile(game, center);
	game.place("verticalPipeSurface", tile, "surface");
	completeAt(game, tile);

	// La Ruspa lavora anche nel sottosuolo, sulle caselle rivelate.
	const below = [offset(tile, 1, 0), offset(tile, 0, 1), offset(tile, -1, 0), offset(tile, 0, -1)]
		.find((candidate) => game.canPlace("dozer", candidate, "underground") === "ok");
	assert.ok(below, "nessuna casella del sottosuolo da spianare");
	levelTiles(game, [below], "underground");
	assert.equal(game.place("pipeUnderground", below, "underground"), "ok");
	assert.ok(game.getNetwork()[at(game, below, "underground").id].connected);
});
