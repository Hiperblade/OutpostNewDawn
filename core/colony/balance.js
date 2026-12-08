/**
 * I bilanci dei materiali e degli spazi per il Report (docs/ui/reports.md, sezioni Materiali e Spazi),
 * dal turno previsto: lo stato alla fine del turno e il suo resoconto.
 */

import { capacity, spaceOf, SPACES } from "./stock.js";

/** Le categorie che hanno una sezione loro, non quella dei Materiali: energia, robot, satelliti. */
const OWN_SECTIONS = ["energy", "robot", "satellite"];

/**
 * Quanto di un materiale producono e consumano gli edifici e i cantieri nel turno, con l'elenco di chi lo fa.
 * @param {Record<number, object>} work il lavoro del turno, `report.work`
 * @returns {{ production: number, consumption: number, producers: { id, item, amount }[], consumers: { id, item, amount }[] }}
 */
export function movements(state, work, material)
{
	const entries = (side) => state.buildings
		.filter((building) => work[building.id]?.[side][material] > 0)
		.map((building) => ({ id: building.id, item: building.building, amount: work[building.id][side][material] }));
	const sum = (list) => list.reduce((total, entry) => total + entry.amount, 0);
	const producers = entries("production");
	const consumers = entries("consumption");
	return { production: sum(producers), consumption: sum(consumers), producers, consumers };
}

/**
 * Una riga per materiale conservato, senza energia, robot e satelliti: solo quelli che ci sono, si muovono nel
 * turno o hanno una scorta interna. La capacità di un materiale che sta in uno spazio è quella dello spazio.
 * @returns {{ material, space, production, consumption, stock, capacity, lost, producers, consumers }[]}
 */
export function materialBalance(state, data, report)
{
	const lost = report.facts.find((fact) => fact.type === "materialsLost")?.materials ?? {};
	return Object.entries(data.materials)
		.filter(([, entry]) => !entry.flow && !OWN_SECTIONS.includes(entry.category))
		.map(([material]) =>
		{
			const { production, consumption, producers, consumers } = movements(state, report.work ?? {}, material);
			const space = spaceOf(data, material);
			return {
				material,
				space,
				production,
				consumption,
				stock: state.stock[material] ?? 0,
				capacity: capacity(state, data, space ?? material),
				lost: lost[material] ?? 0,
				producers,
				consumers
			};
		})
		// Un materiale che non c'è e non si muove compare se ha una scorta interna sua: gli spazi hanno la loro sezione.
		.filter((row) => row.stock > 0 || row.production > 0 || row.consumption > 0 || (!row.space && row.capacity > 0));
}

/**
 * Gli spazi alla fine del turno, ciascuno con occupato, capacità e contenuto; gli scarti prodotti e smaltiti nel turno.
 * @returns {{ spaces: { space, used, capacity, contents: { material, amount }[] }[], waste: { produced, disposed } }}
 */
export function spaceUsage(state, data, report)
{
	const spaces = SPACES.map((space) =>
	{
		const contents = Object.keys(data.materials)
			.filter((material) => spaceOf(data, material) === space && state.stock[material] > 0)
			.map((material) => ({ material, amount: state.stock[material] }));
		return {
			space,
			used: contents.reduce((total, entry) => total + entry.amount, 0),
			capacity: capacity(state, data, space),
			contents
		};
	});
	const wastes = Object.keys(data.materials).filter((material) => data.materials[material].category === "waste")
		.map((material) => movements(state, report.work ?? {}, material));
	return {
		spaces,
		waste: {
			produced: wastes.reduce((total, each) => total + each.production, 0),
			disposed: wastes.reduce((total, each) => total + each.consumption, 0)
		}
	};
}
