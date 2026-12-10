/**
 * Le viste delle schermate d'inizio (docs/ui/ui.md, "Menù iniziale", "Partita libera", "Carico"): funzioni pure dai
 * dati e dalle scelte a ciò che le schermate mostrano. I conti (pesi, controllo del carico, anteprima del sito, stato
 * delle campagne) li fa il core.
 */

import { sitePreview, cargoOptions, cargoWeights, checkCargo, canStepCargo, campaignStatus, OK } from "../../core/game/game.js";

/** I passi della partita libera, in ordine. */
export const FREE_GAME_STEPS = ["site", "objectives", "cargo"];

/** Le scelte di partenza della partita libera: niente scelto, eventi accesi. */
export const initialChoices = () => ({ step: "site", planet: null, site: null, objectives: [], events: true });

/**
 * La partita libera ai primi due passi: i pianeti con i modificatori ambientali del loro tipo (da 0 a 100, 50 normale),
 * i siti del pianeta scelto, il riepilogo del sito scelto, le preimpostazioni degli obiettivi finali e l'interruttore
 * degli eventi. Il terzo passo è il Carico. `preview` dà l'anteprima di un sito (la schermata la tiene da parte).
 */
export function freeGameView(data, choices, preview = sitePreview)
{
	const planets = data.planets.planets.map(({ id, type, image, sites }) => ({
		id,
		type,
		image,
		sites: sites.length,
		environment: Object.entries(data.planets.planetTypes[type].environment).map(([key, value]) => ({ key, value })),
		selected: id === choices.planet
	}));
	const planet = data.planets.planets.find(({ id }) => id === choices.planet);
	return {
		step: choices.step,
		planets,
		sites: planet ? planet.sites.map((id) => ({ id, photo: data.sites[id].photo, selected: id === choices.site })) : [],
		siteSummary: choices.site ? summaryOf(preview(data, choices.site)) : null,
		objectives: Object.keys(data.objectives).map((id) => ({ id, selected: choices.objectives.includes(id) })),
		events: choices.events,
		summary: { planet: choices.planet, site: choices.site, objectives: choices.objectives, events: choices.events },
		canGoOn: choices.step === "site" ? Boolean(choices.site) : true
	};
}

/**
 * Il riepilogo di un sito nella partita libera: il terreno della superficie in percentuale, arrotondata all'intero, e
 * quante vene di metallo ci sono in superficie.
 */
function summaryOf({ terrain, resourceCounts })
{
	const total = Object.values(terrain).reduce((sum, count) => sum + count, 0);
	return {
		terrain: Object.entries(terrain).map(([leveling, count]) => ({ leveling, percent: Math.round(count * 100 / total) })),
		metalVeins: resourceCounts.metal ?? 0
	};
}

/** Pianeta e sito a caso, con `random` in [0, 1). */
export function randomSite(data, random)
{
	const planets = data.planets.planets;
	const planet = planets[Math.floor(random() * planets.length)];
	return { planet: planet.id, site: planet.sites[Math.floor(random() * planet.sites.length)] };
}

/** La scheda di una missione: immagine del pianeta, titolo, luogo, tappe, limite di turni, presentazione. */
export function missionCard(data, mission)
{
	const planet = data.planets.planets.find(({ id }) => id === mission.planet);
	return {
		id: mission.id,
		title: mission.title ?? mission.id,
		image: planet.image,
		planet: mission.planet,
		site: mission.site,
		stages: (mission.stages ?? []).length,
		turnLimit: mission.turnLimit ?? null,
		presentation: mission.presentation ?? ""
	};
}

/**
 * Le campagne con presentazione e immagine (quella del loro pianeta, o null) e le schede delle loro missioni, aperte o
 * chiuse dal lucchetto, e quelle già vinte.
 */
export function campaignsView(data, campaigns, missions, progress)
{
	return campaigns.map((campaign) => ({
		id: campaign.id,
		title: campaign.title ?? campaign.id,
		presentation: campaign.presentation ?? "",
		image: data.planets.planets.find((planet) => planet.id === campaign.image)?.image ?? null,
		missions: campaignStatus(campaign, progress).map(({ mission, won, open }) => ({ ...missionCard(data, missions[mission]), won, open }))
	}));
}

/**
 * Il Carico: per categoria il peso usato sul massimo e le voci con la quantità e se + e − si possono premere. `problem` è il motivo per cui il carico non va (checkCargo), o null.
 */
export function cargoView(data, mission, cargo)
{
	const weights = cargoWeights(data, cargo);
	const check = checkCargo(data, mission, cargo);
	return {
		categories: cargoOptions(data, mission).map(({ category, maxWeight, choosable, items }) =>
		{
			const { used } = weights.find((each) => each.category === category);
			return {
				category,
				used,
				max: maxWeight,
				choosable,
				items: items.map(({ item, weight }) => ({
					item,
					amount: cargo[item] ?? 0,
					weight,
					canAdd: canStepCargo(data, mission, cargo, item, 1),
					canRemove: canStepCargo(data, mission, cargo, item, -1)
				}))
			};
		}),
		problem: check === OK ? null : check
	};
}
