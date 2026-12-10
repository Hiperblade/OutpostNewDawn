/**
 * Il pannello della produzione (docs/ui/ui.md, "Pannello della produzione"), sopra la mappa: a sinistra la lista di
 * tutte le ricette sbloccate, a destra il riepilogo delle industrie e le informazioni della ricetta scelta. Mostra la
 * vista `view.production` e manda le intenzioni setQuantity e reorder.
 */

import { element, bar, sortable } from "../shared/dom.js";
import { PRODUCTION_QUEUE } from "../../core/game/game.js";
import { pageHeader, turnsText, amountsText, facilitiesBox, markMissing } from "./page-parts.js";

/** Di quanto cambiano la quantità i tasti − e +: uno, dieci con Maiusc. */
const step = (event) => (event.shiftKey ? 10 : 1);

/** Un tasto − o + che cambia la quantità da produrre, senza scendere sotto zero. */
function quantityButton(text, title, entry, sign, send)
{
	const button = element("button", "production-step", text);
	button.title = title;
	button.addEventListener("click", (event) =>
	{
		event.stopPropagation();
		send({ command: "setQuantity", args: [entry.recipe, Math.max(0, entry.quantity + sign * step(event))] });
	});
	return button;
}

/** La lista: una riga per ricetta, nell'ordine di lavoro, che si cambia trascinando. */
function listOf(list, context)
{
	const { getText, send } = context;
	const box = element("div", "production-list");
	box.append(element("div", "page-heading", getText("productionList")));
	const rows = list.map((entry) =>
	{
		const row = element("div", `production-row${entry.quantity === 0 ? " stopped" : ""}${entry.blocked ? " blocked" : ""}`);
		// Una ricetta senza illustrazione lascia il posto vuoto, perché le righe restino allineate.
		const image = element(entry.image ? "img" : "div", "production-image");
		if(entry.image)
		{
			image.src = entry.image;
		}
		const details = element("div", "production-details");
		details.append(
			element("div", "queue-name", getText(entry.recipe)),
			bar(entry.percent / 100, entry.blocked ? "fill-danger" : "fill-ok"),
			element("div", "queue-turns", entry.blocked
				? getText("productionBlockedRow", { space: getText(`space.${entry.blocked}`) })
				: `${getText("productionOwned", entry)} · ${entry.progress}/${entry.points} · ${turnsText(entry.turnsLeft, getText)}`)
		);
		const quantity = element("div", "production-quantity");
		quantity.append(
			quantityButton("−", getText("productionLess"), entry, -1, send),
			element("span", "production-count", String(entry.quantity)),
			quantityButton("+", getText("productionMore"), entry, 1, send)
		);
		row.append(image, details, quantity);
		// Una ricetta che non si può fare è rossa: le manca un'industria o un materiale.
		markMissing(row, entry.missing, getText);
		row.addEventListener("click", () => context.selectRecipe(entry.recipe));
		return row;
	});
	sortable(rows, list.map((entry) => entry.recipe), (order) => send({ command: "reorder", args: [PRODUCTION_QUEUE, order] }));
	box.append(...rows);
	return box;
}

/** Le informazioni della ricetta scelta. */
function infoOf(info, { getText })
{
	const box = element("div", "page-info");
	if(!info)
	{
		box.append(element("div", "page-empty", getText("productionChoose")));
		return box;
	}
	box.append(element("div", "page-heading", getText(info.recipe)));
	if(info.image)
	{
		const image = element("img", "page-illustration");
		image.src = info.image;
		box.append(image);
	}
	box.append(
		element("div", "page-text", getText(`${info.recipe}.description`)),
		element("div", "", getText("studyCost", { cost: amountsText(info.costPerPoint, getText) })),
		element("div", "", getText("studyPoints", { progress: info.progress, points: info.points })),
		element("div", "", getText("productionResult", { result: amountsText(info.result, getText) })),
		element("div", "", turnsText(info.turnsLeft, getText))
	);
	return box;
}

/**
 * @param {HTMLElement} parent
 * @param {{ getText: Function, send: Function, togglePage: (page: string) => void, selectRecipe: (id: string) => void }} context
 */
export function mount(parent, context)
{
	const page = element("div", "production-page");
	page.hidden = true;
	parent.append(page);
	let scroll = 0;

	function render(production)
	{
		// Il ridisegno dopo un + o un − non deve far perdere il punto della lista.
		scroll = page.querySelector(".production-list")?.scrollTop ?? scroll;
		const side = element("div", "page-side");
		const industries = { heading: "productionIndustries", empty: "productionNoIndustries", counts: "productionIndustryCounts" };
		side.append(facilitiesBox(production.industries, industries, context.getText), infoOf(production.info, context));
		const list = listOf(production.list, context);
		page.replaceChildren(pageHeader("production", "productionTitle", context), list, side);
		list.scrollTop = scroll;
	}

	return {
		update(view)
		{
			page.hidden = !view.production;
			if(view.production)
			{
				render(view.production);
			}
		},
		unmount()
		{
			page.remove();
		}
	};
}
