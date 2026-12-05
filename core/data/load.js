/**
 * Caricamento dei dati del gioco (data/*.json).
 *
 * Il core non sa da dove arrivano i file (ADR 0004): li legge con l'adapter `read(nome)`,
 * che restituisce il JSON già interpretato. Nel browser legge con fetch, nei test dal disco.
 */

import { validateData } from "./validate.js";

/** I file di data/ che compongono i dati del gioco, senza estensione. */
export const DATA_FILES = [
	"buildings", "resources", "materials", "studies", "recipes", "discoveries",
	"planets", "orbit", "population", "cargo", "events", "objectives", "rules"
];

/**
 * Legge e controlla tutti i dati. Se qualcosa non va, fallisce con l'elenco di tutti i problemi.
 * @param {(name: string) => Promise<object>} read
 * @returns {Promise<object>} i dati, un campo per file, più `sites` con i siti per id
 */
export async function loadData(read)
{
	const data = {};
	for(const name of DATA_FILES)
	{
		data[name] = await read(name);
	}
	// I siti sono un file ciascuno, quelli elencati dai pianeti.
	data.sites = {};
	for(const id of data.planets.planets.flatMap((planet) => planet.sites))
	{
		data.sites[id] = await read(`sites/${id}`);
	}
	const problems = validateData(data);
	if(problems.length > 0)
	{
		throw new Error("Dati non validi:\n" + problems.join("\n"));
	}
	return data;
}
