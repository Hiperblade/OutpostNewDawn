/**
 * La partita libera (docs/ui/ui.md, "Partita libera"), nei primi due passi: 1) pianeta e sito, con i modificatori
 * ambientali, la minimappa e le statistiche; 2) obiettivi finali e l'interruttore unico degli eventi. Il terzo passo è
 * la schermata del Carico. Indietro si può sempre; a lato il riepilogo delle scelte.
 */

import { element, bar, group, button } from "../shared/dom.js";
import { freeGameMission, sitePreview } from "../../core/game/game.js";
import { freeGameView, initialChoices, randomSite, FREE_GAME_STEPS } from "./start-views.js";
import { minimap } from "../shared/minimap.js";

/** Il passo Pianeta e sito. */
function siteStep(view, data, getText, choose)
{
	const planets = view.planets.map((planet) =>
	{
		const card = group(`planet-card${planet.selected ? " selected" : ""}`, [
			Object.assign(element("img", "planet-image"), { src: `images/planets/${planet.image}`, alt: "" }),
			element("div", "card-title", getText("planetTitle", { planet: planet.id, type: planet.type })),
			...planet.environment.map(({ key, value }) => group("modifier", [
				element("span", "modifier-name", getText(`environment.${key}`)),
				bar(value / 100, "modifier-fill")
			]))
		]);
		card.addEventListener("click", () => choose({ planet: planet.id, site: null }));
		return card;
	});
	const sites = view.sites.map((site) =>
	{
		const card = group(`site-card${site.selected ? " selected" : ""}`, [
			Object.assign(element("img", "site-photo"), { src: `images/planets/sites/${site.photo}`, alt: "" }),
			element("div", "card-title", getText(site.id))
		]);
		card.addEventListener("click", () => choose({ site: site.id }));
		return card;
	});
	const preview = view.preview ? group("site-preview", [
		minimap(view.preview, data),
		group("site-stats", [
			element("div", "card-title", getText("freeGameTerrain")),
			...Object.entries(view.preview.terrain).map(([leveling, count]) => element("div", "", getText("freeGameCount", { name: leveling, count }))),
			element("div", "card-title", getText("freeGameResources")),
			...Object.entries(view.preview.resourceCounts).map(([type, count]) => element("div", "", getText("freeGameCount", { name: type, count })))
		])
	]) : element("div", "start-hint", getText(view.sites.length ? "freeGameChooseSite" : "freeGameChoosePlanet"));
	return [
		group("start-row", [button("start-button", getText("freeGameRandom"), () => choose(randomSite(data, Math.random)))]),
		group("planet-list", planets),
		group("site-list", sites),
		preview
	];
}

/** Il passo Obiettivi ed eventi. */
function objectivesStep(view, getText, choose, choices)
{
	const check = (label, description, checked, action) =>
	{
		const input = Object.assign(element("input"), { type: "checkbox", checked });
		input.addEventListener("change", action);
		const row = element("label", "start-check");
		row.append(input, group("", [element("div", "card-title", label), element("div", "start-hint", description)]));
		return row;
	};
	const toggled = (id) => (choices.objectives.includes(id) ? choices.objectives.filter((each) => each !== id) : [...choices.objectives, id]);
	return [
		element("div", "start-hint", getText("freeGameObjectivesHint")),
		...view.objectives.map(({ id, selected }) => check(getText(id), getText(`${id}.description`), selected, () => choose({ objectives: toggled(id) }))),
		check(getText("freeGameEvents"), getText("freeGameEventsHint"), view.events, () => choose({ events: !choices.events }))
	];
}

/**
 * @param {HTMLElement} parent
 * @param {{ data: object, getText: Function, choices?: object, onBack: () => void,
 *   onCargo: (mission: object, choices: object) => void }} context `choices`: le scelte da riprendere, tornando dal Carico
 */
export function mount(parent, { data, getText, choices: startingChoices = null, onBack, onCargo })
{
	const screen = element("div", "start-screen free-game-screen");
	parent.append(screen);
	let choices = startingChoices ?? initialChoices();
	/** L'anteprima dell'ultimo sito scelto: generarla costa, e la schermata si ridisegna a ogni scelta. */
	let lastPreview = { site: null, preview: null };
	const previewOf = (siteData, site) =>
	{
		if(lastPreview.site !== site)
		{
			lastPreview = { site, preview: sitePreview(siteData, site) };
		}
		return lastPreview.preview;
	};
	const choose = (changes) =>
	{
		choices = { ...choices, ...changes };
		refresh();
	};
	const back = () => (choices.step === FREE_GAME_STEPS[0] ? onBack() : choose({ step: FREE_GAME_STEPS[FREE_GAME_STEPS.indexOf(choices.step) - 1] }));
	const next = () => (choices.step === "objectives"
		? onCargo(freeGameMission(data, choices), choices)
		: choose({ step: FREE_GAME_STEPS[FREE_GAME_STEPS.indexOf(choices.step) + 1] }));

	function refresh()
	{
		const view = freeGameView(data, choices, previewOf);
		const { summary } = view;
		const forward = button("start-button", getText(view.step === "objectives" ? "freeGameToCargo" : "freeGameNext"), next, !view.canGoOn);
		screen.replaceChildren(
			element("h2", "start-title", getText(`freeGameStep.${view.step}`, { index: FREE_GAME_STEPS.indexOf(view.step) + 1, count: FREE_GAME_STEPS.length })),
			group("start-body", [
				group("start-main", view.step === "site" ? siteStep(view, data, getText, choose) : objectivesStep(view, getText, choose, choices)),
				group("start-side", [
					element("div", "card-title", getText("freeGameSummary")),
					element("div", "", summary.planet ? getText("planetTitle", { planet: summary.planet, type: view.planets.find((each) => each.id === summary.planet).type }) : getText("freeGameNone")),
					element("div", "", summary.site ? getText(summary.site) : getText("freeGameNone")),
					element("div", "", summary.objectives.length ? summary.objectives.map((id) => getText(id)).join(", ") : getText("freeGameNoObjectives")),
					element("div", "", getText(summary.events ? "freeGameEventsOn" : "freeGameEventsOff"))
				])
			]),
			group("start-row start-nav", [button("start-button", getText("startBack"), back), forward])
		);
	}

	refresh();
	return { unmount: () => screen.remove() };
}
