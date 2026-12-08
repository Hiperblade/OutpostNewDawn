/**
 * La ricerca (docs/core/research.md). Per ora solo le scoperte: gli studi completati a inizio partita
 * li mette la Partita, la coda di ricerca arriva con il suo ticket.
 */

/**
 * Registra una scoperta, se non c'è già.
 * @returns {boolean} se la scoperta è nuova
 */
export function addDiscovery(state, id)
{
	if(state.discoveries.includes(id))
	{
		return false;
	}
	state.discoveries.push(id);
	return true;
}
