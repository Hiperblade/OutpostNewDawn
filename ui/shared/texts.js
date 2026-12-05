/**
 * I testi per il giocatore (docs/ui/ui.md, "Testi").
 *
 * Una sola funzione, getText(id, dati): cerca il modello di `id` e riempie i segnaposto `{nome}`
 * con i valori di `dati`. Un valore che è un id del gioco diventa il suo nome tradotto.
 * I modelli arrivano da data/texts/it/: names (un nome per ogni id dei dati), descriptions
 * (si chiedono come "<id>.description") e messages (fatti del core e scritte dell'interfaccia).
 */

let names = {};
let templates = {};

/**
 * Imposta i testi da usare.
 * @param {{ names: object, descriptions: object, messages: object }} texts
 */
export function useTexts(texts)
{
	names = texts.names;
	templates = { ...texts.names, ...texts.messages };
	for(const [id, description] of Object.entries(texts.descriptions))
	{
		templates[`${id}.description`] = description;
	}
}

/**
 * Il testo di `id` con i segnaposto riempiti. Un id senza testo torna com'è, così si vede subito.
 * @param {string} id
 * @param {object} [values]
 */
export function getText(id, values = {})
{
	const template = templates[id] ?? id;
	return template.replace(/\{([\p{L}\p{N}_]+)\}/gu, (placeholder, key) =>
	{
		if(!(key in values))
		{
			return placeholder;
		}
		const value = values[key];
		return typeof value === "string" && value in names ? names[value] : String(value);
	});
}
