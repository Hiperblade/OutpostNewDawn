/** La misura `study`: 1 se lo studio è completato, altrimenti 0. */

export const defaults = { params: { study: null }, value: 1 };

export const kinds = { study: "studies" };

/** Ciò che serve per arrivare alla misura, per i requisiti. */
export const needs = ({ study }) => ({ study });

export const measure = (state, { study }) => (state.studies.completed.includes(study) ? 1 : 0);
