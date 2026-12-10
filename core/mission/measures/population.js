/** La misura `population`: tutte le persone, i coloni, i nati o i cloni. */

import { census } from "../../population/census.js";

export const defaults = { params: { who: "all" }, value: 100 };

export const kinds = { who: ["all", "colonists", "born", "clones"] };

export function measure(state, { who }, data)
{
	const counts = census(state, data);
	return { all: counts.people, colonists: counts.colonists, born: counts.born, clones: counts.clones }[who];
}
