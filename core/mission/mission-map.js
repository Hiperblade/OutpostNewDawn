/**
 * La mappa della missione (docs/core/mission.md, "Mappa della missione"): le risorse e i punti di interesse che
 * l'autore piazza sul sito, sopra quelli generati dal seme. Una risorsa della missione ha tipo, casella e `known`
 * (conosciuta fin dall'inizio); lo strato è quello del tipo. Un punto di interesse ha casella e, facoltativi, aspetto,
 * nome, testo e contenuto `{ materials, studies }`. Su ogni casella sta una sola risorsa, in tutti gli strati: quella
 * della missione toglie quella generata.
 */

/** Le categorie di risorse che la missione piazza come risorse; i punti di interesse hanno il loro elenco. */
export const PLACEABLE_CATEGORIES = ["deposit", "fumarole", "nest", "special"];

const sizeOf = (data, mission) => data.sites[mission.site]?.size ?? data.rules.siteSize;
const tileKey = ({ x, y }) => `${x}:${y}`;

/**
 * Controlla la mappa della missione; i problemi vanno a `report(where, problem)`.
 */
export function checkMissionMap(mission, data, report)
{
	const size = sizeOf(data, mission);
	const used = new Set();
	const checkTile = (where, tile) =>
	{
		if(!(Number.isInteger(tile.x) && Number.isInteger(tile.y) && tile.x >= 0 && tile.y >= 0 && tile.x < size.x && tile.y < size.y))
		{
			report(where, `la casella (${tile.x}, ${tile.y}) non è nel sito`);
		}
		else if(used.has(tileKey(tile)))
		{
			report(where, `la casella (${tile.x}, ${tile.y}) ha già una risorsa della missione`);
		}
		used.add(tileKey(tile));
	};
	(mission.siteResources ?? []).forEach((resource, index) =>
	{
		const where = `siteResources.${index}`;
		const type = data.resources[resource.type];
		if(!type)
		{
			report(where, `la risorsa "${resource.type}" non esiste`);
			return;
		}
		if(!PLACEABLE_CATEGORIES.includes(type.category))
		{
			report(where, `"${resource.type}" non si piazza sul sito`);
			return;
		}
		checkTile(where, resource);
		if(resource.known !== undefined && typeof resource.known !== "boolean")
		{
			report(where, "known è vero o falso");
		}
	});
	const aspects = data.resources.pointOfInterest.aspects;
	(mission.pointsOfInterest ?? []).forEach((point, index) =>
	{
		const where = `pointsOfInterest.${index}`;
		checkTile(where, point);
		if(point.aspect !== undefined && !(point.aspect in aspects))
		{
			report(where, `l'aspetto "${point.aspect}" non esiste`);
		}
		for(const field of ["name", "text"])
		{
			if(point[field] !== undefined && typeof point[field] !== "string")
			{
				report(where, `${field} è un testo`);
			}
		}
		const { materials = {}, studies = [] } = point.content ?? {};
		if(typeof materials !== "object" || Array.isArray(materials))
		{
			report(where, "i materiali del contenuto sono { materiale: quantità }");
		}
		if(!Array.isArray(studies))
		{
			report(where, "gli studi del contenuto sono un elenco");
		}
		for(const [material, amount] of Object.entries(typeof materials === "object" && !Array.isArray(materials) ? materials : {}))
		{
			if(!(material in data.materials))
			{
				report(where, `il materiale "${material}" non esiste`);
			}
			else if(!(Number.isInteger(amount) && amount >= 0))
			{
				report(where, `${amount} non è una quantità`);
			}
		}
		(Array.isArray(studies) ? studies : []).filter((study) => !(study in data.studies))
			.forEach((study) => report(where, `lo studio "${study}" non esiste`));
	});
}

/**
 * Le risorse del sito con quelle della missione: le generate sulle caselle della missione se ne vanno.
 * @param {{ type, layer, x, y }[]} resources le risorse generate
 * @returns {{ type, layer, x, y, known?, aspect?, name?, text?, content? }[]}
 */
export function placeMissionMap(resources, mission, data)
{
	const placed = [
		...(mission.siteResources ?? []).map(({ type, x, y, known }) => ({ type, layer: data.resources[type].layer, x, y, ...(known ? { known } : {}) })),
		...(mission.pointsOfInterest ?? []).map(({ x, y, ...details }) => ({ type: "pointOfInterest", layer: data.resources.pointOfInterest.layer, x, y, ...details }))
	];
	const taken = new Set(placed.map(tileKey));
	return [...resources.filter((resource) => !taken.has(tileKey(resource))), ...placed];
}
