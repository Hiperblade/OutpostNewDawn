/**
 * La pagina Report (docs/ui/reports.md): sopra la mappa, una sezione sotto l'altra. Ogni sezione chiusa mostra
 * nome, descrizione e riepilogo; un clic la espande. Per ora Energia ed Edifici fermi, dal turno previsto.
 * Ogni edificio citato si clicca: il Report si chiude e la mappa si centra su di lui.
 */

/**
 * Le sezioni, in ordine fisso: id, testi, chi ne disegna riepilogo e dettagli, e se hanno un problema (bordo rosso).
 * Le funzioni sono dichiarate più sotto.
 */
const SECTIONS = [
	{
		id: "stopped", name: "reportStopped", description: "reportStoppedDescription",
		summary: stoppedSummary, details: stoppedDetails, problem: () => false
	},
	{
		id: "energy", name: "reportEnergy", description: "reportEnergyDescription",
		summary: energySummary, details: energyDetails, problem: ({ energy }) => energy.production < energy.demand
	}
];

function element(tag, className, text)
{
	const node = document.createElement(tag);
	if(className)
	{
		node.className = className;
	}
	if(text !== undefined)
	{
		node.textContent = text;
	}
	return node;
}

/** Un edificio citato: un clic lo mostra sulla mappa. */
function buildingLink(context, id, text)
{
	const link = element("button", "report-building", text);
	link.addEventListener("click", (event) =>
	{
		event.stopPropagation();
		context.focusBuilding(id);
	});
	return link;
}

/**
 * La barra di bilancio: la produzione in grigio chiaro, la differenza col fabbisogno in verde se avanza,
 * in rosso se manca, in proporzione.
 */
function balanceBar(production, demand)
{
	const bar = element("div", "balance-bar");
	const top = Math.max(production, demand, 1);
	const covered = element("div", "balance-covered");
	covered.style.width = `${(Math.min(production, demand) / top) * 100}%`;
	const difference = element("div", production >= demand ? "balance-surplus" : "balance-shortage");
	difference.style.width = `${(Math.abs(production - demand) / top) * 100}%`;
	bar.append(covered, difference);
	return bar;
}

function energySummary({ energy }, { getText })
{
	return [balanceBar(energy.production, energy.demand), element("span", "", getText("reportEnergySummary", energy))];
}

function energyDetails({ energy }, context)
{
	const list = (title, entries) => [
		element("div", "report-subtitle", context.getText(title)),
		...entries.map((entry) => buildingLink(context, entry.id, context.getText("reportEntry", entry)))
	];
	return [...list("reportProducers", energy.producers), ...list("reportConsumers", energy.consumers)];
}

/** Il testo di un motivo, con il materiale se c'è. */
const reasonText = ({ reason, material }, getText) => getText(`reason.${reason}`, { material });

function stoppedSummary({ stopped }, { getText })
{
	return [
		element("span", "", getText("reportStoppedSummary", { count: stopped.count })),
		...stopped.reasons.map((group) => element("span", "report-chip", `${reasonText(group, getText)} ${group.buildings.length}`))
	];
}

function stoppedDetails({ stopped }, context)
{
	return stopped.reasons.flatMap((group) => [
		element("div", "report-subtitle", reasonText(group, context.getText)),
		...group.buildings.map((building) => buildingLink(context, building.id,
			context.getText("reportStoppedEntry", { item: building.item, percent: Math.round(building.efficiency * 100) })))
	]);
}

/**
 * @param {HTMLElement} parent
 * @param {{ getText: Function, toggleReport: Function, focusBuilding: (id: number) => void }} context
 */
export function mount(parent, context)
{
	const page = element("div", "report-page");
	page.hidden = true;
	parent.append(page);
	const expanded = new Set();
	let report = null;

	function render()
	{
		const header = element("div", "report-header");
		const close = element("button", "report-close", "×");
		close.title = context.getText("reportClose");
		close.addEventListener("click", () => context.toggleReport());
		header.append(element("span", "report-title", context.getText("reportTitle")), close);

		const sections = SECTIONS.map((section) =>
		{
			const box = element("section", "report-section");
			box.classList.toggle("danger", section.problem(report));
			const band = element("div", "report-band");
			const summary = element("div", "report-summary");
			summary.append(...section.summary(report, context));
			band.append(
				element("div", "report-name", context.getText(section.name)),
				element("div", "report-description", context.getText(section.description)),
				summary
			);
			band.addEventListener("click", () =>
			{
				if(!expanded.delete(section.id))
				{
					expanded.add(section.id);
				}
				render();
			});
			box.append(band);
			if(expanded.has(section.id))
			{
				const details = element("div", "report-details");
				details.append(...section.details(report, context));
				box.append(details);
			}
			return box;
		});
		page.replaceChildren(header, ...sections);
	}

	return {
		update(view)
		{
			report = view.report;
			page.hidden = !report;
			if(report)
			{
				render();
			}
		},
		unmount()
		{
			page.remove();
		}
	};
}
