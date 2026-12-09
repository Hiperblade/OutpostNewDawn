import { test } from "node:test";
import assert from "node:assert/strict";
import { studyTree } from "../../../ui/shared/study-tree.js";

const study = (...studies) => ({ requires: { studies, discoveries: [] } });

test("la colonna è la profondità dei requisiti; con lo stesso requisito, l'ordine dei dati", () =>
{
	const studies = { a: study(), b: study(), c: study("a"), d: study("c", "b"), e: study("a") };
	assert.deepEqual(studyTree(studies, Object.keys(studies)), {
		nodes: [
			{ id: "a", column: 0, row: 0 },
			{ id: "b", column: 0, row: 1 },
			{ id: "c", column: 1, row: 0 },
			{ id: "e", column: 1, row: 1 },
			{ id: "d", column: 2, row: 0 }
		],
		links: [{ from: "c", to: "a" }, { from: "d", to: "c" }, { from: "d", to: "b" }, { from: "e", to: "a" }],
		columns: 3,
		rows: 2
	});
});

test("si dispongono solo gli studi visibili, compattando colonne e righe; i collegamenti solo fra visibili", () =>
{
	const studies = { a: study(), b: study(), c: study("a"), d: study("c") };
	assert.deepEqual(studyTree(studies, ["b", "d"]), {
		nodes: [{ id: "b", column: 0, row: 0 }, { id: "d", column: 1, row: 0 }],
		links: [],
		columns: 2,
		rows: 1
	});
});

test("in ogni colonna gli studi seguono la riga del loro primo requisito, così i figli stanno vicini al padre", () =>
{
	// x viene prima di w nei dati, ma il suo requisito b sta sotto a.
	const studies = { a: study(), b: study(), x: study("b"), w: study("a"), y: study("a") };
	assert.deepEqual(studyTree(studies, Object.keys(studies)).nodes, [
		{ id: "a", column: 0, row: 0 },
		{ id: "b", column: 0, row: 1 },
		{ id: "w", column: 1, row: 0 },
		{ id: "y", column: 1, row: 1 },
		{ id: "x", column: 1, row: 2 }
	]);
});
