/**
 * Gli strumenti della barra (docs/ui/ui.md, "Barra degli strumenti"): l'unica tabella, usata da barra,
 * tastiera, vista della partita ed elenco delle immagini.
 *
 * `items`: che cosa piazza lo strumento in ogni strato; uno strato che manca spegne lo strumento lì.
 * `mode`: "single" piazza con un clic, "line" traccia una linea trascinando.
 */

export const TOOLS = {
	dozer: { items: { surface: "dozer", underground: "dozer", deep: "dozer" }, mode: "single", key: "r", icon: "button_roboDozer.gif", text: "toolDozer" },
	pipe: { items: { surface: "pipeSurface", underground: "pipeUnderground", deep: "pipeDeep" }, mode: "line", key: "c", icon: "button_pipeNorthEastSouthWest.gif", text: "toolPipe" },
	verticalPipe: { items: { surface: "verticalPipeSurface", underground: "verticalPipeDeep" }, mode: "single", key: "v", icon: "button_pipeDown.gif", text: "toolVerticalPipe" }
};

/** Gli strumenti che lavorano in uno strato. */
export const toolsForLayer = (layer) => Object.keys(TOOLS).filter((tool) => TOOLS[tool].items[layer]);

/** Il fondo dei pulsanti, normale e premuto. */
export const BUTTON_BASES = ["button_base.gif", "button_base_pressed.gif"];

/** I pulsanti Su e Giù accanto alla mappa: di quanto cambiano lo strato e le loro immagini. */
export const STEP_BUTTONS = {
	up: { step: -1, text: "layerUp", images: { normal: "button_up.gif", disabled: "button_up_disabled.gif" } },
	down: { step: 1, text: "layerDown", images: { normal: "button_down.gif", disabled: "button_down_disabled.gif" } }
};

/** L'immagine di un'icona o di un fondo dei pulsanti. */
export const interfaceImage = (file) => `images/interface/${file}`;
