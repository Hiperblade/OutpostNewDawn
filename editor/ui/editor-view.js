/**
 * I costruttori di vista dell'editor (docs/editor/editor.md): funzioni pure dalla bozza e dai dati a ciò che le schede
 * mostrano. Le regole vengono dal core (core/editor.js): misure, confronti, esiti, controllo, stati degli studi, pesi.
 */

import {
	MEASURES, COMPARES, OUTCOMES, START_STATES, validateMission, startStatuses, cargoWeights, eventsOf, modifiersOf,
	baseEnvironment, defaultOrbitSlots, sitePreview, validateCampaigns, isSiteOf
} from "../../core/editor.js";
import { TABS, tabOfError } from "../core/missions.js";
import { canUndo, canRedo } from "../core/draft.js";
import { studyTree } from "../../ui/shared/study-tree.js";

/** I valori che un parametro di una misura può prendere, o null se è un numero (`share`). */
function optionsOf(kind, data)
{
	if(Array.isArray(kind))
	{
		return kind;
	}
	if(kind === "share")
	{
		return null;
	}
	if(kind === "buildingCategory")
	{
		return [...new Set(Object.values(data.buildings).map((building) => building.category))];
	}
	return Object.keys(data[kind]);
}

/**
 * Un obiettivo come lo mostra la scheda Tappe: la misura, i suoi parametri (con i valori ammessi e se sono
 * obbligatori), confronto, valore, durata, esito e requisiti.
 */
export function objectiveView(objective, data)
{
	const { defaults, kinds } = MEASURES[objective.measure] ?? { defaults: { params: {} }, kinds: {} };
	const names = [...new Set([...Object.keys(defaults.params), ...Object.keys(kinds)])];
	return {
		measure: objective.measure,
		params: names.map((name) => ({
			name,
			options: optionsOf(kinds[name], data),
			required: defaults.params[name] === null,
			value: objective.params?.[name] ?? null,
			placeholder: defaults.params[name] ?? null
		})),
		compare: objective.compare ?? "atLeast",
		value: objective.value ?? null,
		placeholder: defaults.value ?? null,
		forTurns: objective.forTurns ?? 1,
		outcome: objective.outcome ?? "none",
		showSteps: objective.showSteps ?? false
	};
}

/** Il contenuto di ogni scheda. */
const TAB_VIEWS = {
	general: (mission, data) => {
		const planet = data.planets.planets.find((each) => each.id === mission.planet);
		return {
			id: mission.id, title: mission.title ?? "", presentation: mission.presentation ?? "", turnLimit: mission.turnLimit ?? null,
			planet: mission.planet, site: mission.site,
			planets: data.planets.planets.map((each) => each.id), sites: planet?.sites ?? []
		};
	},
	stages: (mission, data) => ({
		stages: (mission.stages ?? []).map((stage) => ({
			title: stage.title ?? "", text: stage.text ?? "", objectives: (stage.objectives ?? []).map((objective) => objectiveView(objective, data))
		})),
		always: (mission.always ?? []).map((objective) => objectiveView(objective, data))
	}),
	studies: (mission, data) => {
		const statuses = startStatuses(data, mission);
		const tree = studyTree(data.studies, Object.keys(data.studies));
		return {
			...tree,
			nodes: tree.nodes.map((node) => ({ ...node, status: statuses[node.id], chosen: mission.studies?.[node.id] ?? null })),
			excluded: { buildings: mission.excluded?.buildings ?? [], recipes: mission.excluded?.recipes ?? [] },
			buildings: Object.keys(data.buildings),
			recipes: Object.keys(data.recipes)
		};
	},
	events: (mission, data) => {
		const own = mission.missionEvents ?? {};
		return {
			enabled: mission.events !== false,
			standard: Object.keys(data.events).map((id) => ({ id, replaced: id in own })),
			own: Object.entries(own).map(([id, event]) => ({ id, standard: id in data.events, text: JSON.stringify(event, null, "\t") })),
			active: Object.keys(eventsOf(data, mission))
		};
	},
	environment: (mission, data) => {
		const base = baseEnvironment(data, { ...mission, environment: {} });
		return { modifiers: modifiersOf(data).map((modifier) => ({ modifier, base: base[modifier], value: mission.environment?.[modifier] ?? null })) };
	},
	map: (mission, data) => {
		const defaults = defaultOrbitSlots(data, mission.planet);
		return {
			preview: sitePreview(data, mission.site),
			// Solo le orbite con un numero di posti: quelle con posti fissi non si cambiano.
			orbits: Object.keys(defaults).map((orbit) => ({ orbit, base: defaults[orbit], value: mission.orbitSlots?.[orbit] ?? null }))
		};
	},
	cargo: (mission, data) => {
		const cargo = mission.cargo ?? {};
		const weights = cargoWeights(data, cargo);
		return {
			categories: Object.entries(data.cargo).map(([category, { items }]) => ({
				category,
				choosable: (mission.choosableCargo ?? []).includes(category),
				items: Object.keys(items).map((item) => ({ item, amount: cargo[item] ?? 0 })),
				...weights.find((each) => each.category === category)
			}))
		};
	}
};

/** Le schede che hanno bisogno di un sito valido. */
const NEEDS_SITE = ["environment", "map"];

/**
 * La vista dell'editor di una missione: gli errori del controllo del core con la loro scheda, le schede con quanti
 * errori hanno, il contenuto di quella aperta, e cosa si può fare (salvare e provare solo senza errori).
 * @param {{ file: object, past: object[], future: object[] }} draft la bozza
 * @param {string} tab la scheda aperta
 * @param {{ writable: boolean, taken?: string[] }} options se i file si possono scrivere (cartella aperta) e gli id
 *   delle altre missioni, che questa non può prendere
 */
export function missionEditorView(draft, tab, data, { writable, taken = [] })
{
	const mission = draft.file;
	const texts = [...validateMission(mission, data), ...(taken.includes(mission.id) ? [`id: l'id "${mission.id}" è già di un'altra missione`] : [])];
	const errors = texts.map((text) => ({ text, tab: tabOfError(text) }));
	const valid = errors.length === 0;
	const blocked = NEEDS_SITE.includes(tab) && !isSiteOf(data, mission.planet, mission.site);
	return {
		errors,
		tabs: TABS.map((id) => ({ id, selected: id === tab, errors: errors.filter((error) => error.tab === id).length })),
		tab,
		content: blocked ? null : TAB_VIEWS[tab](mission, data),
		canSave: valid && writable,
		canTest: valid,
		canUndo: canUndo(draft),
		canRedo: canRedo(draft),
		measures: Object.keys(MEASURES),
		compares: COMPARES,
		outcomes: OUTCOMES,
		startStates: START_STATES
	};
}

/**
 * La vista dell'editor delle campagne: gli errori del controllo del core, ogni campagna con le sue missioni (titolo
 * dal file) e quelle dell'elenco che si possono aggiungere, le immagini dei pianeti.
 * @param {{ file: object[] }} draft la bozza delle campagne
 * @param {{ index: string[], missions: object }} library i file
 */
export function campaignsEditorView(draft, library, data, { writable })
{
	const errors = validateCampaigns(draft.file, library.index, data);
	const titleOf = (id) => library.missions[id]?.title || id;
	return {
		errors: errors.map((text) => ({ text })),
		campaigns: draft.file.map((campaign) => ({
			id: campaign.id,
			title: campaign.title ?? "",
			presentation: campaign.presentation ?? "",
			image: campaign.image ?? null,
			missions: campaign.missions.map((id) => ({ id, title: titleOf(id) })),
			addable: library.index.filter((id) => !campaign.missions.includes(id)).map((id) => ({ id, title: titleOf(id) }))
		})),
		images: data.planets.planets.map((planet) => ({ id: planet.id, image: planet.image })),
		canSave: errors.length === 0 && writable,
		canUndo: canUndo(draft),
		canRedo: canRedo(draft)
	};
}
