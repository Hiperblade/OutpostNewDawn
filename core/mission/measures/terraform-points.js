/** La misura `terraformPoints`: i punti di terraformazione prodotti dall'inizio della partita. */

export const defaults = { params: {}, value: 300 };

export const kinds = {};

/** Ciò che serve per arrivare alla misura, per i requisiti: chi produce punti di terraformazione. */
export const needs = () => ({ material: "terraformPoint" });

export const measure = (state) => state.outcome.terraformPoints;
