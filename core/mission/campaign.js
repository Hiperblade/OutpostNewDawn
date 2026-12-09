/**
 * Le campagne (GLOSSARY.md, "Campagna"): una sequenza di missioni. La prima è aperta; ogni altra si apre vincendo la
 * precedente dalla campagna. L'avanzamento `{ <campagna>: [missioni vinte] }` si salva a parte (core/save).
 * Una campagna è `{ id, title, presentation, image, missions: [id della missione] }`; `image` è l'id di un pianeta.
 */

/** L'id di una campagna: lettere e cifre, come `firstSteps`. */
const CAMPAIGN_ID = /^[A-Za-z][A-Za-z0-9]*$/;

/**
 * Il controllo delle campagne (lo usa l'editor): l'elenco degli errori "<dove>: <problema>", vuoto se va tutto bene.
 * Ogni campagna ha un id unico, un titolo, una presentazione e un'immagine facoltative, e missioni dell'elenco
 * `missions`, nessuna ripetuta.
 */
export function validateCampaigns(campaigns, missions, data)
{
	const errors = [];
	const report = (where, problem) => errors.push(`${where}: ${problem}`);
	campaigns.forEach((campaign, index) =>
	{
		const where = `campaigns.${index}`;
		if(typeof campaign.id !== "string" || !CAMPAIGN_ID.test(campaign.id))
		{
			report(where, `"${campaign.id}" non è un id: lettere e cifre`);
		}
		else if(campaigns.findIndex((each) => each.id === campaign.id) !== index)
		{
			report(where, `l'id "${campaign.id}" è già di un'altra campagna`);
		}
		if(typeof campaign.title !== "string" || campaign.title === "")
		{
			report(where, "una campagna ha un titolo");
		}
		if(campaign.presentation !== undefined && typeof campaign.presentation !== "string")
		{
			report(where, "la presentazione è un testo");
		}
		if(campaign.image !== undefined && !data.planets.planets.some((planet) => planet.id === campaign.image))
		{
			report(where, `l'immagine "${campaign.image}" non è di un pianeta`);
		}
		const list = Array.isArray(campaign.missions) ? campaign.missions : [];
		if(list.length === 0)
		{
			report(where, "una campagna ha almeno una missione");
		}
		list.filter((mission) => !missions.includes(mission)).forEach((mission) => report(where, `la missione "${mission}" non è nell'elenco`));
		list.filter((mission, i) => list.indexOf(mission) !== i).forEach((mission) => report(where, `la missione "${mission}" è ripetuta`));
	});
	return errors;
}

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
