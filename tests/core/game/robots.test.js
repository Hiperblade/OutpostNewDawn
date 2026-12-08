import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../../../core/game/game.js";
import { loadData } from "../../../core/data/load.js";
import { readData } from "../../helpers/files.js";
import { landedGame, clearRow, levelingAt, offset } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

test("la Ruspa toglie un punto di spianatura a turno, poi torna disponibile; il resoconto lo dice", () =>
{
	const { game, center } = landedGame({ mission, data });
	const [tile] = clearRow(game, center, 1);
	assert.equal(game.getAvailableRobots("dozer"), 3);
	assert.equal(game.place("dozer", tile, "surface"), "ok");
	assert.equal(game.getAvailableRobots("dozer"), 2);
	assert.deepEqual(game.getState().robots, [{ type: "dozer", x: tile.x, y: tile.y, layer: "surface" }]);

	const report = game.advanceTurn();
	assert.equal(levelingAt(game, tile), 0);
	assert.deepEqual(game.getState().robots, []);
	assert.equal(game.getAvailableRobots("dozer"), 3);
	assert.ok(report.facts.some((fact) => fact.type === "tileLevelled" && fact.x === tile.x && fact.y === tile.y));
});

test("una casella impervia chiede più turni di Ruspa", () =>
{
	const { game, center } = landedGame({ mission, data });
	const size = game.getState().site.size;
	let tile = null;
	for(let dx = 20; !tile; dx++)
	{
		const candidate = offset(center, dx, 0);
		if(levelingAt(game, candidate) === 4 && game.canPlace("dozer", candidate, "surface") === "ok")
		{
			tile = candidate;
		}
		assert.ok(dx < size.x);
	}
	game.place("dozer", tile, "surface");
	game.advanceTurn();
	assert.equal(levelingAt(game, tile), 3);
	assert.equal(game.getState().robots.length, 1);
});

test("la Ruspa si rifiuta prima dell'atterraggio, su terreno già spianato, su un indistruttibile e quando non ce ne sono libere", () =>
{
	const before = createGame({ mission, cargo: { dozer: 3 }, data, seed: 9 });
	assert.equal(before.canPlace("dozer", { x: 50, y: 50 }, "surface").reason, "notLanded");

	const { game, center } = landedGame({ mission, data, cargo: { roboWorker: 10, dozer: 1 } });
	assert.equal(game.canPlace("dozer", center, "surface").reason, "indestructible", "il Modulo d'Atterraggio non si demolisce");
	const [first, second] = clearRow(game, center, 2);
	game.place("dozer", first, "surface");
	assert.deepEqual(game.canPlace("dozer", second, "surface"), { reason: "noRobots", data: { item: "dozer" } });
	assert.equal(game.canPlace("pipeSurface", first, "surface").reason, "occupied", "la casella della Ruspa è occupata");
	game.advanceTurn();
	assert.deepEqual(game.canPlace("dozer", first, "surface"), { reason: "alreadyLevelled", data: { x: first.x, y: first.y, layer: "surface" } });
});
