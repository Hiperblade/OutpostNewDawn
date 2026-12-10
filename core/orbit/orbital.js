/**
 * Che cosa si piazza sulla mappa orbitale (docs/core/orbit.md): gli oggetti con `placement.map: "orbit"`. Sta in un
 * modulo a sé perché lo usano sia il piazzamento sul sito sia l'orbita.
 */

/** Il nome della mappa orbitale: il valore di `placement.map`, e lo strato che l'interfaccia le dà. */
export const ORBIT = "orbit";

/** Se un oggetto si piazza sulla mappa orbitale. */
export const isOrbital = (data, item) => data.buildings[item]?.placement.map === ORBIT;

/** I posti che si vedono e si usano: quelli delle orbite e quelli dei gruppi aperti. */
export const usableSlots = (orbit) => orbit.slots.filter((slot) => slot.orbit !== undefined || orbit.openGroups.includes(slot.group));

/** Dove si piazza un oggetto: la mappa orbitale per satelliti e componenti, altrimenti il suo strato del sito. */
export const placementLayer = (data, item) => (isOrbital(data, item) ? ORBIT : data.buildings[item].placement.layer);
