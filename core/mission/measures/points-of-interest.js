/** La misura `pointsOfInterest`: i punti di interesse esplorati. */

export const defaults = { params: {}, value: 1 };

export const kinds = {};

export const measure = (state) => state.site.explored.length;
