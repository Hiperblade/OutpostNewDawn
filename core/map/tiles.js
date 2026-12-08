/**
 * Come si indirizza una casella del sito (docs/core/map.md): l'indice negli array per strato e la chiave
 * per insiemi e mappe che mescolano gli strati.
 */

/** L'indice della casella (x, y) negli array del sito (spianatura, caselle rivelate): riga per riga lungo x. */
export const tileIndex = (size, x, y) => x + y * size.x;

/** La chiave della casella (x, y) di uno strato. */
export const tileKey = (layer, x, y) => `${layer}:${x}:${y}`;
