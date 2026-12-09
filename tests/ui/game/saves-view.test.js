import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { createGame, AUTOSAVE } from "../../../core/game/game.js";
import { buildGameView } from "../../../ui/game/game-view.js";
import { createPointer, withSavesToggled, withDialog, cancelled, afterCommand } from "../../../ui/game/pointer.js";
import { readData } from "../../helpers/files.js";
import { memoryStorage } from "../../helpers/storage.js";

const data = await loadData(readData);
const trial = await readData("missions/trial");

test("la finestra dei salvataggi: il salvataggio automatico e i cinque slot, e se si può salvare", () =>
{
	const game = createGame({ mission: trial, data, seed: 9, storage: memoryStorage(), clock: () => 5 });
	game.advanceTurn();
	assert.equal(game.save(3), "ok");
	assert.equal(buildGameView(game, data, createPointer()).saves, null, "chiusa finché non si apre");
	const { saves } = buildGameView(game, data, withSavesToggled(createPointer()));
	assert.deepEqual(saves.slots.map(({ slot }) => slot), [AUTOSAVE, 1, 2, 3, 4, 5]);
	assert.deepEqual(saves.slots.filter(({ summary }) => summary).map(({ slot }) => slot), [AUTOSAVE, 3]);
	assert.equal(saves.canSave, true);
});

test("il riquadro in sovrimpressione: Esc chiude prima il riquadro, poi la finestra dei salvataggi", () =>
{
	const game = createGame({ mission: trial, data, seed: 9 });
	const asking = withDialog(withSavesToggled(createPointer()), { kind: "confirm", action: "delete", slot: 2 });
	assert.deepEqual(buildGameView(game, data, asking).dialog, { kind: "confirm", action: "delete", slot: 2 });
	const once = cancelled(asking);
	assert.deepEqual([once.dialog, once.savesOpen], [null, true]);
	assert.equal(cancelled(once).savesOpen, false);
	assert.equal(buildGameView(game, data, withSavesToggled(createPointer())).saves.canSave, false, "senza storage non si salva");
});

test("un turno il cui salvataggio automatico non è riuscito lo dice nel riquadro", () =>
{
	const game = createGame({ mission: trial, data, seed: 9, storage: memoryStorage({ failing: true }) });
	const intent = { command: "advanceTurn", args: [] };
	const pointer = afterCommand(createPointer(), intent, game.advanceTurn());
	assert.deepEqual(buildGameView(game, data, pointer).dialog, { kind: "error", reason: "autosaveFailed", data: {} });
	const saved = createGame({ mission: trial, data, seed: 9, storage: memoryStorage() });
	assert.equal(afterCommand(createPointer(), intent, saved.advanceTurn()).dialog, null);
});
