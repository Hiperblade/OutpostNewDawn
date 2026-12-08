/**
 * La Barra della colonia (docs/ui/ui.md, "Barra della colonia e obiettivi"). Per ora solo il turno.
 */

/**
 * @param {HTMLElement} element
 * @param {{ getText: (id: string, values?: object) => string }} context
 */
export function mount(element, context)
{
	const bar = document.createElement("div");
	bar.className = "colony-bar";
	const turn = document.createElement("span");
	turn.className = "colony-bar-turn";
	bar.append(turn);
	element.append(bar);
	return {
		update(view)
		{
			turn.textContent = context.getText("turn", { turn: view.turn });
		},
		unmount()
		{
			bar.remove();
		}
	};
}
