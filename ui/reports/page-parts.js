/**
 * Le parti comuni delle pagine sopra la mappa (docs/ui/ui.md): l'intestazione con la chiusura, i turni stimati, le
 * quantità di materiali, il riepilogo di laboratori e industrie e ciò che manca a studi e ricette.
 */

import { element, bar } from "../shared/dom.js";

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
 * Il riepilogo di laboratori o industrie: per unità una barra delle usate sulle prodotte nel turno; per tipo di
 * edificio l'immagine, il nome e quanti sono attivi, fermi o a riposo.
 * @param {{ units: object[], buildings: object[] }} facilities
 * @param {{ heading: string, empty: string, counts: string }} texts gli id dei testi: il titolo, il riepilogo vuoto e
 *   i conteggi di un tipo di edificio
 */
export function facilitiesBox({ units, buildings }, texts, getText)
{
	const box = element("div", "page-facilities");
	box.append(element("div", "page-heading", getText(texts.heading)));
	if(units.length === 0)
	{
		box.append(element("div", "page-empty", getText(texts.empty)));
	}
	for(const unit of units)
	{
		const row = element("div", "facility-unit");
		// Più usate che prodotte non succede: la coda usa ciò che c'è.
		row.append(element("div", "", getText(unit.unit)), bar(unit.produced > 0 ? unit.used / unit.produced : 0, "fill-ok"),
			element("div", "facility-detail", getText("facilityUnits", unit)));
		box.append(row);
	}
	for(const building of buildings)
	{
		const row = element("div", "facility-building");
		const image = element("img");
		image.src = building.image;
		const text = element("div");
		text.append(element("div", "", getText(building.building)), element("div", "facility-detail", getText(texts.counts, building)));
		row.append(image, text);
		box.append(row);
	}
	return box;
}

/** Che cosa manca a uno studio o a una ricetta, una riga per voce, per il suggerimento. */
export const missingText = (missing, getText) => missing.map(({ material, reason }) => getText(`missing.${reason}`, { material })).join("\n");

/** Segna una riga o un riquadro a cui manca qualcosa: il contorno rosso e il motivo nel suggerimento. */
export function markMissing(node, missing, getText)
{
	if(missing.length > 0)
	{
		node.classList.add("missing");
		node.title = [node.title, missingText(missing, getText)].filter(Boolean).join("\n");
	}
}
