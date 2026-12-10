import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { createGame, loadGame, loadGameText, listSaves, deleteSave, AUTOSAVE } from "../../../core/game/game.js";
import { readData } from "../../helpers/files.js";
import { memoryStorage } from "../../helpers/storage.js";

const data = await loadData(readData);
const trial = await readData("missions/trial");
const clock = () => 1700000000000;

/** Una partita atterrata con lo storage indicato: il primo turno è giocato. */
function landed({ storage = memoryStorage(), mission = trial } = {})
{
	const game = createGame({ mission, data, seed: 9, storage, clock });
	const { landing } = game.getState().site;
	assert.equal(game.place("landingModule", { x: landing.x + 1, y: landing.y + 1 }, "surface"), "ok");
	game.advanceTurn();
	return { game, storage };
}

/** Il testo di un salvataggio cambiato da `change`. */
function changed(text, change)
{
	const save = JSON.parse(text);
	change(save);
	return JSON.stringify(save);
}

test("il salvataggio automatico si scrive dopo ogni turno; caricato, la partita prosegue come l'originale", () =>
{
	const { game, storage } = landed();
	game.advanceTurn();
	const loaded = loadGame(AUTOSAVE, { data, storage, clock });
	assert.deepEqual(loaded.getState(), game.getState());
	assert.deepEqual(loaded.getLastReport(), game.getLastReport(), "anche il resoconto dell'ultimo turno");
	assert.deepEqual(loaded.getObjectives(), game.getObjectives());
	for(let turn = 0; turn < 3; turn++)
	{
		assert.deepEqual(loaded.advanceTurn(), game.advanceTurn(), "stesso generatore casuale, stessi turni");
	}
	assert.deepEqual(loaded.getState(), game.getState());
});

test("prima del primo turno non c'è salvataggio automatico; senza storage la Partita non salva", () =>
{
	const storage = memoryStorage();
	createGame({ mission: trial, data, seed: 9, storage, clock });
	assert.deepEqual(loadGame(AUTOSAVE, { data, storage }), { reason: "notFound", data: { slot: AUTOSAVE } });
	const unsaved = createGame({ mission: trial, data, seed: 9 });
	unsaved.advanceTurn();
	assert.equal(unsaved.save(1).reason, "noStorage");
});

test("a partita persa il salvataggio automatico si cancella e non si salva più", () =>
{
	const mission = { ...trial, turnLimit: 2 };
	const { game, storage } = landed({ mission });
	assert.ok(storage.read(`save.${AUTOSAVE}`));
	game.advanceTurn();
	assert.equal(game.getObjectives().result.outcome, "defeat");
	assert.equal(loadGame(AUTOSAVE, { data, storage }).reason, "notFound");
	assert.deepEqual(game.save(1), { reason: "gameOver", data: { outcome: "defeat" } });
});

test("cinque slot manuali: salvare, elencare, caricare, cancellare", () =>
{
	const { game, storage } = landed();
	assert.equal(game.save(2), "ok");
	assert.equal(game.save(6).reason, "badSlot");
	assert.equal(game.save(AUTOSAVE).reason, "badSlot", "il salvataggio automatico lo scrive solo la Partita");
	const saves = listSaves(storage);
	assert.deepEqual(saves.map((each) => each.slot), [AUTOSAVE, 1, 2, 3, 4, 5]);
	assert.deepEqual(saves[2].summary, { turn: 1, mission: trial.id, planet: trial.planet, site: trial.site, savedAt: clock() });
	assert.equal(saves[1].summary, null);
	game.advanceTurn();
	assert.equal(loadGame(2, { data, storage }).getState().turn, 1, "lo slot resta al turno in cui si è salvato");
	assert.equal(deleteSave(storage, 2), "ok");
	assert.equal(listSaves(storage)[2].summary, null);
	assert.equal(deleteSave(storage, AUTOSAVE).reason, "badSlot");
});

test("il salvataggio su file è lo stesso testo; una partita caricata ricomincia con la stessa missione e lo stesso storage", () =>
{
	const { game } = landed();
	const storage = memoryStorage();
	const loaded = loadGameText(game.saveText(), { data, storage, clock });
	assert.deepEqual(loaded.getState(), game.getState());
	const restarted = loaded.restart(4);
	assert.equal(restarted.getState().turn, 0);
	restarted.advanceTurn();
	assert.equal(loadGame(AUTOSAVE, { data, storage }).getState().seeds.game, 4);
});

test("un caricamento fallisce con un motivo chiaro: testo rotto, versione troppo nuova, dati mancanti, missione non valida", () =>
{
	const { game } = landed();
	const text = game.saveText();
	assert.equal(loadGameText("non è un salvataggio", { data }).reason, "corrupt");
	assert.equal(loadGameText("{}", { data }).reason, "corrupt");
	assert.equal(loadGameText(JSON.stringify({ version: 1, mission: {}, state: { site: {} } }), { data }).reason, "corrupt", "uno stato senza la forma di uno stato");
	assert.deepEqual(loadGameText(changed(text, (save) => { save.version = 99; }), { data }), { reason: "versionTooNew", data: { version: 99 } });
	const teleporter = changed(text, (save) => { save.state.buildings[0].building = "teleporter"; });
	assert.deepEqual(loadGameText(teleporter, { data }), { reason: "missingData", data: { kind: "buildings", ids: ["teleporter"] } });
	const unobtainium = changed(text, (save) => { save.state.stock.unobtainium = 3; });
	assert.deepEqual(loadGameText(unobtainium, { data }), { reason: "missingData", data: { kind: "materials", ids: ["unobtainium"] } });
	const vanished = changed(text, (save) => { save.state.events.active.push({ id: "comet", from: 1, duration: 2, turnsLeft: 2, intensity: 1 }); });
	assert.deepEqual(loadGameText(vanished, { data }), { reason: "missingData", data: { kind: "events", ids: ["comet"] } }, "un evento in corso che i dati non hanno più");
	const badMission = changed(text, (save) => { save.mission.turnLimit = -1; });
	assert.equal(loadGameText(badMission, { data }).reason, "invalidMission");
});

test("migrazione 0 → 1: un salvataggio senza versione né resoconto dell'ultimo turno si carica, senza resoconto", () =>
{
	const { game } = landed();
	const old = changed(game.saveText(), (save) => { delete save.version; delete save.lastReport; });
	const loaded = loadGameText(old, { data });
	assert.deepEqual(loaded.getState(), game.getState());
	assert.equal(loaded.getLastReport(), null);
});

test("migrazione 5 → 6: le categorie da scegliere della missione diventano regole del Carico", () =>
{
	const { game } = landed();
	const old = changed(game.saveText(), (save) =>
	{
		save.version = 5;
		delete save.mission.cargoRules;
		save.mission.choosableCargo = ["robots", "materials"];
	});
	const loaded = loadGameText(old, { data });
	assert.deepEqual(loaded.getMission().cargoRules, { robots: { choosable: true }, materials: { choosable: true } });
	assert.equal("choosableCargo" in loaded.getMission(), false);
	assert.deepEqual(loaded.getState(), game.getState());
});

test("se lo storage non scrive, il turno è giocato lo stesso e il resoconto lo dice", () =>
{
	const game = createGame({ mission: trial, data, seed: 9, storage: memoryStorage({ failing: true }), clock });
	const report = game.advanceTurn();
	assert.equal(game.getState().turn, 1);
	assert.ok(report.facts.some((fact) => fact.type === "autosaveFailed"));
	assert.equal(game.save(1).reason, "storageFailed");
});
