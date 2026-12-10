/**
 * Le parti comuni delle pagine sopra la mappa (docs/ui/ui.md): l'intestazione con la chiusura, i turni stimati, le
 * quantità di materiali e il riepilogo di laboratori e industrie.
 */

import { element } from "../shared/dom.js";

/** L'intestazione di una pagina: il titolo e il pulsante che la chiude. */
export function pageHeader(page, title, { getText, togglePage })
{
	const header = element("div", "report-header");
	const close = element("button", "report-close", "×");
	close.title = getText("reportClose");
	close.addEventListener("click", () => togglePage(page));
	header.append(element("span", "report-title", getText(title)), close);
	return header;
}

/** I turni stimati, o un trattino se nel turno previsto l'elemento non avanza. */
export const turnsText = (turnsLeft, getText) => (turnsLeft === null ? "—" : getText("studyTurns", { turns: turnsLeft }));

/** Le quantità di materiali come testo: "1 Manodopera, 4 Minerali Metallici". */
export const amountsText = (amounts, getText) => Object.entries(amounts).map(([material, amount]) => `${amount} ${getText(material)}`).join(", ");

/**
 * Il riepilogo di laboratori o industrie: per unità, prodotte e usate nel turno ed edifici attivi, fermi o a riposo.
 * @param {{ heading: string, empty: string, row: string }} texts gli id dei testi
 */
export function facilitiesOf(facilities, texts, getText)
{
	const box = element("div", "page-facilities");
	box.append(element("div", "page-heading", getText(texts.heading)));
	if(facilities.length === 0)
	{
		box.append(element("div", "page-empty", getText(texts.empty)));
	}
	facilities.forEach((facility) => box.append(element("div", "page-facility", getText(texts.row, facility))));
	return box;
}
