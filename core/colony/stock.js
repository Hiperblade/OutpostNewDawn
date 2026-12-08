/**
 * Le scorte della colonia (docs/core/colony.md): materiali e robot in magazzino, in `state.stock`.
 * Per ora la capacità vale solo per l'energia, che si conserva nei Condensatori; gli spazi arrivano con i materiali.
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

/** La capacità di un materiale nei magazzini: la somma di `operation.capacity` degli edifici completati. */
export function capacity(state, data, material)
{
	return state.buildings
		.filter((building) => !building.construction)
		.reduce((total, building) => total + (data.buildings[building.building].operation?.capacity?.[material] ?? 0), 0);
}

/**
 * La chiusura delle scorte a fine turno: i flussi ripartono da zero, l'energia si conserva fino alla capacità
 * dei Condensatori. @returns {Record<string, number>} ciò che va perso, senza i flussi
 */
export function settleStock(state, data)
{
	for(const material of Object.keys(state.stock).filter((each) => data.materials[each]?.flow))
	{
		delete state.stock[material];
	}
	const lost = {};
	const power = state.stock.power ?? 0;
	const kept = Math.min(power, capacity(state, data, "power"));
	if(power > kept)
	{
		lost.power = power - kept;
	}
	if("power" in state.stock)
	{
		state.stock.power = kept;
	}
	return lost;
}
