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

/** I moduli del core che l'interfaccia può importare: la Partita e il caricamento dei dati (docs/core/game.md). */
const CORE_ENTRIES = ["core/game/game.js", "core/data/load.js"];

test("l'interfaccia entra nel core solo dalla Partita e dal caricamento dei dati", () =>
{
	const offenders = [];
	for(const file of jsFiles(join(ROOT, "ui")))
	{
		for(const [, path] of readFileSync(file, "utf-8").matchAll(/from\s+"([^"]+)"/g))
		{
			const target = relative(ROOT, join(file, "..", path)).replaceAll("\\", "/");
			if(target.startsWith("core/") && !CORE_ENTRIES.includes(target))
			{
				offenders.push(`${relative(ROOT, file).replaceAll("\\", "/")}: ${target}`);
			}
		}
	}
	assert.deepEqual(offenders, []);
});

/** I moduli del core che l'editor può importare: la sua porta e il caricamento dei dati (docs/editor/editor.md). */
const EDITOR_ENTRIES = ["core/editor.js", "core/data/load.js"];

/** Lo strumento dei siti, per chi sviluppa, usa il generatore dei siti direttamente. */
const SITES_TOOL = ["editor/sites.js", "editor/ui/site-grid.js", "editor/ui/site-panel.js"];

test("l'editor entra nel core solo dalla sua porta e dal caricamento dei dati", () =>
{
	const offenders = [];
	for(const file of jsFiles(join(ROOT, "editor")))
	{
		const name = relative(ROOT, file).replaceAll("\\", "/");
		if(SITES_TOOL.includes(name))
		{
			continue;
		}
		for(const [, path] of readFileSync(file, "utf-8").matchAll(/from\s+"([^"]+)"/g))
		{
			const target = relative(ROOT, join(file, "..", path)).replaceAll("\\", "/");
			if(target.startsWith("core/") && !EDITOR_ENTRIES.includes(target))
			{
				offenders.push(`${name}: ${target}`);
			}
		}
	}
	assert.deepEqual(offenders, []);
});
