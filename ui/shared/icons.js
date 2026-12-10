/**
 * Il verde e le icone SVG dell'interfaccia, condivisi da barre, pannello e mappa: le icone sono a un colore (quello del
 * testo) e 16 × 16.
 */

/** Il verde dell'interfaccia di OutpostTLH (lo stesso di ui/style.css). */
export const INTERFACE_GREEN = "rgb(119, 207, 60)";

/** Il trattino: lo strato Superficie e la precedenza normale. */
export const DASH_ICON = '<rect x="3" y="7" width="10" height="2.2"/>';

/** Il markup di un'icona dai suoi tracciati. */
export const svgIcon = (paths) => `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">${paths}</svg>`;
