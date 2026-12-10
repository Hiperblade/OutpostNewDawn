import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { morphology } from "../../../core/map/site-generator.js";
import { readData } from "../../helpers/files.js";
import { landedGame, clearRow, levelTiles, buildingAt, offset, levelingAt, completeAt } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

const play = (game, turns) => Array.from({ length: turns }, () => game.advanceTurn());

test("la Ruspa demolisce un edificio nel passo dei robot: intanto non lavora, poi torna libera; niente materiali", () =>
{
	// Un condotto dispiegato intorno al Modulo d'Atterraggio, completato il turno dopo l'atterraggio.
	const { game } = landedGame({ mission, data });
	play(game, 1);
	const pipe = game.getState().buildings.find((each) => each.building === "pipeSurface" && !each.construction);
	const stock = { ...game.getState().stock };
	assert.equal(game.demolish(pipe, pipe.layer), "ok");
	assert.equal(game.getBuildingStatus(pipe.id), "demolishing");
	assert.equal(game.getAvailableRobots("dozer"), 2);
	assert.equal(game.demolish(pipe, pipe.layer).reason, "alreadyDemolishing");

	const [report] = play(game, 1);
	assert.ok(!game.getState().buildings.some((each) => each.id === pipe.id));
	assert.ok(report.facts.some((fact) => fact.type === "buildingDemolished" && fact.building === pipe.id && fact.item === "pipeSurface"));
	assert.equal(game.getAvailableRobots("dozer"), 3);
	assert.equal(game.getState().stock.metalOre, stock.metalOre, "niente materiali indietro");
});

test("un cantiere si annulla subito, senza Ruspa; gli indistruttibili e il Modulo d'Atterraggio non si demoliscono", () =>
{
	const { game, center } = landedGame({ mission, data, cargo: { roboWorker: 10, dozer: 1 } });
	const [tile] = levelTiles(game, clearRow(game, center, 1));
	assert.equal(game.place("pipeSurface", tile, "surface"), "ok");
	assert.equal(game.getAvailableRobots("dozer"), 1);
	assert.equal(game.demolish(tile, "surface"), "ok");
	assert.equal(buildingAt(game, tile), undefined);
	assert.equal(game.getAvailableRobots("dozer"), 1, "il cantiere non usa la Ruspa");

	// Anche con lo strumento Ruspa, e senza Ruspe libere.
	const [other, busy] = clearRow(game, center, 2, 30);
	levelTiles(game, [other]);
	game.place("pipeSurface", other, "surface");
	game.place("dozer", busy, "surface");
	assert.equal(game.getAvailableRobots("dozer"), 0);
	assert.equal(game.place("dozer", other, "surface"), "ok");
	assert.equal(buildingAt(game, other), undefined);

	assert.equal(game.demolish(center, "surface").reason, "indestructible");
	const cargo = game.getState().buildings.find((each) => each.building === "cargoModule");
	assert.equal(game.demolish(cargo, "surface").reason, "indestructible");
	assert.deepEqual(game.demolish(tile, "surface"), { reason: "noBuilding", data: { x: tile.x, y: tile.y, layer: "surface" } });
});

test("ogni robot al lavoro usa un'unità di controllo: senza unità libere non se ne mandano altri, e senza unità stanno fermi", () =>
{
	// Il Modulo d'Atterraggio produce 4 unità di controllo a turno.
	const { game, center } = landedGame({ mission, data, cargo: { roboWorker: 10, dozer: 5 } });
	const tiles = clearRow(game, center, 5);
	tiles.slice(0, 4).forEach((tile) => assert.equal(game.place("dozer", tile, "surface"), "ok"));
	assert.deepEqual(game.canPlace("dozer", tiles[4], "surface"), { reason: "noControlUnits", data: { item: "dozer" } });
	assert.deepEqual(game.getRobots().controlUnits, { available: 4, used: 4 });

	const landing = game.getState().buildings.find((each) => each.building === "landingModule");
	assert.equal(game.turnOff(landing.id), "ok");
	const robots = game.getRobots();
	assert.deepEqual(robots.controlUnits, { available: 0, used: 0 });
	assert.ok(robots.working.every((robot) => robot.waiting && robot.task === "level"));
	const [report] = play(game, 1);
	assert.ok(report.facts.some((fact) => fact.type === "robotsWaiting" && fact.count === 4));
	assert.equal(levelingAt(game, tiles[0]), 1, "fermi, non spianano");
});

test("il riepilogo dei robot ha la manodopera, le unità di controllo e per ogni tipo i totali, al lavoro e liberi", () =>
{
	const { game, center } = landedGame({ mission, data });
	const [tile] = clearRow(game, center, 1);
	game.place("dozer", tile, "surface");
	const robots = game.getRobots();
	assert.deepEqual(robots.types.find((each) => each.type === "dozer"), { type: "dozer", total: 3, working: 1, free: 2 });
	assert.deepEqual(robots.types.map((each) => each.type), ["dozer", "digger", "miner", "explorer"]);
	assert.deepEqual(robots.working, [{ type: "dozer", x: tile.x, y: tile.y, layer: "surface", at: { x: tile.x, y: tile.y }, task: "level", waiting: false }]);
	assert.equal(robots.labor.available, 40, "10 RoboWorker da 4 punti");
	assert.ok(robots.labor.used > 0 && robots.labor.used <= 40, "i moduli di base sono cantieri");
});

/** Le caselle del sottosuolo intorno a un Condotto verticale completato, rivelate; quella da cui scavare. */
function revealedUnderground(game, center)
{
	const near = [[0, -2], [2, -1], [1, -2], [-2, 0], [-2, 1], [0, 2]].map(([dx, dy]) => offset(center, dx, dy));
	const tile = near.find((candidate) => game.canPlace("dozer", candidate, "surface") === "ok"
		&& game.canPlace("verticalPipeSurface", candidate, "surface").reason !== "resource"
		&& morphology(levelingAt(game, candidate, "underground")) !== "inaccessible");
	levelTiles(game, [tile]);
	assert.equal(game.place("verticalPipeSurface", tile, "surface"), "ok");
	completeAt(game, tile);
	return tile;
}

test("la Scavatrice rivela una vicina nascosta a turno, in ordine; finite le vicine torna libera", () =>
{
	const { game, center } = landedGame({ mission, data, cargo: { roboWorker: 10, dozer: 3, digger: 1 } });
	const pipe = revealedUnderground(game, center);
	assert.equal(game.canPlace("digger", pipe, "surface").reason, "wrongLayer");
	assert.equal(game.canPlace("digger", pipe, "underground").reason, "occupied");
	const ring = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => offset(pipe, dx, dy));
	const tile = ring.find((candidate) => game.canPlace("digger", candidate, "underground") === "ok");
	assert.ok(tile, "nessuna casella per la Scavatrice");
	const revealed = () => game.getState().site.revealed.underground.length;
	const before = revealed();
	assert.equal(game.place("digger", tile, "underground"), "ok");

	// Le vicine nascoste: quelle fuori dal quadrato rivelato dal condotto, 3 su un lato. Si rivela per prima quella che
	// viene prima nell'ordine N, NE, E, SE, S, SO, O, NO, con nord x+1 ed est y+1 (docs/core/map.md).
	const order = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]].map(([dx, dy]) => offset(tile, dx, dy));
	const expected = order.find((each) => !game.isRevealed(each, "underground"));
	const [first] = play(game, 1);
	assert.equal(revealed(), before + 1);
	assert.ok(game.isRevealed(expected, "underground"));
	assert.ok(first.facts.some((fact) => fact.type === "tilesRevealed" && fact.layer === "underground"));
	play(game, 2);
	assert.equal(revealed(), before + 3);
	assert.equal(game.getAvailableRobots("digger"), 1, "non restano vicine nascoste");
	assert.equal(game.canPlace("digger", pipe, "underground").reason, "occupied");
});

test("la Scavatrice si rifiuta dove non c'è niente da rivelare", () =>
{
	const { game, center } = landedGame({ mission, data, cargo: { roboWorker: 10, dozer: 3, digger: 1 } });
	const wide = structuredClone(data);
	wide.buildings.verticalPipeSurface.lifecycle.revealsNearTiles = 3;
	const { game: open, center: openCenter } = landedGame({ mission, data: wide, cargo: { roboWorker: 10, dozer: 3, digger: 1 } });
	const pipe = revealedUnderground(open, openCenter);
	const inner = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => offset(pipe, dx, dy))
		.find((candidate) => open.canPlace("digger", candidate, "underground").reason === "nothingToReveal");
	assert.ok(inner, "dentro il quadrato rivelato non c'è niente da rivelare");
	assert.equal(game.canPlace("digger", center, "underground").reason, "notRevealed");
});

/** Dati con le miniere di metallo sbloccate e i giacimenti di superficie conosciuti fino a 20 caselle. */
function minerData()
{
	const changed = structuredClone(data);
	changed.buildings.mineMetal.alwaysAvailable = true;
	changed.rules.knownDepositDistance = 20;
	return changed;
}

test("i giacimenti di superficie vicini agli edifici diventano conosciuti alla fine del turno, con la loro scoperta", () =>
{
	const { game } = landedGame({ mission, data: minerData() });
	const known = game.getKnownResources().filter((resource) => resource.layer === "surface");
	assert.ok(known.length > 0 && known.every((resource) => resource.type === "metal" || resource.type === "mineral" || resource.type === "radioactive"));
	assert.ok(game.getState().discoveries.includes("resourceMetal"));
	assert.ok(game.getLastReport().facts.some((fact) => fact.type === "discovery" && fact.id === "resourceMetal"));
});

test("il RoboMiner su un giacimento conosciuto apre il cantiere della miniera e si consuma; le miniere solo così", () =>
{
	const gameData = minerData();
	const { game, center } = landedGame({ mission, data: gameData, cargo: { roboWorker: 10, dozer: 3, miner: 1 } });
	assert.ok(!game.getBuildableItems("surface").some((entry) => entry.item === "mineMetal"));
	const metal = game.getKnownResources().find((resource) => resource.type === "metal" && resource.layer === "surface");
	assert.deepEqual(game.canPlace("mineMetal", metal, "surface").reason, "needsRobot");
	assert.equal(game.canPlace("miner", center, "surface").reason, "noDeposit");

	const unlockable = game.canPlace("miner", metal, "surface");
	assert.equal(unlockable, "ok");
	assert.equal(game.place("miner", metal, "surface"), "ok");
	const mine = buildingAt(game, metal);
	assert.equal(mine.building, "mineMetal");
	assert.ok(mine.construction, "un cantiere, che i RoboWorker costruiscono");
	assert.equal(game.getState().stock.miner ?? 0, 0);
	assert.deepEqual(game.getState().robots, []);

	const locked = landedGame({ mission, data: { ...data, rules: gameData.rules }, cargo: { roboWorker: 10, dozer: 3, miner: 1 } }).game;
	const lockedMetal = locked.getKnownResources().find((resource) => resource.type === "metal" && resource.layer === "surface");
	assert.equal(locked.canPlace("miner", lockedMetal, "surface").reason, "notAvailable", "serve lo studio della miniera");
});

/** Il punto di interesse più vicino al Modulo d'Atterraggio. */
const nearestPoint = (game, center) => game.getPointsOfInterest()
	.reduce((best, each) => (Math.hypot(each.x - center.x, each.y - center.y) < Math.hypot(best.x - center.x, best.y - center.y) ? each : best));

test("il Robot Esploratore va al punto di interesse, ci resta 3 turni, torna e porta il contenuto del tipo di pianeta", () =>
{
	// Il viaggio è lungo: senza il limite di turni della missione e senza imprevisti.
	const { game, center } = landedGame({ mission: { ...mission, turnLimit: undefined, events: false }, data, cargo: { roboWorker: 10, dozer: 3, explorer: 1 } });
	assert.equal(game.getPointsOfInterest().length, 4);
	const point = nearestPoint(game, center);
	assert.equal(point.explored, false);
	assert.equal(game.canPlace("explorer", point, "underground").reason, "wrongLayer");
	assert.equal(game.canPlace("explorer", center, "surface").reason, "noPointOfInterest");
	assert.equal(game.place("explorer", point, "surface"), "ok");
	assert.equal(game.getRobots().working[0].task, "explore");

	const reports = [];
	while(game.getAvailableRobots("explorer") === 0)
	{
		reports.push(game.advanceTurn());
		assert.ok(reports.length < 200, "l'Esploratore non torna");
	}
	// Almeno andata e ritorno di 2 caselle a turno, più i 3 turni sul punto.
	const distance = Math.max(Math.abs(point.x - center.x), Math.abs(point.y - center.y));
	assert.ok(reports.length >= 2 * Math.ceil((distance - 1) / 2) + 3);
	const fact = reports.at(-1).facts.find((each) => each.type === "pointExplored");
	assert.deepEqual([fact.x, fact.y], [point.x, point.y]);
	// Arida è un pianeta desertico: il suo punto di interesse dà Barre di Ferro e Beni.
	assert.deepEqual(fact.materials, { ironBar: 20, goods: 20 });
	assert.equal(game.getState().stock.goods, 20);
	assert.equal(game.getPointsOfInterest().find((each) => each.x === point.x && each.y === point.y).explored, true);
	assert.equal(game.canPlace("explorer", point, "surface").reason, "alreadyExplored");
});
