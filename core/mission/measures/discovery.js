/** La misura `discovery`: 1 se la colonia ha fatto la scoperta, altrimenti 0. */

export const defaults = { params: { discovery: null }, value: 1 };

export const kinds = { discovery: "discoveries" };

export const measure = (state, { discovery }) => (state.discoveries.includes(discovery) ? 1 : 0);
