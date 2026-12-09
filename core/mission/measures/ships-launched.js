/** La misura `shipsLaunched`: le navicelle lanciate; il contatore cresce con il lancio della navicella. */

export const defaults = { params: {}, value: 1 };

export const kinds = {};

export const measure = (state) => state.outcome.shipsLaunched;

/** Per i requisiti dell'obiettivo: lo Spazioporto, che produce i componenti e apre lo Scalo orbitale. */
export const needs = () => ({ building: "spacePort" });
