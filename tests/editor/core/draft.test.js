import { test } from "node:test";
import assert from "node:assert/strict";
import { createDraft, applyChange, undo, redo, canUndo, canRedo, HISTORY_LIMIT } from "../../../editor/core/draft.js";

test("una modifica cambia il campo al percorso senza toccare la bozza di prima; undefined toglie il campo", () =>
{
	const draft = createDraft({ title: "A", stages: [{ title: "Uno" }] });
	const changed = applyChange(draft, { path: ["stages", 0, "title"], value: "Due" });
	assert.deepEqual(changed.file, { title: "A", stages: [{ title: "Due" }] });
	assert.equal(draft.file.stages[0].title, "Uno");
	assert.deepEqual(applyChange(changed, { path: ["title"], value: undefined }).file, { stages: [{ title: "Due" }] });
	assert.deepEqual(applyChange(draft, { path: ["environment", "temperature"], value: 2 }).file.environment, { temperature: 2 });
});

test("annulla e ripeti: si torna indietro e avanti; una modifica nuova cancella ciò che si poteva ripetere", () =>
{
	let draft = createDraft({ value: 0 });
	assert.ok(!canUndo(draft) && !canRedo(draft));
	draft = applyChange(draft, { path: ["value"], value: 1 });
	draft = applyChange(draft, { path: ["value"], value: 2 });
	draft = undo(draft);
	assert.equal(draft.file.value, 1);
	draft = undo(draft);
	assert.equal(draft.file.value, 0);
	assert.equal(undo(draft), draft, "niente da annullare");
	draft = redo(draft);
	assert.equal(draft.file.value, 1);
	draft = applyChange(draft, { path: ["value"], value: 5 });
	assert.ok(!canRedo(draft));
	assert.equal(redo(draft), draft);
});

test("la storia tiene al massimo HISTORY_LIMIT passi", () =>
{
	let draft = createDraft({ value: 0 });
	for(let i = 1; i <= HISTORY_LIMIT + 10; i += 1)
	{
		draft = applyChange(draft, { path: ["value"], value: i });
	}
	while(canUndo(draft))
	{
		draft = undo(draft);
	}
	assert.equal(draft.file.value, 10);
});
