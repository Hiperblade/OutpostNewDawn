/** La misura `happiness`: la felicità della colonia nell'ultimo turno, da 0 a 1 (docs/core/population.md). */

export const defaults = { params: {}, value: 0.5 };

export const kinds = {};

export const measure = (state) => state.population.happiness;
