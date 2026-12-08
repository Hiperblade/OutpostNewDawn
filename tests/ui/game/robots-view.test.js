import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { buildGameView } from "../../../ui/game/game-view.js";
import { COMMANDS } from "../../../ui/game/game-screen.js";
import { TOOLS } from "../../../ui/shared/tools.js";
import { readData } from "../../helpers/files.js";
import { landedGame, clearRow } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

const robotsGame = () => landedGame({ mission, data, cargo: { roboWorker: 10, dozer: 3, digger: 1, explorer: 1 } });

test("la barra ha Ruspa, Scavatrice, RoboMiner ed Esploratore, ciascuno negli strati dove lavora e con i robot liberi", () =>
{
	assert.deepEqual(Object.keys(TOOLS).filter((tool) => ["dozer", "digger", "miner", "explorer"].includes(tool)), ["dozer", "digger", "miner", "explorer"]);
	assert.deepEqual([TOOLS.digger.key, TOOLS.miner.key, TOOLS.explorer.key], ["s", "m", "x"]);
	const { game } = robotsGame();
	const surface = buildGameView(game, data);
	assert.ok(["dozer", "miner", "explorer"].every((tool) => surface.enabledTools.includes(tool)));
	assert.ok(!surface.enabledTools.includes("digger"));
	const underground = buildGameView(game, data, { layer: "underground" });
	assert.ok(underground.enabledTools.includes("digger") && !underground.enabledTools.includes("explorer"));
	assert.deepEqual(surface.freeRobots, { dozer: 3, digger: 1, miner: 0, explorer: 1 });
});

test("sulla mappa si vedono i punti di interesse con l'aspetto del pianeta e l'Esploratore dov'è", () =>
{
	const { game, center } = robotsGame();
	const view = buildGameView(game, data);
	const points = game.getPointsOfInterest();
	// Arida è desertica: i suoi punti di interesse sono sonde precipitate.
	for(const point of points)
	{
		assert.ok(view.resources.some((each) => each.x === point.x && each.y === point.y && each.image === "images/resources/crashed_probe.gif"));
	}
	const [point] = points;
	assert.equal(game.place("explorer", point, "surface"), "ok");
	game.advanceTurn();
	const [robot] = buildGameView(game, data).robots;
	const [working] = game.getRobots().working;
	assert.deepEqual([robot.x, robot.y], [working.at.x, working.at.y]);
	assert.notDeepEqual([robot.x, robot.y], [center.x, center.y]);
	assert.equal(robot.image, "images/interface/RoboExplorer.gif");

	const panel = buildGameView(game, data, { selected: point }).panel;
	assert.deepEqual([panel.resource, panel.explored], ["pointOfInterest", false]);
});

test("il pannello di un edificio ha la demolizione, con il suo problema; non per gli indistruttibili", () =>
{
	assert.ok(COMMANDS.includes("demolish"));
	const { game, center } = robotsGame();
	game.advanceTurn();
	const pipe = game.getState().buildings.find((each) => each.building === "pipeSurface");
	const panel = buildGameView(game, data, { selected: pipe }).panel;
	assert.deepEqual(panel.demolish, { x: pipe.x, y: pipe.y, layer: "surface", problem: null });
	assert.equal(buildGameView(game, data, { selected: center }).panel.demolish, null);

	game.demolish(pipe, "surface");
	const demolishing = buildGameView(game, data, { selected: pipe }).panel;
	assert.equal(demolishing.status, "demolishing");
	assert.equal(demolishing.demolish.problem.reason, "alreadyDemolishing");
});

test("il Report ha manodopera e robot: manodopera, unità di controllo, robot per tipo e quelli al lavoro", () =>
{
	const { game, center } = robotsGame();
	const [tile] = clearRow(game, center, 1);
	game.place("dozer", tile, "surface");
	const { workforce } = buildGameView(game, data, { reportOpen: true }).report;
	assert.deepEqual(workforce.controlUnits, { available: 4, used: 1 });
	assert.equal(workforce.labor.available, 40);
	assert.deepEqual(workforce.types.find((each) => each.type === "dozer"), { type: "dozer", total: 3, working: 1, free: 2 });
	assert.deepEqual(workforce.working.map((robot) => [robot.type, robot.task, robot.waiting]), [["dozer", "level", false]]);
});
