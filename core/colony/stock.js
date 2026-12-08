/**
 * Le scorte della colonia (docs/core/colony.md): materiali e robot in magazzino, in `state.stock`.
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
