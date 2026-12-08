/**
 * La barra degli strumenti (docs/ui/ui.md, "Barra degli strumenti"). Per ora a sinistra solo gli strumenti
 * di ui/shared/tools.js: un clic sceglie lo strumento, un altro clic lo annulla. Prima dell'atterraggio i pulsanti sono spenti.
 */

import { TOOLS, BUTTON_BASES, interfaceImage } from "./tools.js";

/**
 * @param {HTMLElement} element
 * @param {{ getText: Function, selectTool: (tool: string | null) => void }} context
 */
export function mount(element, context)
{
	const bar = document.createElement("div");
	bar.className = "toolbar";
	let current = null;
	const buttons = Object.entries(TOOLS).map(([tool, { icon, text }]) =>
	{
		const button = document.createElement("button");
		button.className = "toolbar-button";
		button.title = context.getText(text);
		button.style.backgroundImage = `url("${interfaceImage(icon)}"), url("${interfaceImage(BUTTON_BASES[0])}")`;
		button.addEventListener("click", () => context.selectTool(current === tool ? null : tool));
		bar.append(button);
		return { tool, button };
	});
	element.append(bar);
	return {
		update(view)
		{
			current = view.tool;
			for(const { tool, button } of buttons)
			{
				button.disabled = !view.toolsEnabled;
				button.classList.toggle("pressed", tool === view.tool);
			}
		},
		unmount()
		{
			bar.remove();
		}
	};
}
