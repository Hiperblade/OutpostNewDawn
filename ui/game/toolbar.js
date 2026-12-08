/**
 * La barra degli strumenti (docs/ui/ui.md, "Barra degli strumenti"). Per ora a sinistra gli strumenti
 * di ui/shared/tools.js e il pulsante Edifici: un clic sceglie lo strumento, un altro clic lo annulla. Sono accesi
 * gli strumenti che lavorano nello strato che si guarda; prima dell'atterraggio nessuno.
 */

import { TOOLS, BUTTON_BASES, BUILDINGS_BUTTON, interfaceImage } from "../shared/tools.js";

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
 * @param {{ getText: Function, selectTool: (tool: string | null) => void, togglePicker: () => void }} context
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
		bar.append(button);
		return { tool, button };
	});
	const buildings = toolButton(context.getText, BUILDINGS_BUTTON);
	buildings.addEventListener("click", () => context.togglePicker());
	bar.append(buildings);
	element.append(bar);
	return {
		update(view)
		{
			current = view.tool;
			for(const { tool, button } of buttons)
			{
				button.disabled = !view.enabledTools.includes(tool);
				button.classList.toggle("pressed", tool === view.tool);
			}
			buildings.disabled = view.buildables.length === 0;
			buildings.classList.toggle("pressed", view.pickerOpen || Boolean(view.building));
		},
		unmount()
		{
			bar.remove();
		}
	};
}
