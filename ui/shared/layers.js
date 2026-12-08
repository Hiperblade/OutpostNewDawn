/**
 * Gli strati del sito per l'interfaccia (docs/ui/ui.md, "Strati e mappa orbitale"): l'unica tabella di tasti
 * e pulsanti degli strati, usata da tastiera, pulsanti, vista della partita ed elenco delle immagini.
 */

import { LAYERS } from "../../core/game/game.js";

export { LAYERS };

/** I tasti che scelgono gli strati, in ordine dalla superficie in giù. */
export const LAYER_KEYS = ["1", "2", "3"];

/** Su e Giù: di quanto cambiano lo strato, il tasto, il testo e le immagini del pulsante. */
export const STEP_BUTTONS = {
	up: { step: -1, key: "PageUp", text: "layerUp", images: { normal: "button_up.gif", disabled: "button_up_disabled.gif" } },
	down: { step: 1, key: "PageDown", text: "layerDown", images: { normal: "button_down.gif", disabled: "button_down_disabled.gif" } }
};

/** Lo strato `step` sotto `layer` (sopra se negativo), o undefined oltre gli estremi. */
export const stepLayer = (layer, step) => LAYERS[LAYERS.indexOf(layer) + step];
