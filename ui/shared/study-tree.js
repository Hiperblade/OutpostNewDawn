/**
 * La disposizione dell'albero degli studi (docs/ui/ui.md, "Pannello degli studi"), calcolata dai dati: niente posizioni
 * scritte a mano. Funzione pura: la usano il pannello degli studi e, più avanti, l'editor.
 *
 * - La colonna di uno studio è la sua profondità: 0 senza studi richiesti, altrimenti uno più la più profonda dei suoi
 *   requisiti.
 * - Si dispongono solo gli studi `visible`; colonne e righe vuote si compattano. In una colonna gli studi seguono la
 *   riga del loro primo requisito visibile, così i figli stanno vicini al padre; a pari requisito, l'ordine dei dati.
 * - Ogni studio è collegato ai suoi requisiti visibili.
 */

/** La profondità di ogni studio. */
function depths(studies)
{
	const depth = {};
	const of = (id) =>
	{
		if(!(id in depth))
		{
			const required = studies[id].requires.studies;
			depth[id] = required.length === 0 ? 0 : 1 + Math.max(...required.map(of));
		}
		return depth[id];
	};
	Object.keys(studies).forEach(of);
	return depth;
}

/**
 * @param {Record<string, { requires: { studies: string[] } }>} studies gli studi dei dati
 * @param {string[]} visible gli studi da disporre
 * @returns {{ nodes: { id: string, column: number, row: number }[], (per colonna e per riga) links: { from: string, to: string }[], columns: number, rows: number }}
 *   `from` è lo studio, `to` il suo requisito
 */
export function studyTree(studies, visible)
{
	const shown = new Set(visible);
	const depth = depths(studies);
	const ids = Object.keys(studies).filter((id) => shown.has(id));
	const usedDepths = [...new Set(ids.map((id) => depth[id]))].sort((a, b) => a - b);
	const rowOf = {};
	const nodes = [];
	usedDepths.forEach((columnDepth, column) =>
	{
		// La riga del primo requisito visibile: i requisiti stanno nelle colonne prima, già disposte.
		const parentRow = (id) => rowOf[studies[id].requires.studies.find((required) => shown.has(required))] ?? -1;
		ids.filter((id) => depth[id] === columnDepth)
			.map((id, index) => ({ id, index, parent: parentRow(id) }))
			.sort((a, b) => a.parent - b.parent || a.index - b.index)
			.forEach(({ id }, row) =>
			{
				rowOf[id] = row;
				nodes.push({ id, column, row });
			});
	});
	const rows = Math.max(0, ...nodes.map((node) => node.row + 1));
	const links = ids.flatMap((id) => studies[id].requires.studies.filter((required) => shown.has(required)).map((required) => ({ from: id, to: required })));
	return { nodes, links, columns: usedDepths.length, rows };
}
