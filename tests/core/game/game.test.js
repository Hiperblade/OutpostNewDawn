import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../../../core/game/game.js";
import { loadData } from "../../../core/data/load.js";
import { readData } from "../../helpers/files.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");
const newGame = (options = {}) => createGame({ mission, data, seed: 11, ...options });

test("la Partita nasce da una missione, con il seme del sito e quello della partita", () =>
{
	const state = newGame().getState();
	assert.equal(state.mission, "trial");
	assert.equal(state.turn, 0, "prima dell'atterraggio è il turno 0");
	assert.deepEqual(state.seeds, { site: data.sites["arida-canyon"].seed, game: 11 });
	assert.equal(state.site.id, "arida-canyon");
	assert.deepEqual(state.site.size, { x: 150, y: 300 });
	assert.equal(state.site.layers.surface.length, 150 * 300);
});

test("lo stato è un oggetto semplice: si scrive in JSON e si rilegge uguale", () =>
{
	const game = newGame();
	game.advanceTurn();
	const state = game.getState();
	assert.deepEqual(JSON.parse(JSON.stringify(state)), state);
});

test("gli stessi semi danno la stessa partita; un altro seme della partita cambia il generatore", () =>
{
	assert.deepEqual(newGame().getState(), newGame().getState());
	const other = newGame({ seed: 12 }).getState();
	assert.deepEqual(other.site, newGame().getState().site);
	assert.notEqual(other.random, newGame().getState().random);
});

test("advanceTurn restituisce il resoconto del turno e fa avanzare il turno", () =>
{
	const game = newGame();
	const report = game.advanceTurn();
	assert.equal(report.turn, 0);
	assert.deepEqual(report.facts, []);
	assert.equal(game.getState().turn, 1);
	assert.equal(game.getLastReport(), report);
	assert.equal(game.advanceTurn().turn, 1);
	assert.equal(game.getState().turn, 2);
});

test("la previsione è lo stato alla fine del turno, senza toccare la partita", () =>
{
	const game = newGame();
	assert.equal(game.getForecast().turn, 1);
	assert.equal(game.getState().turn, 0);
});

test("lo stato letto dalla Partita è congelato", () =>
{
	const state = newGame().getState();
	assert.throws(() => { state.turn = 5; }, TypeError);
	assert.throws(() => { state.site.layers.surface[0] = 0; }, TypeError);
	assert.throws(() => { state.orbit.satellites.push({}); }, TypeError);
});

test("i satelliti del carico sono in orbita dal turno 0", () =>
{
	assert.deepEqual(newGame().getState().orbit.satellites.map((satellite) => satellite.building), ["miningSatellite"]);
	assert.deepEqual(newGame({ cargo: {} }).getState().orbit.satellites, []);
});

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test("le zone di atterraggio consigliate stanno fra un metallo e il minerale più vicino, senza sovrapporsi", () =>
{
	const game = newGame();
	const zones = game.getLandingZones();
	const resources = game.getState().site.resources;
	const of = (type) => resources.filter((resource) => resource.type === type);
	const radius = 12;

	assert.ok(zones.length > 0 && zones.length <= 4);
	assert.deepEqual(zones.map((zone) => zone.rank), zones.map((_, i) => i + 1));
	for(const zone of zones)
	{
		assert.ok(of("metal").some((r) => r.x === zone.metal.x && r.y === zone.metal.y));
		const nearest = Math.min(...of("mineral").map((r) => distance(r, zone.metal)));
		assert.equal(distance(zone.metal, zone.mineral), nearest);
		assert.equal(zone.x, Math.round((zone.metal.x + zone.mineral.x) / 2));
		assert.equal(zone.y, Math.round((zone.metal.y + zone.mineral.y) / 2));
		// il Satellite Minerario non rileva radioattivi né fumarole: non contano
		assert.equal(zone.radioactive, null);
		assert.equal(zone.fumarole, null);
	}
	zones.forEach((a, i) => zones.slice(i + 1).forEach((b) => assert.ok(distance(a, b) > 2 * radius)));
});

test("senza satelliti che li rilevano non ci sono giacimenti visibili, quindi nessuna zona consigliata", () =>
{
	assert.deepEqual(newGame({ cargo: {} }).getLandingZones(), []);
});
