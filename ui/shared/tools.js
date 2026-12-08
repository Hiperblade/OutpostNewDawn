/**
 * Gli strumenti della barra (docs/ui/ui.md, "Barra degli strumenti"): una sola tabella.
 * Per ognuno: che cosa piazza, in quale strato, se a casella singola o a linea trascinando,
 * il tasto, l'icona del pulsante e il testo del suggerimento.
 */

export const TOOLS = {
	dozer: { item: "dozer", layer: "surface", mode: "single", key: "r", icon: "button_roboDozer.gif", text: "toolDozer" },
	pipeSurface: { item: "pipeSurface", layer: "surface", mode: "line", key: "c", icon: "button_pipeNorthEastSouthWest.gif", text: "toolPipe" }
};

/** Il fondo dei pulsanti, normale e premuto. */
export const BUTTON_BASES = ["button_base.gif", "button_base_pressed.gif"];

/** L'immagine di un'icona o di un fondo dei pulsanti. */
export const interfaceImage = (file) => `images/interface/${file}`;
