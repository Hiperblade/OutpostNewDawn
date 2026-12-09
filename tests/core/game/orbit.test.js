import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { createGame, loadGameText } from "../../../core/game/game.js";
import { readData } from "../../helpers/files.js";
import { workData, workGame, clearRow, buildingAt } from "../../helpers/game.js";

const data = await loadData(readData);
const trial = await readData("missions/trial");

const factsOf = (report, type) => report.facts.filter((fact) => fact.type === type);
const freeSlot = (orbit, type) => orbit.slots.find((slot) => slot.type === type && slot.object === null);

/** I dati con un Silos di Lancio che lancia senza personale né energia (e senza la parte di sotto), i satelliti e il Modulo d'Atterraggio Automatizzato sbloccati. */
function launchData(lifetime = 80)
{
	const gameData = workData(data, { launchSilo: { staff: 0, consumption: {}, production: { launch: 1 } }, miningSatellite: {} });
	// Il Modulo d'Atterraggio Automatizzato tiene i suoi condotti: è un Headquarter.
	gameData.buildings.autoLandingModule.alwaysAvailable = true;
	gameData.buildings.launchSilo.placement.parts = gameData.buildings.launchSilo.placement.parts.slice(0, 1);
	gameData.buildings.miningSatellite.lifecycle.lifetime = lifetime;
	return gameData;
}

test("la mappa orbitale: i posti sugli anelli fuori dal pianeta, quanti ne dice la missione; i satelliti del carico su un posto, con la vita piena", () =>
{
	const orbit = createGame({ mission: trial, data, seed: 9 }).getOrbit();
	assert.equal(orbit.open, false, "chiusa finché non c'è un Silos di Lancio");
	const center = { x: orbit.size.x / 2, y: orbit.size.y / 2 };
	for(const [type, ring] of Object.entries({ orbitMicrowave: 6, orbitObservation: 9 }))
	{
		const slots = orbit.slots.filter((slot) => slot.type === type);
		assert.equal(slots.length, 3);
		assert.ok(slots.every((slot) => Math.abs(Math.hypot(slot.x - center.x, slot.y - center.y) - ring) < 1), `${type} sul suo anello`);
	}
	assert.ok(!orbit.slots.some((slot) => slot.type === "shipHullSlot"), "lo Scalo orbitale è chiuso");
	const [satellite] = orbit.satellites;
	assert.deepEqual({ building: satellite.building, turnsLeft: satellite.turnsLeft, orbit: satellite.orbit }, { building: "miningSatellite", turnsLeft: 80, orbit: "orbitObservation" });
	assert.equal(orbit.slots.find((slot) => slot.x === satellite.x && slot.y === satellite.y).object, satellite.id);

	const changed = createGame({ mission: { ...trial, orbitSlots: { orbitMicrowave: 5, orbitObservation: 0 } }, data, seed: 9 });
	assert.equal(changed.getOrbit().slots.filter((slot) => slot.type === "orbitMicrowave").length, 5);
	assert.deepEqual(changed.getOrbit().satellites, []);
	assert.equal(changed.getState().cargo.miningSatellite, 1, "senza posto il satellite resta nel carico, e arriva in Rimessa");
	assert.throws(() => createGame({ mission: { ...trial, orbitSlots: { orbitMoon: 2 } }, data, seed: 9 }), /orbitMoon/);
	assert.throws(() => createGame({ mission: { ...trial, orbitSlots: { orbitMicrowave: 13 } }, data, seed: 9 }), /al massimo 12/, "due posti per casella di raggio");
});

test("ogni Silos di Lancio attivo dà un lancio a turno: lanciare consuma il lancio, il satellite dalla Rimessa e il propellente", () =>
{
	const mission = { ...trial, orbitSlots: { orbitObservation: 2 } };
	const { game } = workGame({ mission, data: launchData(8), items: ["launchSilo"], cargo: { miningSatellite: 4, propellant: 20 } });
	assert.equal(game.getState().stock.miningSatellite, 2, "due in orbita, due in Rimessa");
	let orbit = game.getOrbit();
	assert.equal(orbit.open, true, "il primo Silos completato apre la mappa");
	assert.deepEqual(orbit.launches, { available: 1, used: 0 });
	const [first] = orbit.satellites;
	assert.deepEqual(game.canPlace("miningSatellite", first), { reason: "occupied", data: { x: first.x, y: first.y, map: "orbit" } });
	assert.equal(game.canPlace("miningSatellite", { x: 12, y: 12 }).reason, "wrongTile", "sul pianeta non si piazza");
	assert.equal(game.canPlace("miningSatellite", freeSlot(orbit, "orbitMicrowave")).reason, "missingResource");
	assert.ok(game.getDetectedResources().length > 0);

	// La vita: l'avviso cinque turni prima della fine, poi il satellite sparisce e libera il posto.
	const reports = [];
	while(game.getOrbit().satellites.length > 0)
	{
		reports.push(game.advanceTurn());
		assert.ok(reports.length < 10, "i satelliti non scadono");
	}
	assert.deepEqual(reports.flatMap((report) => factsOf(report, "satelliteExpiring")), [
		{ type: "satelliteExpiring", building: "miningSatellite", turns: 5 }, { type: "satelliteExpiring", building: "miningSatellite", turns: 5 }
	]);
	assert.equal(factsOf(reports.at(-1), "satelliteExpired").length, 2);
	assert.deepEqual(game.getDetectedResources(), [], "senza satelliti di osservazione non si rileva niente");

	orbit = game.getOrbit();
	const slot = freeSlot(orbit, "orbitObservation");
	assert.equal(game.place("miningSatellite", slot), "ok");
	assert.equal(game.getState().stock.miningSatellite, 1);
	assert.equal(game.getState().stock.propellant, 15);
	orbit = game.getOrbit();
	assert.deepEqual(orbit.launches, { available: 0, used: 1 });
	assert.deepEqual(orbit.satellites.map(({ x, y, turnsLeft }) => ({ x, y, turnsLeft })), [{ x: slot.x, y: slot.y, turnsLeft: 8 }]);
	assert.equal(game.canPlace("miningSatellite", freeSlot(orbit, "orbitObservation")).reason, "noLaunch");
	assert.ok(game.getDetectedResources().length > 0);
	game.advanceTurn();
	assert.deepEqual(game.getOrbit().launches, { available: 1, used: 0 }, "un lancio nuovo a ogni turno");
});

test("senza Silos la mappa orbitale è chiusa; il Modulo d'Atterraggio Automatizzato vuole un lancio e fonda un avamposto con i suoi robot", () =>
{
	const gameData = launchData();
	const closed = workGame({ mission: trial, data: gameData, items: [], cargo: { miningSatellite: 1, autoLandingModule: 1, propellant: 40 } });
	assert.equal(closed.game.canPlace("miningSatellite", { x: 0, y: 0 }).reason, "orbitClosed");
	const [far] = clearRow(closed.game, closed.game.getState().site.landing, 1, 30);
	assert.equal(closed.game.canPlace("autoLandingModule", far, "surface").reason, "noLaunch");

	const { game } = workGame({ mission: trial, data: gameData, items: ["launchSilo"], cargo: { autoLandingModule: 1, propellant: 40 } });
	const [tile] = clearRow(game, game.getState().site.landing, 1, 30);
	const robots = game.getState().stock.roboWorker;
	assert.equal(game.place("autoLandingModule", tile, "surface"), "ok");
	assert.equal(game.getOrbit().launches.available, 0);
	assert.equal(game.getState().stock.propellant, 20);
	while(buildingAt(game, tile).construction)
	{
		game.advanceTurn();
	}
	assert.equal(game.getState().stock.roboWorker, robots + 4, "consegna i suoi RoboWorker");
	assert.equal(game.getNetwork()[buildingAt(game, tile).id].connected, true, "è un Headquarter: la sua rete è collegata");
});

test("migrazione 2 → 3: i satelliti di un salvataggio vecchio vanno su un posto della loro orbita, con la vita piena", () =>
{
	const game = createGame({ mission: trial, data, seed: 9 });
	const old = JSON.parse(game.saveText());
	old.version = 2;
	old.state.orbit = { satellites: [{ building: "miningSatellite" }] };
	const orbit = loadGameText(JSON.stringify(old), { data }).getOrbit();
	assert.equal(orbit.satellites.length, 1);
	assert.equal(orbit.satellites[0].turnsLeft, 80);
	assert.equal(orbit.slots.find((slot) => slot.object === orbit.satellites[0].id).type, "orbitObservation");
});

test("lo Spazioporto apre lo Scalo orbitale; i componenti si lanciano sui loro posti; la navicella parte a Scalo pieno e fa vincere", () =>
{
	const gameData = launchData();
	gameData.buildings.spacePort = { ...gameData.buildings.spacePort, alwaysAvailable: true };
	gameData.buildings.spacePort.placement = { ...gameData.buildings.spacePort.placement, parts: gameData.buildings.spacePort.placement.parts.slice(0, 1), levelGround: false };
	gameData.buildings.spacePort.construction = { ...gameData.buildings.spacePort.construction, work: 1 };
	delete gameData.buildings.spacePort.network;
	gameData.buildings.spacePort.operation = {};
	for(const item of ["shipHull", "shipEngine", "shipFuel"])
	{
		gameData.buildings[item].alwaysAvailable = true;
	}
	const mission = { ...trial, always: [{ measure: "shipsLaunched", value: 1, outcome: "victory" }] };
	const cargo = { shipHull: 1, shipEngine: 1, shipFuel: 1, propellant: 40 };
	const { game } = workGame({ mission, data: gameData, items: ["launchSilo"], cargo });
	assert.equal(game.getOrbit().dock, null);
	assert.deepEqual(game.canLaunchShip(), { reason: "dockClosed", data: {} });
	assert.equal(game.canPlace("shipHull", { x: 20, y: 3 }).reason, "wrongTile", "lo Scalo è chiuso");

	const [tile] = clearRow(game, game.getState().site.landing, 1, 30);
	assert.equal(game.place("spacePort", tile, "surface"), "ok");
	const report = game.advanceTurn();
	assert.deepEqual(report.facts.filter((fact) => fact.type === "slotsOpened"), [{ type: "slotsOpened", group: "orbitalDock" }]);
	assert.deepEqual(game.getOrbit().dock, { group: "orbitalDock", used: 0, total: 3, slots: [{ type: "shipHullSlot", item: null }, { type: "shipEngineSlot", item: null }, { type: "shipFuelSlot", item: null }] });
	assert.equal(game.canPlace("shipHull", { x: 21, y: 3 }).reason, "missingResource", "ogni componente sul suo posto");

	const placements = [["shipHull", { x: 20, y: 3 }], ["shipEngine", { x: 21, y: 3 }], ["shipFuel", { x: 22, y: 3 }]];
	for(const [item, where] of placements)
	{
		assert.equal(game.place(item, where), "ok");
		if(item !== "shipFuel")
		{
			assert.deepEqual(game.canLaunchShip().reason, "shipIncomplete");
		}
		game.advanceTurn();
	}
	assert.equal(game.getState().stock.propellant, 10);
	assert.deepEqual(game.getOrbit().dock.slots.map((slot) => slot.item), ["shipHull", "shipEngine", "shipFuel"]);
	assert.equal(game.launchShip(), "ok");
	assert.deepEqual(game.getOrbit().dock.slots.map((slot) => slot.item), [null, null, null], "i posti si svuotano");
	assert.equal(game.getState().outcome.shipsLaunched, 1);
	assert.deepEqual(game.canLaunchShip().data, { missing: ["shipHullSlot", "shipEngineSlot", "shipFuelSlot"] });
	const after = game.advanceTurn();
	assert.ok(after.facts.some((fact) => fact.type === "victory"), "l'obiettivo si valuta alla fine del turno");
});
