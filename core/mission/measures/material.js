/** La misura `material`: la quantità di un materiale nelle scorte. */

export const defaults = { params: { material: null }, value: 100 };

export const kinds = { material: "materials" };

/** Ciò che serve per arrivare alla misura, per i requisiti. */
export const needs = ({ material }) => ({ material });

export const measure = (state, { material }) => state.stock[material] ?? 0;
