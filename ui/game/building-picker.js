/**
 * Il selettore degli edifici (docs/ui/ui.md, "Selettore degli edifici"): un riquadro sopra la barra degli strumenti,
 * con una scheda per categoria. Mostra gli edifici sbloccati dello strato che si guarda; quelli che ora non si
 * piazzano sono grigi, con il motivo nel suggerimento. Un clic sceglie l'edificio da piazzare.
 */

/**
 * @param {HTMLElement} element
 * @param {{ getText: Function, selectBuilding: (item: string) => void }} context
 */
export function mount(element, context)
{
	const box = document.createElement("div");
	box.className = "building-picker";
	const tabs = document.createElement("div");
	tabs.className = "building-tabs";
	const grid = document.createElement("div");
	grid.className = "building-grid";
	box.append(tabs, grid);
	element.append(box);

	/** La scheda aperta: resta la stessa finché la sua categoria ha edifici. */
	let category = null;
	let last = null;

	function render(buildables)
	{
		const categories = [...new Set(buildables.map((entry) => entry.category))];
		if(!categories.includes(category))
		{
			category = categories[0] ?? null;
		}
		tabs.replaceChildren(...categories.map((each) =>
		{
			const tab = document.createElement("button");
			tab.className = "building-tab";
			tab.classList.toggle("pressed", each === category);
			tab.textContent = context.getText(`category.${each}`);
			tab.addEventListener("click", () =>
			{
				category = each;
				render(buildables);
			});
			return tab;
		}));
		grid.replaceChildren(...buildables.filter((entry) => entry.category === category).map(({ item, image, problem }) =>
		{
			const button = document.createElement("button");
			button.className = "building-choice";
			button.classList.toggle("unavailable", Boolean(problem));
			button.title = problem ? `${context.getText(item)}: ${context.getText(problem.reason, problem.data)}` : context.getText(item);
			button.style.backgroundImage = `url("${image}")`;
			button.addEventListener("click", () =>
			{
				if(!problem)
				{
					context.selectBuilding(item);
				}
			});
			return button;
		}));
	}

	return {
		update(view)
		{
			box.hidden = !view.pickerOpen;
			// Si ridisegna solo quando cambia l'elenco, così la scheda scelta non salta a ogni movimento del puntatore.
			const key = JSON.stringify(view.buildables);
			if(view.pickerOpen && key !== last)
			{
				last = key;
				render(view.buildables);
			}
		},
		unmount()
		{
			box.remove();
		}
	};
}
