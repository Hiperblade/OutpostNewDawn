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

/** La missione che segue nella campagna, o null se è l'ultima o non ne fa parte. */
export function nextMission(campaign, mission)
{
	const index = campaign.missions.indexOf(mission);
	return index >= 0 && index + 1 < campaign.missions.length ? campaign.missions[index + 1] : null;
}

/** L'avanzamento con la missione vinta nella campagna. */
export function withMissionWon(progress, campaign, mission)
{
	const won = progress[campaign] ?? [];
	return won.includes(mission) ? progress : { ...progress, [campaign]: [...won, mission] };
}
