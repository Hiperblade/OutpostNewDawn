import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** Cartella principale del progetto. */
export const ROOT = fileURLToPath(new URL("../../", import.meta.url));

function readJson(path)
{
	return JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), "utf-8"));
}

/** Lettore dei file JSON di data/, come quello che il gioco riceve dal browser. */
export async function readData(name)
{
	return readJson(`data/${name}.json`);
}

/** Lettore dei file di testo in italiano, data/texts/it/. */
export async function readTexts(name)
{
	return readJson(`data/texts/it/${name}.json`);
}
