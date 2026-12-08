import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { buildGameView } from "../../../ui/game/game-view.js";
import { readData } from "../../helpers/files.js";
import { workData, workGame } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

/** Una bobina che dà 20 di energia e una fonderia che ne vuole 40: la fonderia lavora a metà. */
function halfSmelter()
{
	const gameData = workData(data, {
		electrostaticCoil: { priority: 9999, production: { power: 20 } },
		smelter: { consumption: { power: 40, metalOre: 5 }, production: { ironBar: 3 } },
		capacitor: { capacity: { power: 300 } },
		autoLab: {}
	});
	const { game, ids } = workGame({ mission, data: gameData, items: ["electrostaticCoil", "smelter", "capacitor", "autoLab"], cargo: { metalOre: 50 } });
	return { game, gameData, ids };
}

const tileOf = (game, id) => game.getState().buildings.find((building) => building.id === id);

test("il pannello di un edificio mostra rendimento, produzione e consumo del turno sui valori pieni, precedenza e interruttore", () =>
{
	const { game, gameData, ids: [, smelter] } = halfSmelter();
	const { panel } = buildGameView(game, gameData, { selected: tileOf(game, smelter) });
	assert.equal(panel.id, smelter);
	assert.equal(panel.status, "active");
	assert.equal(panel.precedence, "normal");
	assert.equal(panel.on, true);
	assert.deepEqual(panel.work, {
		efficiency: 0.5,
		production: [{ material: "ironBar", amount: 1, full: 3 }],
		consumption: [{ material: "power", amount: 20, full: 40 }, { material: "metalOre", amount: 3, full: 5 }],
		reasons: [{ reason: "missingMaterial", material: "power" }]
	});

	game.turnOff(smelter);
	const off = buildGameView(game, gameData, { selected: tileOf(game, smelter) }).panel;
	assert.deepEqual([off.status, off.on, off.work.efficiency], ["off", false, 0]);
});

test("il pannello di un cantiere ha la precedenza ma non l'interruttore né il rendimento", () =>
{
	const gameData = workData(data, {});
	gameData.buildings.commandCenter.construction.work = 100;
	const { game } = workGame({ mission, data: gameData, items: [] });
	const site = game.getState().buildings.find((building) => building.building === "commandCenter");
	const { panel } = buildGameView(game, gameData, { selected: site });
	assert.deepEqual([panel.precedence, panel.on, panel.work], ["normal", null, null]);
});

test("il Report c'è solo aperto: l'energia ha produzione, fabbisogno, riserve e chi produce e consuma", () =>
{
	const { game, gameData, ids: [coil, smelter] } = halfSmelter();
	assert.equal(buildGameView(game, gameData).report, null);
	const { energy } = buildGameView(game, gameData, { reportOpen: true }).report;
	assert.deepEqual(energy, {
		production: 20,
		demand: 40,
		reserve: 0,
		capacity: 300,
		producers: [{ id: coil, item: "electrostaticCoil", amount: 20 }],
		consumers: [{ id: smelter, item: "smelter", amount: 20 }]
	});
});

test("gli edifici fermi del Report sono raggruppati per motivo, ciascuno con tutti i suoi", () =>
{
	const { game, gameData, ids: [, smelter, , lab] } = halfSmelter();
	const { stopped } = buildGameView(game, gameData, { reportOpen: true }).report;
	assert.equal(stopped.count, 2);
	assert.deepEqual(stopped.reasons, [
		{ reason: "missingMaterial", material: "power", buildings: [{ id: smelter, item: "smelter", efficiency: 0.5 }] },
		{ reason: "idle", buildings: [{ id: lab, item: "autoLab", efficiency: 0 }] }
	]);
});

test("la vista passa alla mappa la casella da centrare", () =>
{
	const { game, gameData } = halfSmelter();
	assert.equal(buildGameView(game, gameData).focus, null);
	assert.deepEqual(buildGameView(game, gameData, { focus: { x: 3, y: 4, serial: 2 } }).focus, { x: 3, y: 4, serial: 2 });
});

test("il Report ha anche i materiali e gli spazi del turno previsto", () =>
{
	const { game, gameData } = halfSmelter();
	const { materials, spaces } = buildGameView(game, gameData, { reportOpen: true }).report;
	const ironBar = materials.find((row) => row.material === "ironBar");
	assert.deepEqual([ironBar.production, ironBar.stock, ironBar.capacity], [1, 1, 10]);
	assert.deepEqual(spaces.spaces.map((space) => space.space), ["storage", "garage", "radioactive"]);
	assert.deepEqual(spaces.waste, { produced: 0, disposed: 0 });
});
