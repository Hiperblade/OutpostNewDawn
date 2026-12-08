import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { readData } from "../../helpers/files.js";
import { landedGame, clearRow, buildingAt as at, offset, levelingAt } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");
const landed = (gameData = data) => landedGame({ mission, data: gameData });

/** Spiana le caselle con le Ruspe, una per casella (al massimo 3), facendo passare i turni che servono. */
function levelTiles(game, tiles)
{
	tiles.forEach((tile) => assert.equal(game.place("dozer", tile, "surface"), "ok"));
	while(tiles.some((tile) => levelingAt(game, tile) > 0))
	{
		game.advanceTurn();
	}
	return tiles;
}

/** Una casella spianata lontana dalla base: un condotto lì non tocca nessuna rete. */
const farTile = (game, center) => levelTiles(game, clearRow(game, center, 1))[0];
test("dopo l'atterraggio i condotti si piazzano: li sblocca l'Ingegneria civile, completata a inizio partita", () =>
{
	const { game, center } = landed();
	assert.ok(game.getState().studies.completed.includes("civilEngineering"));
	const tile = farTile(game, center);
	assert.equal(game.place("pipeSurface", tile, "surface"), "ok");
	assert.equal(at(game, tile).building, "pipeSurface");
	assert.equal(game.canPlace("tokamak", tile, "surface").reason, "notAvailable");
});

test("il Modulo d'Atterraggio e i moduli dispiegati formano una rete con un Headquarter", () =>
{
	const { game, center } = landed();
	const network = game.getNetwork();
	assert.equal(game.getState().buildings.length, 9);
	assert.ok(game.getState().buildings.every((b) => network[b.id].connected));

	// Porte che si fronteggiano: nord = x+1, est = y+1, sud = x−1, ovest = y−1.
	assert.equal(network[at(game, center).id].sides, "nesw");
	assert.equal(network[at(game, offset(center, 0, 1)).id].sides, "nw"); // Modulo Cargo
	assert.equal(network[at(game, offset(center, 1, 0)).id].sides, "es"); // Modulo di Supporto
	assert.equal(network[at(game, offset(center, -1, 0)).id].sides, "new"); // condotto fra Modulo e Centro di Comando
});

test("un condotto fra due condotti in linea è collegato a nord e a sud", () =>
{
	const { game, center } = landed();
	const line = levelTiles(game, clearRow(game, center, 3));
	line.forEach((tile) => game.place("pipeSurface", tile, "surface"));
	const network = game.getNetwork();
	assert.deepEqual(line.map((tile) => network[at(game, tile).id].sides), ["n", "ns", "s"]);
	assert.ok(line.every((tile) => !network[at(game, tile).id].connected));
});

test("un cantiere scollegato non avanza, si danneggia e alla fine viene distrutto; il resoconto lo dice", () =>
{
	const { game, center } = landed();
	const tile = farTile(game, center);
	game.place("pipeSurface", tile, "surface");
	const { id } = at(game, tile);

	const report = game.advanceTurn();
	assert.deepEqual(at(game, tile).construction, { points: 0 });
	assert.equal(at(game, tile).integrity, 900);
	assert.ok(report.facts.some((fact) => fact.type === "disconnected" && fact.building === id && fact.item === "pipeSurface"));

	let last = null;
	for(let turn = 0; turn < 9; turn++)
	{
		last = game.advanceTurn();
	}
	assert.equal(at(game, tile), undefined);
	assert.ok(last.facts.some((fact) => fact.type === "buildingDestroyed" && fact.building === id));
});

test("un cantiere collegato avanza: il condotto attaccato alla rete si costruisce", () =>
{
	const { game, center } = landed();
	// Una casella accanto a una porta libera dei condotti dispiegati, che la Ruspa può spianare.
	const tile = [offset(center, 0, -2), offset(center, 2, -1), offset(center, 1, -2), offset(center, -2, 0)]
		.find((candidate) => game.canPlace("dozer", candidate, "surface") === "ok");
	levelTiles(game, [tile]);
	assert.equal(game.place("pipeSurface", tile, "surface"), "ok");
	assert.ok(game.getNetwork()[at(game, tile).id].connected);
	game.advanceTurn();
	assert.equal(at(game, tile).integrity, 1000);
});

test("gli edifici indistruttibili non risultano mai scollegati", () =>
{
	const isolated = structuredClone(data);
	isolated.buildings.landingModule.lifecycle.deploys = isolated.buildings.landingModule.lifecycle.deploys
		.filter((entry) => entry.building !== "pipeSurface");
	const { game, center } = landed(isolated);
	const network = game.getNetwork();
	const commandCenter = at(game, offset(center, -1, -1));
	assert.equal(commandCenter.building, "commandCenter");
	assert.ok(network[commandCenter.id].connected);
	game.advanceTurn();
	assert.equal(at(game, offset(center, -1, -1)).integrity, 1000);
});
