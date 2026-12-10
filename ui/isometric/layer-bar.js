/**
 * I pulsanti degli strati (docs/ui/ui.md, "Strati e mappa orbitale"): sotto la minimappa, a sinistra, le icone di
 * Orbita, Superficie, Sottosuolo e Profondità; a destra della mappa Su e Giù. L'Orbita è spenta finché la mappa
 * orbitale non è aperta.
 */

import { LAYERS, ORBIT, LAYER_BUTTONS, STEP_BUTTONS, stepLayer, canView } from "../shared/layers.js";
import { interfaceImage } from "../shared/tools.js";

/** Le icone degli strati, a un colore (quello del testo), 16 × 16: un pianeta con l'anello, un trattino, una freccia e due giù. */
const LAYER_ICONS = {
	[ORBIT]: '<circle cx="8" cy="8" r="4"/><ellipse cx="8" cy="8" rx="7.2" ry="2.4" transform="rotate(-20 8 8)" fill="none" stroke="currentColor" stroke-width="1.2"/>',
	surface: '<rect x="3" y="7" width="10" height="2.2"/>',
	underground: '<path d="M8 14L2.5 8H6V2.5h4V8h3.5z"/>',
	deep: '<path d="M3 2.5l5 5l5-5M3 8.5l5 5l5-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>'
};

/** Prima l'Orbita, poi gli strati del sito dall'alto in basso. */
const ICON_ORDER = [ORBIT, ...LAYERS];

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
	const layerButtons = ICON_ORDER.map((layer) => LAYER_BUTTONS.find((entry) => entry.layer === layer)).map(({ layer, key }) =>
	{
		const button = document.createElement("button");
		button.className = "layer-button";
		button.title = context.getText("layerButton", { layer, key });
		button.innerHTML = `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">${LAYER_ICONS[layer]}</svg>`;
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
