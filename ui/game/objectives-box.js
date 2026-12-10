/**
 * Il riquadro degli obiettivi (docs/ui/ui.md, "Riquadro degli obiettivi"), sotto i pulsanti degli strati: la tappa,
 * gli obiettivi con i requisiti e i turni rimasti. Un clic apre il Report sulla sezione Obiettivi. Mostra
 * `view.objectives`; non c'è se è null.
 */

import { element } from "../shared/dom.js";
import { objectiveRows, stageText, turnsLeftText } from "../reports/objective-text.js";

/**
 * @param {HTMLElement} parent
 * @param {{ getText: Function, openReportSection: (section: string) => void }} context
 */
export function mount(parent, context)
{
	const box = element("div", "objectives-box");
	box.title = context.getText("objectivesOpen");
	box.addEventListener("click", () => context.openReportSection("objectives"));
	parent.append(box);
	return {
		update(view)
		{
			const { objectives } = view;
			box.hidden = !objectives;
			if(!objectives)
			{
				return;
			}
			const { getText } = context;
			const turns = turnsLeftText(objectives.turnsLeft, getText);
			box.replaceChildren(
				element("div", "objectives-heading", stageText(objectives.stage, getText) ?? getText("objectivesTitle")),
				...objectiveRows(objectives.objectives, getText),
				...(turns === null ? [] : [element("div", "objectives-turns", turns)])
			);
		},
		unmount()
		{
			box.remove();
		}
	};
}
