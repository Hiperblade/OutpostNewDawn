import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { createGame } from "../../../core/game/game.js";
import { buildGameView } from "../../../ui/game/game-view.js";
import { createPointer, withLayer, withPageToggled } from "../../../ui/game/pointer.js";
import { noticeLevel } from "../../../ui/shared/notices.js";
import { readData } from "../../helpers/files.js";
import { workData, workGame } from "../../helpers/game.js";

const data = await loadData(readData);
const trial = await readData("missions/trial");

/** Una colonia con un Silos di Lancio che lancia senza personale né energia, e un Satellite Minerario in Rimessa. */
function launchGame()
{
	const gameData = workData(data, { launchSilo: { staff: 0, consumption: {}, production: { launch: 1 } }, miningSatellite: {} });
	gameData.buildings.launchSilo.placement.parts = gameData.buildings.launchSilo.placement.parts.slice(0, 1);
	const mission = { ...trial, orbitSlots: { orbitObservation: 2 } };
	const { game } = workGame({ mission, data: gameData, items: ["launchSilo"], cargo: { miningSatellite: 3, propellant: 20 } });
	return { game, gameData };
}

const reportOf = (game, gameData) => buildGameView(game, gameData, withPageToggled(createPointer(), "report")).report;

test("prima del Silos l'Orbita è chiusa; la sezione Orbite e lanci c'è già se un satellite è in orbita", () =>
{
	const game = createGame({ mission: trial, data, seed: 9 });
	const view = buildGameView(game, data, createPointer());
	assert.equal(view.orbit.open, false);
	const { orbit } = reportOf(game, data);
	assert.deepEqual(orbit.orbits, [{ orbit: "orbitMicrowave", used: 0, total: 3 }, { orbit: "orbitObservation", used: 1, total: 3 }]);
	assert.deepEqual(orbit.satellites.map(({ item, turnsLeft, expiring }) => ({ item, turnsLeft, expiring })), [{ item: "miningSatellite", turnsLeft: 80, expiring: false }]);
	assert.equal(orbit.launches, 0);

	const empty = createGame({ mission: trial, data, seed: 9, cargo: {} });
	assert.equal(reportOf(empty, data).orbit, null, "mappa chiusa e nessun satellite: la sezione non c'è");
	assert.deepEqual(["satelliteExpiring", "satelliteExpired"].map(noticeLevel), ["danger", "warning"]);
});

test("la mappa orbitale: terreno stellato, il pianeta al centro, i posti liberi, i satelliti; si lancia dal selettore con l'anteprima", () =>
{
	const { game, gameData } = launchGame();
	const pointer = withLayer(createPointer(), "orbit", gameData);
	const view = buildGameView(game, gameData, pointer);
	assert.equal(view.orbit.open, true);
	assert.deepEqual(view.map.terrainImages, ["images/planets/terrains/terrain_orbit.png"]);
	assert.deepEqual(view.map.planet, { x: 12, y: 12, radius: 4, image: "images/planets/planet_desert.png" });
	const orbit = game.getOrbit();
	assert.equal(view.resources.length, orbit.slots.filter((slot) => slot.satellite === null).length);
	assert.deepEqual(view.buildings.map(({ x, y, image }) => ({ x, y, image })),
		orbit.satellites.map(({ x, y }) => ({ x, y, image: "images/buildings/mining_satellite.gif" })));
	assert.deepEqual(view.robots, []);
	assert.ok(view.buildables.some((entry) => entry.item === "miningSatellite"), "il selettore ha i satelliti");
	assert.ok(!buildGameView(game, gameData, createPointer()).buildables.some((entry) => entry.item === "miningSatellite"), "in superficie no");

	const free = orbit.slots.find((slot) => slot.type === "orbitMicrowave");
	const placing = buildGameView(game, gameData, { ...pointer, building: "miningSatellite", hover: { x: free.x, y: free.y } });
	assert.equal(placing.placement.preview.problem.reason, "missingResource");
	assert.deepEqual(placing.placement.preview.sprites, [{ x: free.x, y: free.y, image: "images/buildings/mining_satellite.gif" }]);

	const [satellite] = orbit.satellites;
	const panel = buildGameView(game, gameData, { ...pointer, selected: { x: satellite.x, y: satellite.y } }).panel;
	assert.deepEqual(panel, { kind: "satellite", id: satellite.id, item: "miningSatellite", image: "images/buildings/mining_satellite.gif", turnsLeft: satellite.turnsLeft });
	assert.deepEqual(buildGameView(game, gameData, { ...pointer, selected: free }).panel, { kind: "space", slot: "orbitMicrowave" });

	const report = reportOf(game, gameData).orbit;
	assert.equal(report.launches, 1);
	assert.deepEqual(report.orbits.find((row) => row.orbit === "orbitObservation"), { orbit: "orbitObservation", used: 2, total: 2 });
});
