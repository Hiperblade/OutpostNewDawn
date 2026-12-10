/**
 * I pulsanti degli strati (docs/ui/ui.md, "Strati e mappa orbitale"): sotto la minimappa, a sinistra, le icone di
 * Orbita, Superficie, Sottosuolo e Profondità; a destra della mappa Su e Giù. L'Orbita è spenta finché la mappa
 * orbitale non è aperta.
 */

import { LAYERS, LAYER_BUTTONS, LAYER_ICONS, LAYER_ICON_ORDER, STEP_BUTTONS, stepLayer, canView } from "../shared/layers.js";
import { svgIcon } from "../shared/icons.js";
import { interfaceImage } from "../shared/tools.js";

/**
 * @param {HTMLElement} element
 * @param {{ getText: Function, selectLayer: (layer: string) => void }} context
 */
export function mount(element, context)
{
	let current = LAYERS[0];
	let orbitOpen = false;

	const names = document.createElement("div");
	names.className = "layer-bar";
	const layerButtons = LAYER_ICON_ORDER.map((layer) => LAYER_BUTTONS.find((entry) => entry.layer === layer)).map(({ layer, key }) =>
	{
		const button = document.createElement("button");
		button.className = "layer-button";
		button.title = context.getText("layerButton", { layer, key });
		button.innerHTML = svgIcon(LAYER_ICONS[layer]);
		button.addEventListener("click", () => context.selectLayer(layer));
		names.append(button);
		return { layer, button };
	});

	const steps = document.createElement("div");
	steps.className = "layer-steps";
	const stepButtons = Object.entries(STEP_BUTTONS).map(([, { step, text, images }]) =>
	{
		const button = document.createElement("button");
		button.className = "layer-step";
		button.title = context.getText(text);
		button.addEventListener("click", () =>
		{
			const target = stepLayer(current, step, orbitOpen);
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
			orbitOpen = view.orbit.open;
			for(const { layer, button } of layerButtons)
			{
				button.classList.toggle("pressed", layer === current);
				button.disabled = !canView(layer, orbitOpen);
			}
			for(const { step, images, button } of stepButtons)
			{
				// Su dall'Orbita, Su dalla superficie con la mappa orbitale chiusa e Giù dalla profondità non portano da nessuna parte.
				const enabled = Boolean(stepLayer(current, step, orbitOpen));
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
