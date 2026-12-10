/**
 * Le scorte della colonia (docs/core/colony.md): materiali e robot in magazzino, in `state.stock`.
 * Ogni materiale sta in uno spazio (Magazzino, Rimesse, Aree di Stoccaggio) o nella scorta interna degli edifici;
 * l'energia sta nei Condensatori. Il limite della capacità vale alla chiusura del turno.
 */

/** Aggiunge i materiali alle scorte. */
export function addStock(state, materials)
{
	for(const [material, amount] of Object.entries(materials))
	{
		state.stock[material] = (state.stock[material] ?? 0) + amount;
	}
}

/** Toglie i materiali dalle scorte: chi chiama ha già controllato con missingMaterials che ci siano. */
export function removeStock(state, materials)
{
	for(const [material, amount] of Object.entries(materials))
	{
		state.stock[material] -= amount;
	}
}

/** I materiali di `cost` che mancano in `stock`, con la quantità mancante; vuoto se c'è tutto. */
export function missingMaterials(stock, cost)
{
	return Object.fromEntries(Object.entries(cost)
		.map(([material, amount]) => [material, amount - (stock[material] ?? 0)])
		.filter(([, lack]) => lack > 0));
}

/** Gli spazi dove stanno i materiali che hanno `space`: Magazzino, Rimesse, Aree di Stoccaggio. */
export const SPACES = ["storage", "garage", "radioactive"];

/** Lo spazio dove sta un materiale, o null se usa la scorta interna. */
export const spaceOf = (data, material) => data.materials[material]?.space ?? null;

/** Dove si conserva un materiale: il suo spazio, o la sua scorta interna (che ha il nome del materiale). */
const storageOf = (data, material) => spaceOf(data, material) ?? material;

/**
 * La capacità di uno spazio, o della scorta interna di un materiale che non sta in uno spazio: la somma di
 * `operation.capacity` degli edifici completati, anche se fermi o spenti.
 * @param {string} storage uno spazio o un materiale
 */
export function capacity(state, data, storage)
{
	return state.buildings
		.filter((building) => !building.construction)
		.reduce((total, building) => total + (data.buildings[building.building].operation?.capacity?.[storage] ?? 0), 0);
}

/** Lo spazio libero adesso in ogni spazio: la capacità meno tutto ciò che vi sta, anche prodotto nel turno. */
export function freeSpaces(state, data)
{
	return Object.fromEntries(SPACES.map((space) => [space, capacity(state, data, space)
		- Object.keys(state.stock).filter((material) => spaceOf(data, material) === space).reduce((total, material) => total + state.stock[material], 0)]));
}

/**
 * Il registro del turno: le scorte a inizio turno e ciò che arriva durante il turno senza essere prodotto
 * (il carico, `delivers`), che a fine turno non è eccedenza e quindi non si perde anche se non c'è posto.
 * @returns {{ opening: Record<string, number>, deliveries: Record<string, number>, deliver: (materials: object) => void }}
 */
export function createLedger(state)
{
	const deliveries = {};
	return {
		opening: { ...state.stock },
		deliveries,
		deliver(materials)
		{
			addStock(state, materials);
			for(const [material, amount] of Object.entries(materials))
			{
				deliveries[material] = (deliveries[material] ?? 0) + amount;
			}
		}
	};
}

/**
 * La chiusura delle scorte a fine turno (docs/core/colony.md, "Il conto del turno"). I flussi ripartono da zero.
 * Di ogni altro materiale si conserva la base (ciò che c'era a inizio turno più ciò che è arrivato) più l'eccedenza
 * del turno fino alla capacità libera; il resto dell'eccedenza va perso. La base non si perde mai.
 * In uno spazio la capacità libera si divide fra i suoi materiali nell'ordine di `data.materials`.
 * @param {{ opening: Record<string, number>, deliveries: Record<string, number> }} ledger il registro del turno
 * @returns {Record<string, number>} ciò che va perso, per materiale
 */
export function settleStock(state, data, { opening, deliveries })
{
	const baseline = (material) => (opening[material] ?? 0) + (deliveries[material] ?? 0);
	// Le scorte nell'ordine dei dati; un materiale sconosciuto ai dati va in fondo.
	const known = Object.keys(data.materials).filter((material) => material in state.stock);
	const materials = [...known, ...Object.keys(state.stock).filter((material) => !known.includes(material))];
	materials.filter((material) => data.materials[material]?.flow).forEach((material) => delete state.stock[material]);
	const stored = materials.filter((material) => !data.materials[material]?.flow);

	const free = freeCapacities(state, data, stored, baseline);
	const lost = {};
	for(const material of stored)
	{
		const surplus = state.stock[material] - baseline(material);
		if(surplus <= 0)
		{
			continue;
		}
		const storage = storageOf(data, material);
		const room = Math.max(0, Math.min(surplus, free[storage]));
		free[storage] -= room;
		state.stock[material] = baseline(material) + room;
		if(surplus > room)
		{
			lost[material] = surplus - room;
		}
	}
	return lost;
}

/**
 * La capacità libera di ogni spazio e scorta interna prima dell'eccedenza del turno: la capacità meno ciò che
 * ciascun materiale occupa senza eccedenza (la sua base, o meno se nel turno ne è stato consumato).
 */
function freeCapacities(state, data, stored, baseline)
{
	const free = {};
	for(const material of stored)
	{
		const storage = storageOf(data, material);
		free[storage] ??= capacity(state, data, storage);
		free[storage] -= Math.min(state.stock[material], baseline(material));
	}
	return free;
}
