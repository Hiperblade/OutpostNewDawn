/**
 * I pulsanti degli strati (docs/ui/ui.md, "Strati e mappa orbitale"): in alto a destra Superficie, Sottosuolo
 * e Profondità, dove andrà la minimappa; a destra della mappa Su e Giù. L'Orbita arriva con la mappa orbitale.
 */

import { LAYERS } from "../../core/map/site-generator.js";
import { LAYER_KEYS, stepLayer } from "../game/keys.js";
import { STEP_BUTTONS, interfaceImage } from "../shared/tools.js";

/**
 * @param {HTMLElement} element
 * @param {{ getText: Function, selectLayer: (layer: string) => void }} context
 */
export function mount(element, context)
{
	let current = LAYERS[0];

	const names = document.createElement("div");
	names.className = "layer-bar";
	const layerButtons = LAYERS.map((layer, index) =>
	{
		const button = document.createElement("button");
		button.className = "layer-button";
		button.textContent = context.getText("layerButton", { layer, key: LAYER_KEYS[index] });
		button.addEventListener("click", () => context.selectLayer(layer));
		names.append(button);
		return { layer, button };
	});

	const steps = document.createElement("div");
	steps.className = "layer-steps";
	const stepButtons = Object.entries(STEP_BUTTONS).map(([direction, { step, text, images }]) =>
	{
		const button = document.createElement("button");
		button.className = "layer-step";
		button.title = context.getText(text);
		button.addEventListener("click", () =>
		{
			const target = stepLayer(current, step);
			if(target)
			{
				context.selectLayer(target);
			}
		});
		steps.append(button);
		return { step, images, button };
	});

	element.append(names, steps);
	return {
		update(view)
		{
			current = view.map.layer;
			for(const { layer, button } of layerButtons)
			{
				button.classList.toggle("pressed", layer === current);
			}
			for(const { step, images, button } of stepButtons)
			{
				// Su dalla superficie e Giù dalla profondità non portano da nessuna parte, per ora.
				const enabled = Boolean(stepLayer(current, step));
				button.disabled = !enabled;
				button.style.backgroundImage = `url("${interfaceImage(enabled ? images.normal : images.disabled)}")`;
			}
		},
		unmount()
		{
			names.remove();
			steps.remove();
		}
	};
}
