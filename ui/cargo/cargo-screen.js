/**
 * Il Carico (docs/ui/ui.md, "Carico"): una fascia per categoria con la barra del peso usato sul massimo; per ogni voce
 * quantità e tasti + e −. I conti del peso e i limiti li fa il core; le categorie che la missione non lascia scegliere
 * si vedono ma non si cambiano. Parti è spento finché il carico non va bene.
 */

import { element, bar, group, button as textButton } from "../shared/dom.js";
import { defaultCargo, stepCargo } from "../../core/game/game.js";
import { cargoView } from "../start/start-views.js";

/**
 * @param {HTMLElement} parent
 * @param {{ data: object, getText: Function, mission: object, onBack: () => void, onStart: (cargo: object) => void }} context
 */
export function mount(parent, { data, getText, mission, onBack, onStart })
{
	const screen = element("div", "start-screen cargo-screen");
	parent.append(screen);
	let cargo = defaultCargo(data, mission);
	const step = (item, direction) =>
	{
		cargo = stepCargo(data, cargo, item, direction);
		refresh();
	};
	const button = (text, action, disabled = false) => textButton("start-button", text, action, disabled);

	function refresh()
	{
		const view = cargoView(data, mission, cargo);
		screen.replaceChildren(
			element("h2", "start-title", getText("cargoTitle")),
			group("cargo-list", view.categories.map((category) => group(`cargo-category${category.choosable ? "" : " fixed"}`, [
				group("cargo-heading", [
					element("span", "card-title", getText(category.category)),
					element("span", "start-hint", getText("cargoWeight", { used: category.used, max: category.max })),
					bar(category.used / category.max, category.used > category.max ? "cargo-fill over" : "cargo-fill")
				]),
				...category.items.map((item) => group("cargo-item", [
					element("span", "cargo-name", getText(item.item)),
					button("−", () => step(item.item, -1), !item.canRemove),
					element("span", "cargo-amount", String(item.amount)),
					button("+", () => step(item.item, 1), !item.canAdd),
					element("span", "start-hint", getText("cargoItemWeight", { weight: item.weight }))
				]))
			]))),
			...(view.problem ? [element("div", "cargo-problem", getText(`cargoProblem.${view.problem.reason}`, view.problem.data))] : []),
			group("start-row start-nav", [button(getText("startBack"), onBack), button(getText("cargoStart"), () => onStart(cargo), Boolean(view.problem))])
		);
	}

	refresh();
	return { unmount: () => screen.remove() };
}
