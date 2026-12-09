import { test } from "node:test";
import assert from "node:assert/strict";
import { studyTree } from "../../../ui/shared/study-tree.js";

const study = (...studies) => ({ requires: { studies, discoveries: [] } });

test("la colonna è la profondità dei requisiti; dentro la colonna l'ordine dei dati", () =>
{
	const studies = { a: study(), b: study(), c: study("a"), d: study("c", "b"), e: study("a") };
	assert.deepEqual(studyTree(studies, Object.keys(studies)), {
		nodes: [
			{ id: "a", column: 0, row: 0 },
			{ id: "b", column: 0, row: 1 },
			{ id: "c", column: 1, row: 0 },
			{ id: "d", column: 2, row: 0 },
			{ id: "e", column: 1, row: 1 }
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
