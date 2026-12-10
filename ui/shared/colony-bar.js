/**
 * La Barra della colonia (docs/ui/ui.md, "Barra della colonia e obiettivi"), a colonne come in OutpostTLH: per ogni
 * valore un'icona a un colore e sotto il valore, nel colore del suo livello, con la freccia dell'andamento; il nome e
 * il dettaglio stanno nel suggerimento. I valori, in gruppi: il turno; coloni, lavoratori attivi, cloni e malati; i
 * robot; sussistenza, Qualità dell'aria, benessere e felicità; il cibo; l'energia; le riparazioni. Prima
 * dell'atterraggio c'è solo il turno.
 */

import { svgIcon } from "./icons.js";

/** Le icone, 16 × 16, nel colore del testo. */
const ICONS = {
	turn: '<path fill-rule="evenodd" d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm0 1.6a5.4 5.4 0 1 1 0 10.8A5.4 5.4 0 0 1 8 2.6z"/><path d="M8 4.2V8l2.6 1.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
	colonist: '<circle cx="8" cy="4.6" r="3.4"/><path d="M1.5 15.5c0-4.2 2.6-6.3 6.5-6.3s6.5 2.1 6.5 6.3z"/>',
	worker: '<circle cx="6" cy="4.6" r="3"/><path d="M0.5 15.5c0-3.8 2.2-5.8 5.5-5.8s5.5 2 5.5 5.8z"/><path d="M11.5 1.5l3.5 3.5M13.2 3.2L9.5 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
	clone: '<path d="M4 1c0 4.6 8 4.8 8 7s-8 2.4-8 7M12 1c0 4.6-8 4.8-8 7s8 2.4 8 7M5 2.7h6M6 4.8h4M6 11.2h4M5 13.3h6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
	sick: '<path fill-rule="evenodd" d="M3.7 8a4.3 4.3 0 1 0 8.6 0a4.3 4.3 0 1 0 -8.6 0zM5.55 6.9a0.95 0.95 0 1 0 1.9 0a0.95 0.95 0 1 0 -1.9 0zM8.55 9a1.05 1.05 0 1 0 2.1 0a1.05 1.05 0 1 0 -2.1 0z"/><path d="M8 4.1L8 1.5M10.76 5.24L12.6 3.4M11.9 8L14.5 8M10.76 10.76L12.6 12.6M8 11.9L8 14.5M5.24 10.76L3.4 12.6M4.1 8L1.5 8M5.24 5.24L3.4 3.4" stroke="currentColor" stroke-width="0.9"/>',
	robot: '<path d="M1 13h8v2.5H1z"/><path d="M5 13V8l5-4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="5" cy="8" r="1.9"/><circle cx="10" cy="3.5" r="1.7"/><path d="M10.5 4l2.5 2.5M11.3 9V6.5H15V9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>',
	subsistence: '<path d="M8 1.5L1 8h2v6.5h4v-4h2v4h4V8h2z"/>',
	air: '<path d="M1.5 5h8.5a2 2 0 1 0-2-2M1.5 8.5h11a2 2 0 1 1-2 2M1.5 12h5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
	wellness: '<path d="M8 14.5S1 10 1 5.5A3.5 3.5 0 0 1 8 4a3.5 3.5 0 0 1 7 1.5C15 10 8 14.5 8 14.5z"/>',
	happiness: '<path fill-rule="evenodd" d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zM5.5 5.2a1 1 0 1 0 0 2a1 1 0 0 0 0-2zm5 0a1 1 0 1 0 0 2a1 1 0 0 0 0-2zM4.3 9.3a4 4 0 0 0 7.4 0l-1.3-.5a2.6 2.6 0 0 1-4.8 0z"/>',
	food: '<path d="M14.5 1.5C6 1.5 2 5.5 2 11c0 1.3.3 2.4.8 3.5l1.2-.6C3.7 13 3.5 12 3.5 11c3-4.5 6-6 9-7c-3.5 2-6 4.5-7.8 8.2C12.5 12 14.5 7 14.5 1.5z"/>',
	energy: '<path d="M9.5 0.5L2.5 9h4.5l-1 6.5L13.5 7H9z"/>',
	maintenance: '<path d="M14.6 4.2l-2.4 2.4l-2.2-.6l-.6-2.2l2.4-2.4A4.3 4.3 0 0 0 6.2 6.6L1 11.8L4.2 15l5.2-5.2a4.3 4.3 0 0 0 5.2-5.6z"/>'
};

/** Un numero con il segno: +3, −2, 0. */
const signed = (value) => (value > 0 ? `+${value}` : (value < 0 ? `−${-value}` : "0"));
const count = (value) => String(value.value);
const percent = (value) => `${value.percent}%`;

/**
 * I gruppi di valori, in ordine. Per ogni valore: dove lo prende dalla vista, l'icona, come si scrive sotto l'icona e i
 * testi del suggerimento (il nome con il valore, e il dettaglio se c'è).
 */
const GROUPS = [
	[{ of: (view) => ({ turn: view.turn }), icon: "turn", show: (value) => String(value.turn), text: "turn" }],
	[
		{ of: (view) => view.colony?.colonists, icon: "colonist", show: count, text: "colonyColonists" },
		{ of: (view) => view.colony?.workers, icon: "worker", show: count, text: "colonyWorkers" },
		{ of: (view) => view.colony?.clones, icon: "clone", show: count, text: "colonyClones" },
		{ of: (view) => view.colony?.sick, icon: "sick", show: count, text: "colonySick" }
	],
	[{ of: (view) => view.colony?.robots, icon: "robot", show: count, text: "colonyRobots" }],
	[
		{ of: (view) => view.colony?.subsistence, icon: "subsistence", show: percent, text: "colonySubsistence" },
		{ of: (view) => view.colony?.airQuality, icon: "air", show: percent, text: "colonyAirQuality" },
		{ of: (view) => view.colony?.wellness, icon: "wellness", show: percent, text: "colonyWellness" },
		{ of: (view) => view.colony?.happiness, icon: "happiness", show: percent, text: "colonyHappiness" }
	],
	[{ of: (view) => view.colony?.food, icon: "food", show: (value) => String(value.stock), text: "colonyFood", tooltip: "colonyFoodTooltip" }],
	[{ of: (view) => view.colony?.energy, icon: "energy", show: (value) => signed(value.margin), text: "colonyEnergy", tooltip: "colonyEnergyTooltip" }],
	[{ of: (view) => view.maintenance, icon: "maintenance", show: percent, text: "colonyMaintenance", tooltip: "colonyMaintenanceTooltip" }]
];

/** Una colonna: l'icona e, sotto, il valore. */
function columnOf(icon)
{
	const column = document.createElement("span");
	column.className = "colony-bar-value";
	column.innerHTML = svgIcon(ICONS[icon]);
	const value = document.createElement("span");
	value.className = "colony-bar-number";
	column.append(value);
	return { column, value };
}

/**
 * @param {HTMLElement} element
 * @param {{ getText: (id: string, values?: object) => string }} context
 */
export function mount(element, context)
{
	const bar = document.createElement("div");
	bar.className = "colony-bar";
	const entries = GROUPS.map((group) =>
	{
		const box = document.createElement("span");
		box.className = "colony-bar-group";
		bar.append(box);
		return { box, items: group.map((entry) => ({ entry, ...columnOf(entry.icon) })) };
	});
	entries.forEach(({ box, items }) => box.append(...items.map(({ column }) => column)));
	element.append(bar);

	/** Scrive un valore: il numero con la freccia dell'andamento, il colore del livello, il nome e il dettaglio. */
	function show({ entry, column, value: label }, value)
	{
		// Il colore del livello va solo sul valore, non sull'icona.
		label.className = `colony-bar-number ${value.level ?? ""}`;
		const trend = value.trend ? context.getText(`trend.${value.trend}`) : "";
		label.textContent = `${entry.show(value)}${trend}`;
		// Senza turni di autonomia il cibo non cala.
		const detail = entry.tooltip ? context.getText(entry.tooltip, { ...value, turnsLeft: value.turnsLeft ?? "—" }) : "";
		column.title = [context.getText(entry.text, value), detail].filter(Boolean).join("\n");
		column.setAttribute("aria-label", column.title);
	}

	return {
		update(view)
		{
			for(const { box, items } of entries)
			{
				let shown = 0;
				for(const item of items)
				{
					const value = item.entry.of(view);
					item.column.hidden = !value;
					if(value)
					{
						show(item, value);
						shown++;
					}
				}
				box.hidden = shown === 0;
			}
		},
		unmount()
		{
			bar.remove();
		}
	};
}
