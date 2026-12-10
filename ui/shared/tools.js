/**
 * Gli strumenti della barra (docs/ui/ui.md, "Barra degli strumenti"): l'unica tabella, usata da barra,
 * tastiera, vista della partita ed elenco delle immagini.
 *
 * `items`: che cosa piazza lo strumento in ogni strato; uno strato che manca spegne lo strumento lì.
 * `mode`: "single" piazza con un clic, "line" traccia una linea trascinando.
 */

export const TOOLS = {
	dozer: { items: { surface: "dozer", underground: "dozer", deep: "dozer" }, mode: "single", key: "r", icon: "button_roboDozer.gif", text: "toolDozer" },
	digger: { items: { underground: "digger", deep: "digger" }, mode: "single", key: "s", icon: "button_roboDigger.gif", text: "toolDigger" },
	miner: { items: { surface: "miner", underground: "miner", deep: "miner" }, mode: "single", key: "m", icon: "button_roboMiner.gif", text: "toolMiner" },
	explorer: { items: { surface: "explorer" }, mode: "single", key: "x", icon: "button_roboExplorer.gif", text: "toolExplorer" },
	pipe: { items: { surface: "pipeSurface", underground: "pipeUnderground", deep: "pipeDeep" }, mode: "line", key: "c", icon: "button_pipeNorthEastSouthWest.gif", text: "toolPipe" },
	verticalPipe: { items: { surface: "verticalPipeSurface", underground: "verticalPipeDeep" }, mode: "single", key: "v", icon: "button_pipeDown.gif", text: "toolVerticalPipe" }
};

/** Il pulsante Edifici, accanto agli strumenti: apre e chiude il selettore degli edifici. */
export const BUILDINGS_BUTTON = { key: "e", icon: "button_building.gif", text: "toolBuildings" };

/**
 * Le pagine sopra la mappa, con i loro pulsanti a destra della barra, in quest'ordine: un pulsante o il suo tasto apre
 * e chiude la pagina; se ne vede una alla volta.
 */
export const PAGES = {
	studies: { key: "F1", icon: "button_research.gif", text: "toolStudies" },
	production: { key: "F3", icon: "button_production.gif", text: "toolProduction" },
	report: { key: "F2", icon: "button_report.gif", text: "toolReport" }
};

/** Il pulsante Salvataggi, a destra delle pagine: apre e chiude la finestra dei salvataggi (F5 ricarica il browser). */
export const SAVES_BUTTON = { key: "F4", icon: "button_save.gif", text: "toolSaves" };

/** Le immagini della precedenza nel pannello dell'edificio: alta e bassa (la normale è un trattino SVG). */
export const PRECEDENCE_IMAGES = { high: "button_up.gif", low: "button_down.gif" };

/** Il pulsante Musica: l'icona con la musica che suona e con la musica ferma o senza brani. */
export const MUSIC_ICONS = { on: "button_music.gif", off: "button_music_off.gif" };

/** Fine turno, il primo dei pulsanti a destra: le immagini normale, spenta e premuta; il tasto è Invio. */
export const END_TURN_BUTTON = {
	key: "Enter",
	text: "toolEndTurn",
	images: { normal: "button_time.gif", disabled: "button_time_disabled.gif", pressed: "button_time_pressed.gif" }
};

/** Gli strumenti che lavorano in uno strato. */
export const toolsForLayer = (layer) => Object.keys(TOOLS).filter((tool) => TOOLS[tool].items[layer]);

/** Il fondo dei pulsanti, normale e premuto. */
export const BUTTON_BASES = ["button_base.gif", "button_base_pressed.gif"];


/** L'immagine di un'icona o di un fondo dei pulsanti. */
export const interfaceImage = (file) => `images/interface/${file}`;
