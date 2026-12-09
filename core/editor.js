/**
 * La porta dell'editor sul core (docs/editor/editor.md, ADR 0004): l'editor importa dal core solo questo modulo e il
 * caricamento dei dati. Qui stanno le regole che l'editor usa invece di copiarle: misure, confronti ed esiti degli
 * obiettivi, il controllo delle missioni e delle campagne, gli stati di partenza degli studi, i pesi del carico, il sito.
 */

export { MEASURES, COMPARES } from "./mission/measures/index.js";
export { OUTCOMES, withDefaults, validateMission } from "./mission/mission.js";
export { validateCampaigns } from "./mission/campaign.js";
export { START_STATES, startStatuses } from "./research/research.js";
export { cargoOptions, cargoWeights } from "./cargo/cargo.js";
export { eventsOf } from "./events/events.js";
export { sitePreview, LAYERS, OK } from "./game/game.js";
