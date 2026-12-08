/**
 * La vista della partita (docs/ui/ui.md, "Viste"): i dati pronti da mostrare, ricavati solo
 * da ciò che la Partita fa leggere. Le viste ricevono questo e nient'altro.
 */

/**
 * @param {object} game la Partita
 * @param {object} data i dati caricati
 */
export function buildGameView(game, data)
{
	const state = game.getState();
	const planet = data.planets.planets.find((candidate) => candidate.id === state.site.planet);
	return {
		turn: state.turn,
		map: {
			terrain: planet.type,
			layer: "surface",
			size: state.site.size,
			cells: state.site.layers.surface
		},
		// Prima dell'atterraggio: nessun edificio piazzato, quindi sempre, per ora.
		landingZones: game.getLandingZones().map((zone) => ({ ...zone, radius: data.rules.landingZones.radius }))
	};
}
