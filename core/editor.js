/**
 * La porta dell'editor sul core (docs/editor/editor.md, ADR 0004): l'editor importa dal core solo questo modulo e il
 * caricamento dei dati. Qui stanno le regole che l'editor usa invece di copiarle: misure, confronti ed esiti degli
 * obiettivi, il controllo delle missioni e delle campagne, gli stati di partenza degli studi, il Carico (pesi, voci con
 * le regole della missione, proposta), il sito e le categorie di risorse che la missione ci piazza.
 */

export { MEASURES, COMPARES } from "./mission/measures/index.js";
export { OUTCOMES, validateMission, isSiteOf } from "./mission/mission.js";
export { validateCampaigns } from "./mission/campaign.js";
export { START_STATES, startStatuses } from "./research/research.js";
export { cargoWeights, cargoOptions, defaultCargo, withCargoRules } from "./cargo/cargo.js";
export { PLACEABLE_CATEGORIES } from "./mission/mission-map.js";
export { eventsOf } from "./events/events.js";
export { modifiersOf, baseEnvironment } from "./events/environment.js";
export { defaultOrbitSlots } from "./orbit/orbit.js";
export { sitePreview, OK } from "./game/game.js";
