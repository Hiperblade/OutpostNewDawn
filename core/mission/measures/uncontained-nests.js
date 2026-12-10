/**
 * La misura `uncontainedNests`: i Nidi alieni conosciuti e non contenuti (GLOSSARY.md, "Nido alieno"). Un Nido è
 * contenuto se sulla sua casella c'è un edificio.
 */

import { knownResources } from "../../map/deposits.js";
import { buildingAt } from "../../map/placement.js";

export const defaults = { params: {}, value: 1 };

export const kinds = {};

export const measure = (state, _params, data) => knownResources(state)
	.filter((resource) => data.resources[resource.type].category === "nest" && !buildingAt(state, data, resource, resource.layer))
	.length;
