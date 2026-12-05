import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { ROOT } from "../helpers/files.js";

/** Tutti i file .js sotto una cartella. */
function jsFiles(folder)
{
	return readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
	{
		const path = join(folder, entry.name);
		if(entry.isDirectory())
		{
			return jsFiles(path);
		}
		return entry.name.endsWith(".js") ? [path] : [];
	});
}

const PAGE_GLOBALS = /\b(window|document|localStorage)\b/;

test("il core non usa window, document né localStorage (ADR 0004)", () =>
{
	const offenders = [];
	for(const file of jsFiles(join(ROOT, "core")))
	{
		const code = readFileSync(file, "utf-8")
			.replace(/\/\*[\s\S]*?\*\//g, "")
			.replace(/\/\/.*$/gm, "");
		code.split("\n").forEach((line, index) =>
		{
			if(PAGE_GLOBALS.test(line))
			{
				offenders.push(`${relative(ROOT, file)}:${index + 1}: ${line.trim()}`);
			}
		});
	}
	assert.deepEqual(offenders, []);
});
