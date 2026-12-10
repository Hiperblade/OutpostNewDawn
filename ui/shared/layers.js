/**
 * Gli strati che si guardano (docs/ui/ui.md, "Strati e mappa orbitale"): i tre del sito e la mappa orbitale, che per
 * l'interfaccia è uno strato sopra la superficie. L'unica tabella di tasti e pulsanti degli strati, usata da tastiera,
 * pulsanti, vista della partita ed elenco delle immagini.
 */

import { LAYERS, ORBIT, placementLayer } from "../../core/game/game.js";
import { DASH_ICON } from "./icons.js";

export { LAYERS, ORBIT };

/** Gli strati dei pulsanti, con il loro tasto: prima quelli del sito dalla superficie in giù, poi l'Orbita. */
export const LAYER_BUTTONS = [...LAYERS, ORBIT].map((layer, index) => ({ layer, key: String(index + 1) }));

/** Le icone dei pulsanti degli strati: un pianeta con l'anello, un trattino, una freccia giù e due. */
export const LAYER_ICONS = {
	[ORBIT]: '<circle cx="8" cy="8" r="4"/><ellipse cx="8" cy="8" rx="7.2" ry="2.4" transform="rotate(-20 8 8)" fill="none" stroke="currentColor" stroke-width="1.2"/>',
	surface: DASH_ICON,
	underground: '<path d="M8 14L2.5 8H6V2.5h4V8h3.5z"/>',
	deep: '<path d="M3 2.5l5 5l5-5M3 8.5l5 5l5-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>'
};

/** L'ordine dei pulsanti a icona: prima l'Orbita, poi gli strati del sito dall'alto in basso. */
export const LAYER_ICON_ORDER = [ORBIT, ...LAYERS];

/** Gli strati dall'alto in basso, per Su e Giù: l'Orbita sta sopra la superficie. */
const STACK = [ORBIT, ...LAYERS];

/** Se si può guardare lo strato: l'Orbita solo quando la mappa orbitale è aperta. */
export const canView = (layer, orbitOpen) => layer !== ORBIT || orbitOpen;

/** Su e Giù: di quanto cambiano lo strato, il tasto, il testo e le immagini del pulsante. */
export const STEP_BUTTONS = {
	up: { step: -1, key: "PageUp", text: "layerUp", images: { normal: "button_up.gif", disabled: "button_up_disabled.gif" } },
	down: { step: 1, key: "PageDown", text: "layerDown", images: { normal: "button_down.gif", disabled: "button_down_disabled.gif" } }
};

/**
 * Lo strato `step` sotto `layer` (sopra se negativo), o undefined oltre gli estremi; sopra la superficie c'è l'Orbita,
 * se la mappa orbitale è aperta.
 */
export function stepLayer(layer, step, orbitOpen = false)
{
	const target = STACK[STACK.indexOf(layer) + step];
	return target && canView(target, orbitOpen) ? target : undefined;
}
