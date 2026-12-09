/**
 * Le campagne (GLOSSARY.md, "Campagna"): una sequenza di missioni. La prima è aperta; ogni altra si apre vincendo la
 * precedente dalla campagna. L'avanzamento `{ <campagna>: [missioni vinte] }` si salva a parte (core/save).
 * Una campagna è `{ id, missions: [id della missione] }`.
 */

/** Le missioni della campagna con il loro stato: { mission, won, open }. */
export function campaignStatus(campaign, progress)
{
	const won = progress[campaign.id] ?? [];
	return campaign.missions.map((mission, index) => ({
		mission,
		won: won.includes(mission),
		open: index === 0 || won.includes(campaign.missions[index - 1])
	}));
}

/**
 * L'id della missione che segue nella sua campagna fra `campaigns`, o null se è l'ultima, se la missione non viene da
 * una campagna o se la campagna non c'è.
 */
export function nextMission(campaigns, { id, campaign })
{
	const missions = campaigns.find((each) => each.id === campaign)?.missions ?? [];
	const index = missions.indexOf(id);
	return index >= 0 && index + 1 < missions.length ? missions[index + 1] : null;
}

/** La missione avviata dalla campagna: si porta dietro l'id della campagna. */
export const campaignMission = (mission, campaign) => ({ ...mission, campaign });

/** L'avanzamento con la missione vinta nella campagna. */
export function withMissionWon(progress, campaign, mission)
{
	const won = progress[campaign] ?? [];
	return won.includes(mission) ? progress : { ...progress, [campaign]: [...won, mission] };
}
