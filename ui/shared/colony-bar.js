/**
 * La Barra della colonia (docs/ui/ui.md, "Barra della colonia e obiettivi"). Il turno e, dopo l'atterraggio:
 * - coloni, lavoratori, cloni, malati con la freccia dell'andamento, e i robot;
 * - il cibo, rosso se le scorte finiscono presto; la manutenzione, gialla dalla soglia del danno in su, rossa sotto;
 * - sussistenza, Qualità dell'aria e benessere, rossi sotto il pieno; felicità, gialla sotto la soglia dei Coloni contenti.
 * Il suggerimento ha il dettaglio di ogni valore.
 */

/** I valori della colonia, in ordine: dove li prende dalla vista e i testi che li scrivono. */
const VALUES = [
	{ of: (view) => view.colony?.colonists, text: "colonyColonists" },
	{ of: (view) => view.colony?.workers, text: "colonyWorkers" },
	{ of: (view) => view.colony?.clones, text: "colonyClones" },
	{ of: (view) => view.colony?.robots, text: "colonyRobots" },
	{ of: (view) => view.colony?.sick, text: "colonySick" },
	{ of: (view) => view.colony?.food, text: "colonyFood", tooltip: "colonyFoodTooltip" },
	{ of: (view) => view.maintenance, text: "colonyMaintenance", tooltip: "colonyMaintenanceTooltip" },
	{ of: (view) => view.colony?.subsistence, text: "colonySubsistence" },
	{ of: (view) => view.colony?.airQuality, text: "colonyAirQuality" },
	{ of: (view) => view.colony?.wellness, text: "colonyWellness" },
	{ of: (view) => view.colony?.happiness, text: "colonyHappiness" }
];

/**
 * @param {HTMLElement} element
 * @param {{ getText: (id: string, values?: object) => string }} context
 */
export function mount(element, context)
{
	const bar = document.createElement("div");
	bar.className = "colony-bar";
	const turn = document.createElement("span");
	turn.className = "colony-bar-turn";
	const spans = VALUES.map(() => document.createElement("span"));
	bar.append(turn, ...spans);
	element.append(bar);

	/** Scrive un valore: il testo con la freccia dell'andamento e il colore del livello. */
	function show(span, { text, tooltip }, value)
	{
		span.className = `colony-bar-value ${value.level ?? ""}`;
		const trend = value.trend ? context.getText(`trend.${value.trend}`) : "";
		span.textContent = `${context.getText(text, value)}${trend}`;
		// Senza turni di autonomia il cibo non cala.
		span.title = tooltip ? context.getText(tooltip, { ...value, turnsLeft: value.turnsLeft ?? "—" }) : "";
	}

	return {
		update(view)
		{
			turn.textContent = context.getText("turn", { turn: view.turn });
			VALUES.forEach((entry, i) =>
			{
				const value = entry.of(view);
				spans[i].hidden = !value;
				if(value)
				{
					show(spans[i], entry, value);
				}
			});
		},
		unmount()
		{
			bar.remove();
		}
	};
}
