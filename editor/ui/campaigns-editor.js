/**
 * L'editor delle campagne (docs/editor/editor.md, "Campagne"): titolo, presentazione, immagine (quella di un pianeta) e
 * missioni dell'elenco, riordinate trascinando. Ogni modifica è `change({ path, value })` sulla bozza delle campagne.
 */

import { element, button, sortable } from "../../ui/shared/dom.js";
import { planetImage } from "../../ui/shared/images.js";
import { textField, selectField, section } from "./fields.js";
import { newCampaign } from "../core/missions.js";

/**
 * @param {object} view campaignsEditorView
 * @param {{ campaigns: object[], getText: Function, change: Function }} context `campaigns` il file in modifica
 */
export function campaignsContent(view, { campaigns, getText, change })
{
	const imageOf = (id) => view.images.find((each) => each.id === id)?.image;
	const boxes = view.campaigns.map((campaign, index) =>
	{
		const set = (field) => (value) => change({ path: [index, field], value: value === "" || value === null ? undefined : value });
		const setMissions = (missions) => change({ path: [index, "missions"], value: missions });
		const ids = campaign.missions.map((mission) => mission.id);
		const rows = campaign.missions.map((mission) =>
		{
			const row = element("div", "row draggable", mission.title);
			row.append(button("", getText("editorRemove"), () => setMissions(ids.filter((id) => id !== mission.id))));
			return row;
		});
		sortable(rows, ids, setMissions);
		const preview = element("img", "campaign-image");
		if(campaign.image)
		{
			preview.src = `../${planetImage(imageOf(campaign.image))}`;
		}
		return section(campaign.title || campaign.id, [
			textField(getText("editorCampaignId"), campaign.id, set("id")),
			textField(getText("editorCampaignTitle"), campaign.title, set("title")),
			textField(getText("editorPresentation"), campaign.presentation, set("presentation"), { multiline: true }),
			selectField(getText("editorCampaignImage"), view.images.map(({ id }) => ({ value: id, text: getText(id) })), campaign.image, set("image"), { empty: "—" }),
			preview,
			element("div", "subtitle", getText("editorCampaignMissions")),
			...rows,
			selectField(getText("editorAddMission"), campaign.addable.map(({ id, title }) => ({ value: id, text: title })), null,
				(id) => id && setMissions([...ids, id]), { empty: "—" }),
			button("", getText("editorRemove"), () => change({ path: [], value: campaigns.filter((_, i) => i !== index) }))
		], "campaign");
	});
	return [
		...boxes,
		button("", getText("editorNewCampaign"), () => change({ path: [], value: [...campaigns, newCampaign(campaigns)] }))
	];
}
