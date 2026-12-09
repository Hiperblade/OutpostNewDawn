/**
 * La disposizione dell'albero degli studi (docs/ui/ui.md, "Pannello degli studi"), calcolata dai dati: niente posizioni
 * scritte a mano. Funzione pura: la usano il pannello degli studi e, più avanti, l'editor.
 *
 * - La colonna di uno studio è la sua profondità: 0 senza studi richiesti, altrimenti uno più la più profonda dei suoi
 *   requisiti. Si dispongono solo gli studi `visible`, e le colonne vuote si compattano.
 * - Le righe vengono da un albero: ogni studio sta sotto il suo primo requisito visibile (il padre), gli altri sono
 *   radici. Gli studi senza figli prendono una riga ciascuno, uno dopo l'altro; ogni padre sta a metà altezza fra il
 *   primo e l'ultimo dei suoi figli, quindi la riga può essere frazionaria. Figli e radici seguono l'ordine dei dati.
 * - Ogni studio è collegato a tutti i suoi requisiti visibili.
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
 * @returns {{ nodes: { id: string, column: number, row: number }[], links: { from: string, to: string }[], columns: number, rows: number }}
 *   i nodi per colonna e per riga; `from` è lo studio, `to` il suo requisito; `rows` le righe occupate
 */
export function studyTree(studies, visible)
{
	const shown = new Set(visible);
	const depth = depths(studies);
	const ids = Object.keys(studies).filter((id) => shown.has(id));
	const usedDepths = [...new Set(ids.map((id) => depth[id]))].sort((a, b) => a - b);
	const parentOf = (id) => studies[id].requires.studies.find((required) => shown.has(required));
	const childrenOf = (id) => ids.filter((child) => parentOf(child) === id);

	const rowOf = {};
	let nextRow = 0;
	const place = (id) =>
	{
		const children = childrenOf(id);
		children.forEach(place);
		rowOf[id] = children.length === 0 ? nextRow++ : (rowOf[children[0]] + rowOf[children[children.length - 1]]) / 2;
	};
	ids.filter((id) => parentOf(id) === undefined).forEach(place);

	const nodes = ids
		.map((id) => ({ id, column: usedDepths.indexOf(depth[id]), row: rowOf[id] }))
		.sort((a, b) => a.column - b.column || a.row - b.row);
	const links = ids.flatMap((id) => studies[id].requires.studies.filter((required) => shown.has(required)).map((required) => ({ from: id, to: required })));
	return { nodes, links, columns: usedDepths.length, rows: nextRow };
}
