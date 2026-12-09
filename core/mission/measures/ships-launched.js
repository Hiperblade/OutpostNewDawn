/** La misura `shipsLaunched`: le navicelle lanciate; il contatore cresce con il lancio della navicella. */

export const defaults = { params: {}, value: 1 };

export const kinds = {};

export const measure = (state) => state.outcome.shipsLaunched;
