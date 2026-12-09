/**
 * Gli avvisi brevi (docs/ui/ui.md, "Fatti del turno"): in un angolo, i pericoli dell'ultimo turno giocato; ognuno
 * sparisce da solo dopo qualche secondo. Mostra `view.notices` = { turn, items }, una volta per turno; quelli del
 * turno che c'è già quando la schermata si apre (una partita caricata) non si ripetono.
 */

import { element } from "../shared/dom.js";
import { noticeText } from "../shared/notices.js";

/** Quanto resta un avviso, in millisecondi. */
const LIFETIME = 6000;

/**
 * @param {HTMLElement} parent
 * @param {{ getText: Function, openReportSection: (section: string) => void }} context
 */
export function mount(parent, context)
{
	const box = element("div", "notices-box");
	parent.append(box);
	const timers = new Set();
	let shownTurn;

	function show(notice)
	{
		const item = element("div", `notice ${notice.level}`, noticeText(notice.fact, context.getText));
		item.addEventListener("click", () => context.openReportSection("notifications"));
		box.append(item);
		const timer = setTimeout(() =>
		{
			item.remove();
			timers.delete(timer);
		}, LIFETIME);
		timers.add(timer);
	}

	return {
		update(view)
		{
			const { turn, items } = view.notices;
			if(turn === shownTurn)
			{
				return;
			}
			const first = shownTurn === undefined;
			shownTurn = turn;
			if(!first)
			{
				items.forEach(show);
			}
		},
		unmount()
		{
			timers.forEach(clearTimeout);
			box.remove();
		}
	};
}
