/**
 * La barra degli strumenti (docs/ui/ui.md, "Barra degli strumenti"). Per ora a sinistra gli strumenti
 * di ui/shared/tools.js e il pulsante Edifici: un clic sceglie lo strumento, un altro clic lo annulla. Sono accesi
 * gli strumenti che lavorano nello strato che si guarda; prima dell'atterraggio nessuno. Uno strumento che manda
 * un robot mostra quanti ne sono liberi. A destra il pulsante Report.
 */

import { TOOLS, BUTTON_BASES, BUILDINGS_BUTTON, REPORT_BUTTON, STUDIES_BUTTON, interfaceImage } from "../shared/tools.js";

/** Un pulsante della barra, con la sua icona sopra il fondo. */
function toolButton(getText, { icon, text })
{
	const button = document.createElement("button");
	button.className = "toolbar-button";
	button.title = getText(text);
	button.style.backgroundImage = `url("${interfaceImage(icon)}"), url("${interfaceImage(BUTTON_BASES[0])}")`;
	return button;
}

/**
 * @param {HTMLElement} element
 * @param {{ getText: Function, selectTool: (tool: string | null) => void, togglePicker: () => void,
 *   toggleReport: () => void, toggleStudies: () => void }} context
 */
export function mount(element, context)
{
	const bar = document.createElement("div");
	bar.className = "toolbar";
	let current = null;
	const buttons = Object.entries(TOOLS).map(([tool, entry]) =>
	{
		const button = toolButton(context.getText, entry);
		button.addEventListener("click", () => context.selectTool(current === tool ? null : tool));
		const count = document.createElement("span");
		count.className = "toolbar-count";
		button.append(count);
		bar.append(button);
		return { tool, button, count };
	});
	const buildings = toolButton(context.getText, BUILDINGS_BUTTON);
	buildings.addEventListener("click", () => context.togglePicker());
	bar.append(buildings);
	const right = document.createElement("div");
	right.className = "toolbar toolbar-right";
	const studies = toolButton(context.getText, STUDIES_BUTTON);
	studies.addEventListener("click", () => context.toggleStudies());
	const report = toolButton(context.getText, REPORT_BUTTON);
	report.addEventListener("click", () => context.toggleReport());
	right.append(studies, report);
	element.append(bar, right);
	return {
		update(view)
		{
			current = view.tool;
			for(const { tool, button, count } of buttons)
			{
				button.disabled = !view.enabledTools.includes(tool);
				// Gli strumenti dei robot si chiamano come il robot che mandano.
				const free = view.freeRobots[tool];
				count.hidden = free === undefined;
				count.textContent = free ?? "";
				button.classList.toggle("pressed", tool === view.tool);
			}
			buildings.disabled = view.buildables.length === 0;
			buildings.classList.toggle("pressed", view.pickerOpen || Boolean(view.building));
			report.classList.toggle("pressed", Boolean(view.report));
			studies.classList.toggle("pressed", Boolean(view.studies));
		},
		unmount()
		{
			bar.remove();
			right.remove();
		}
	};
}
