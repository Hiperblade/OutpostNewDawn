/**
 * Le missioni e le campagne (docs/ui/ui.md, "Menù iniziale"): le schede con l'immagine del pianeta, il titolo, il
 * luogo, il numero di tappe, il limite di turni e la presentazione, con Avvia. Nelle campagne le missioni chiuse hanno
 * il lucchetto e quelle vinte il segno di spunta.
 */

import { element, group, button } from "../shared/dom.js";
import { campaignMission } from "../../core/game/game.js";
import { missionCard, campaignsView } from "./start-views.js";
import { planetImage } from "../shared/images.js";

/** La scheda di una missione; `start` è null se la missione è chiusa. */
function card(view, getText, start, mark = "")
{
	const details = [
		getText("missionPlace", { planet: view.planet, site: view.site }),
		getText("missionStages", { count: view.stages }),
		view.turnLimit ? getText("missionTurnLimit", { turns: view.turnLimit }) : getText("missionNoTurnLimit")
	].join(" · ");
	const go = button("start-button", getText(start ? "missionStart" : "missionLocked"), start ?? (() => {}), !start);
	return group(`mission-card${start ? "" : " locked"}`, [
		Object.assign(element("img", "planet-image"), { src: planetImage(view.image), alt: "" }),
		group("mission-info", [
			element("div", "card-title", `${mark}${view.title}`),
			element("div", "start-hint", details),
			element("div", "mission-text", view.presentation),
			go
		])
	]);
}

/**
 * @param {HTMLElement} parent
 * @param {{ data: object, getText: Function, mode: "missions" | "campaigns", missions: Record<string, object>,
 *   missionIds: string[], campaigns: object[], progress: object, onBack: () => void,
 *   onStart: (mission: object) => void }} context
 */
export function mount(parent, { data, getText, mode, missions, missionIds, campaigns, progress, onBack, onStart })
{
	const screen = element("div", "start-screen missions-screen");
	const back = button("start-button", getText("startBack"), onBack);
	const content = mode === "missions"
		? missionIds.map((id) => card(missionCard(data, missions[id]), getText, () => onStart(missions[id])))
		: campaignsView(data, campaigns, missions, progress).map((campaign) => group("campaign", [
			group("campaign-header", [
				...(campaign.image ? [Object.assign(element("img", "campaign-image"), { src: planetImage(campaign.image), alt: "" })] : []),
				group("", [element("h3", "card-title", campaign.title), element("div", "mission-text", campaign.presentation)])
			]),
			...campaign.missions.map((view) => card(view, getText,
				view.open ? () => onStart(campaignMission(missions[view.id], campaign.id)) : null,
				view.won ? "✔ " : view.open ? "" : "🔒 "))
		]));
	screen.append(element("h2", "start-title", getText(mode === "missions" ? "menuMissions" : "menuCampaigns")), group("mission-list", content), group("start-row start-nav", [back]));
	parent.append(screen);
	return { unmount: () => screen.remove() };
}
