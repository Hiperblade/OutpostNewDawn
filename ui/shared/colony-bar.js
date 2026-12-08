/**
 * La Barra della colonia (docs/ui/ui.md, "Barra della colonia e obiettivi"). Per ora il turno e, dopo l'atterraggio,
 * la copertura della manutenzione: gialla dalla soglia del danno in su, rossa sotto; il suggerimento ha
 * riparazioni disponibili e necessarie.
 */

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
	const maintenance = document.createElement("span");
	bar.append(turn, maintenance);
	element.append(bar);
	return {
		update(view)
		{
			turn.textContent = context.getText("turn", { turn: view.turn });
			maintenance.hidden = !view.maintenance;
			if(view.maintenance)
			{
				maintenance.className = `colony-bar-maintenance ${view.maintenance.level}`;
				maintenance.textContent = context.getText("colonyMaintenance", view.maintenance);
				maintenance.title = context.getText("colonyMaintenanceTooltip", view.maintenance);
			}
		},
		unmount()
		{
			bar.remove();
		}
	};
}
