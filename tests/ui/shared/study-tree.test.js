import { test } from "node:test";
import assert from "node:assert/strict";
import { studyTree, collapseStudies } from "../../../ui/shared/study-tree.js";

const study = (...studies) => ({ requires: { studies, discoveries: [] } });

test("la colonna è la profondità dei requisiti; ogni padre sta a metà altezza dei suoi figli", () =>
{
	// a ha due figli, c ed e: sta fra le loro righe. d sta sotto c, il suo primo requisito.
	const studies = { a: study(), b: study(), c: study("a"), d: study("c", "b"), e: study("a") };
	assert.deepEqual(studyTree(studies, Object.keys(studies)), {
		nodes: [
			{ id: "a", column: 0, row: 0.5 },
			{ id: "b", column: 0, row: 2 },
			{ id: "c", column: 1, row: 0 },
			{ id: "e", column: 1, row: 1 },
			{ id: "d", column: 2, row: 0 }
		],
		links: [{ from: "c", to: "a" }, { from: "d", to: "c" }, { from: "d", to: "b" }, { from: "e", to: "a" }],
		columns: 3,
		rows: 3
	});
});

test("si dispongono solo gli studi visibili, compattando le colonne; i collegamenti solo fra visibili", () =>
{
	const studies = { a: study(), b: study(), c: study("a"), d: study("c") };
	assert.deepEqual(studyTree(studies, ["b", "d"]), {
		nodes: [{ id: "b", column: 0, row: 0 }, { id: "d", column: 1, row: 1 }],
		links: [],
		columns: 2,
		rows: 2
	});
});

test("i figli stanno vicini al loro padre, anche se nei dati vengono prima di quelli di un altro", () =>
{
	// x viene prima di w nei dati, ma il suo requisito b sta sotto a.
	const studies = { a: study(), b: study(), x: study("b"), w: study("a"), y: study("a") };
	assert.deepEqual(studyTree(studies, Object.keys(studies)).nodes, [
		{ id: "a", column: 0, row: 0.5 },
		{ id: "b", column: 0, row: 2 },
		{ id: "w", column: 1, row: 0 },
		{ id: "y", column: 1, row: 1 },
		{ id: "x", column: 1, row: 2 }
	]);
});

test("comprimere uno studio nasconde quelli che dipendono solo da studi compressi o nascosti", () =>
{
	// d richiede c e b: resta finché b è visibile. e dipende da d.
	const studies = { a: study(), b: study(), c: study("a"), d: study("c", "b"), e: study("d") };
	const visible = Object.keys(studies);
	assert.deepEqual(collapseStudies(studies, visible, ["a"]), { shown: ["a", "b", "d", "e"], collapsible: ["a", "b", "c", "d"], hiddenUnder: { a: ["c"] } });
	assert.deepEqual(collapseStudies(studies, visible, ["a", "b"]), { shown: ["a", "b"], collapsible: ["a", "b", "c", "d"], hiddenUnder: { a: ["c", "d", "e"], b: ["d", "e"] } });
	assert.deepEqual(collapseStudies(studies, visible, []), { shown: visible, collapsible: ["a", "b", "c", "d"], hiddenUnder: {} });
});

test("uno studio compresso nascosto sotto un altro non ha nascosti suoi da segnare", () =>
{
	const studies = { a: study(), c: study("a"), d: study("c") };
	assert.deepEqual(collapseStudies(studies, ["a", "c", "d"], ["a", "c"]), { shown: ["a"], collapsible: ["a", "c"], hiddenUnder: { a: ["c", "d"] } });
});
