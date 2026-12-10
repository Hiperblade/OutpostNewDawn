/**
 * La pagina Report (docs/ui/reports.md): sopra la mappa, una sezione sotto l'altra. Ogni sezione chiusa mostra
 * nome, descrizione e riepilogo; un clic la espande. Per ora Eventi in corso, Obiettivi, Notifiche, Edifici fermi, Energia,
 * Manutenzione, Cibo, Popolazione, Condizioni di vita, Manodopera e robot, Materiali, Spazi e Orbite e lanci; le Notifiche sono
 * dell'ultimo turno giocato, il resto dal turno previsto.
 * Ogni edificio citato si clicca: il Report si chiude e la mappa si centra su di lui.
 */

import { element, bar, button } from "../shared/dom.js";
import { pageHeader } from "./page-parts.js";
import { objectiveRows, stageText, turnsLeftText } from "./objective-text.js";
import { noticeText, hasDanger } from "../shared/notices.js";

/**
 * Le sezioni, in ordine fisso: id, testi, chi ne disegna riepilogo e dettagli, e se hanno un problema (bordo rosso).
 * Le funzioni sono dichiarate più sotto.
 */
const SECTIONS = [
	{
		id: "events", name: "reportEvents", description: "reportEventsDescription",
		summary: eventsSummary, details: eventsDetails, problem: ({ events }) => events.active.length > 0, shown: ({ events }) => events !== null
	},
	{
		id: "objectives", name: "reportObjectives", description: "reportObjectivesDescription",
		summary: objectivesSummary, details: objectivesDetails, problem: () => false, shown: ({ objectives }) => objectives !== null
	},
	{
		id: "notifications", name: "reportNotifications", description: "reportNotificationsDescription",
		summary: notificationsSummary, details: notificationsDetails,
		problem: ({ notifications }) => hasDanger(notifications)
	},
	{
		id: "stopped", name: "reportStopped", description: "reportStoppedDescription",
		summary: stoppedSummary, details: stoppedDetails, problem: () => false
	},
	{
		id: "energy", name: "reportEnergy", description: "reportEnergyDescription",
		summary: energySummary, details: energyDetails, problem: ({ energy }) => energy.production < energy.demand
	},
	{
		id: "maintenance", name: "reportMaintenance", description: "reportMaintenanceDescription",
		summary: maintenanceSummary, details: maintenanceDetails, problem: ({ maintenance }) => maintenance.level === "danger"
	},
	{
		id: "food", name: "reportFood", description: "reportFoodDescription",
		summary: foodSummary, details: foodDetails, problem: ({ food }) => food.level === "danger"
	},
	{
		id: "population", name: "reportPopulation", description: "reportPopulationDescription",
		summary: populationSummary, details: populationDetails, problem: ({ population }) => population.level === "danger"
	},
	{
		id: "living", name: "reportLiving", description: "reportLivingDescription",
		summary: livingSummary, details: livingDetails, problem: ({ living }) => living.level === "danger"
	},
	{
		id: "workforce", name: "reportWorkforce", description: "reportWorkforceDescription",
		summary: workforceSummary, details: workforceDetails, problem: ({ workforce }) => workforce.working.some((robot) => robot.waiting)
	},
	{
		id: "materials", name: "reportMaterials", description: "reportMaterialsDescription",
		summary: materialsSummary, details: materialsDetails, problem: ({ materials }) => materials.some((row) => row.lost > 0)
	},
	{
		id: "spaces", name: "reportSpaces", description: "reportSpacesDescription",
		summary: spacesSummary, details: spacesDetails, problem: () => false
	},
	{
		id: "orbit", name: "reportOrbit", description: "reportOrbitDescription",
		summary: orbitSummary, details: orbitDetails,
		problem: ({ orbit }) => orbit.satellites.some((satellite) => satellite.expiring), shown: ({ orbit }) => orbit !== null
	}
];

function eventsSummary({ events }, { getText })
{
	return [element("span", "", events.active.map(({ event }) => getText(event)).join(", ") || getText("reportEventsNone"))];
}

/** Gli eventi in corso con i turni rimasti e ciò che fanno, poi i conti alla rovescia. */
function eventsDetails({ events }, { getText })
{
	return [
		...events.active.map(({ event, turnsLeft }) => element("div", "report-event",
			`${getText(event)} · ${getText(turnsLeft > 0 ? "reportEventTurns" : "reportEventEnding", { turns: turnsLeft })} · ${getText(`${event}.description`)}`)),
		...events.countdowns.map(({ event, turns }) => element("div", "report-event", getText("reportEventCountdown", { event, turns })))
	];
}

/** Quante notifiche per livello. */
function notificationsSummary({ notifications }, { getText })
{
	const count = (level) => notifications.filter((notice) => notice.level === level).length;
	return [element("span", "", getText("reportNotificationsSummary", { danger: count("danger"), warning: count("warning"), info: count("info") }))];
}

function notificationsDetails({ notifications }, { getText })
{
	return notifications.map((notice) => element("div", `report-notice ${notice.level}`, noticeText(notice.fact, getText)));
}

function objectivesSummary({ objectives }, { getText })
{
	const parts = [
		stageText(objectives.stage, getText),
		getText("reportObjectivesProgress", objectives.progress),
		turnsLeftText(objectives.turnsLeft, getText)
	];
	return [element("span", "", parts.filter(Boolean).join(" · "))];
}

function objectivesDetails({ objectives }, { getText })
{
	return objectiveRows(objectives.objectives, getText);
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

/** La barra di riempimento: l'occupato sulla capacità; piena o oltre è rossa. */
const fillBar = (used, capacity) => bar(used / Math.max(capacity, 1), used >= capacity && used > 0 ? "fill-full" : "fill-used");

/** La barra di una copertura, dove pieno è bene: il disponibile sul necessario, nel colore del livello. */
const coverageBar = ({ available, needed, level }) => bar(needed > 0 ? available / needed : 1, `fill-${level}`);

function energySummary({ energy }, { getText })
{
	return [balanceBar(energy.production, energy.demand), element("span", "", getText("reportEnergySummary", energy))];
}

/** Un elenco di edifici con il titolo, ciascuno con la sua quantità; niente se è vuoto. */
function buildingList(context, title, entries)
{
	if(entries.length === 0)
	{
		return [];
	}
	return [
		element("div", "report-subtitle", context.getText(title)),
		...entries.map((entry) => buildingLink(context, entry.id, context.getText("reportEntry", entry)))
	];
}

function energyDetails({ energy }, context)
{
	return [...buildingList(context, "reportProducers", energy.producers), ...buildingList(context, "reportConsumers", energy.consumers)];
}

function maintenanceSummary({ maintenance }, { getText })
{
	return [
		coverageBar(maintenance),
		element("span", "", getText("reportMaintenanceSummary", maintenance)),
		element("span", "", getText("reportEmergencyTeams", maintenance.teams))
	];
}

/** Gli edifici e i cantieri danneggiati, con l'integrità. */
function maintenanceDetails({ maintenance }, context)
{
	if(maintenance.damaged.length === 0)
	{
		return [element("div", "", context.getText("reportNoDamage"))];
	}
	return [
		element("div", "report-subtitle", context.getText("reportDamaged")),
		...maintenance.damaged.map((entry) => buildingLink(context, entry.id, context.getText("reportDamagedEntry", entry)))
	];
}

function foodSummary({ food }, { getText })
{
	return [
		balanceBar(food.production, food.consumption + food.need),
		element("span", "", getText("reportFoodSummary", food)),
		...(food.turnsLeft !== null ? [element("span", food.level === "danger" ? "report-chip" : "", getText("reportFoodTurns", food))] : [])
	];
}

/** Chi produce e chi consuma il cibo, e quanto ne mangiano coloni e cloni. */
function foodDetails({ food }, context)
{
	return [
		element("div", "", context.getText("reportFoodEaters", food)),
		...buildingList(context, "reportProducers", food.producers),
		...buildingList(context, "reportConsumers", food.consumers)
	];
}

/** La barra della popolazione: una parte per fase, in proporzione al totale. */
function phaseBar(phases, total, getText)
{
	const outer = element("div", "phase-bar");
	for(const [phase, count] of Object.entries(phases).filter(([, each]) => each > 0))
	{
		const part = element("div", `phase-${phase}`);
		part.style.width = `${(count / total) * 100}%`;
		part.title = getText("reportPhase", { phase: getText(`phase.${phase}`), count });
		outer.append(part);
	}
	return outer;
}

function populationSummary({ population }, { getText })
{
	return [
		phaseBar(population.phases, population.total, getText),
		element("span", "", getText("reportPopulationSummary", population)),
		element("span", "", getText("reportSick", population))
	];
}

/** Le persone per fase, gli arrivi in preparazione e le morti del turno. */
function populationDetails({ population }, context)
{
	const { getText } = context;
	return [
		...Object.entries(population.phases).map(([phase, count]) => element("div", "", getText("reportPhase", { phase: getText(`phase.${phase}`), count }))),
		...(population.preparing.length > 0 ? [element("div", "report-subtitle", getText("reportPreparing"))] : []),
		...population.preparing.map((entry) => buildingLink(context, entry.id, getText("reportPreparingEntry", entry))),
		element("div", "", getText("reportDeaths", population.deaths)),
		element("div", "", getText("reportIllness", { ...population.illness, cured: population.cured }))
	];
}

/** Una riga per bisogno con la barra disponibile/necessario; poi sussistenza, benessere e felicità. */
function livingSummary({ living }, { getText })
{
	return [
		...living.needs.flatMap((need) => [
			coverageBar({ available: need.available, needed: need.needed, level: need.met ? "ok" : "danger" }),
			element("span", "", getText("reportNeed", { ...need, need: getText(`need.${need.need}`) }))
		]),
		element("span", "", getText("reportLivingSummary", living))
	];
}

/** Gli edifici che producono ciò che soddisfa ogni bisogno. */
function livingDetails({ living }, context)
{
	return living.needs.flatMap((need) => buildingList(context, `need.${need.need}`, need.producers));
}

/** Un elemento cliccabile che centra la mappa su una casella. */
function tileLink(context, tile, layer, text)
{
	const link = element("button", "report-building", text);
	link.addEventListener("click", (event) =>
	{
		event.stopPropagation();
		context.focusTile(tile, layer);
	});
	return link;
}

function workforceSummary({ workforce }, { getText })
{
	const robots = workforce.types.reduce((sum, type) => ({ working: sum.working + type.working, total: sum.total + type.total }), { working: 0, total: 0 });
	const waiting = workforce.working.filter((robot) => robot.waiting).length;
	return [
		fillBar(workforce.labor.used, workforce.labor.available),
		element("span", "", getText("reportLabor", workforce.labor)),
		element("span", "", getText("reportLaborParts", workforce.labor)),
		element("span", "", getText("reportRobots", robots)),
		element("span", "", getText("reportControlUnits", workforce.controlUnits)),
		...(waiting > 0 ? [element("span", "report-chip", getText("reportRobotsWaiting", { count: waiting }))] : [])
	];
}

/** Una riga per tipo di robot, poi quelli al lavoro: un clic centra la mappa sulla loro casella. */
function workforceDetails({ workforce }, context)
{
	const { getText } = context;
	return [
		...workforce.types.map((type) => element("div", "", getText("reportRobotType", { item: type.type, ...type }))),
		...(workforce.working.length > 0 ? [element("div", "report-subtitle", getText("reportRobotsWorking"))] : []),
		...workforce.working.map((robot) => tileLink(context, robot.at, robot.layer,
			getText(robot.waiting ? "reportRobotWaiting" : "reportRobotWorking", { item: robot.type, task: getText(`task.${robot.task}`) })))
	];
}

function materialsSummary({ materials }, { getText })
{
	const losing = materials.filter((row) => row.lost > 0).length;
	return [
		element("span", "", getText("reportMaterialsSummary", { count: materials.length })),
		...(losing > 0 ? [element("span", "report-chip", getText("reportMaterialsLost", { count: losing }))] : [])
	];
}

/** Una riga per materiale: barra di bilancio, scorta e capacità, perdite; sotto chi produce e chi consuma. */
function materialsDetails({ materials }, context)
{
	const { getText } = context;
	return materials.flatMap((row) =>
	{
		const line = element("div", "report-row");
		line.append(
			balanceBar(row.production, row.consumption),
			element("span", "", getText("reportMaterialRow", row)),
			element("span", "", getText("reportMaterialBalance", row)),
			...(row.lost > 0 ? [element("span", "report-chip", getText("reportMaterialLost", row))] : [])
		);
		return [line, ...buildingList(context, "reportProducers", row.producers), ...buildingList(context, "reportConsumers", row.consumers)];
	});
}

function spacesSummary({ spaces }, { getText })
{
	return [
		...spaces.spaces.flatMap((space) => [
			fillBar(space.used, space.capacity),
			element("span", "", getText("reportSpaceRow", { ...space, space: getText(`space.${space.space}`) }))
		]),
		element("span", "", getText("reportWaste", spaces.waste))
	];
}

/** Il contenuto di ogni spazio. */
function spacesDetails({ spaces }, { getText })
{
	return spaces.spaces.flatMap((space) => [
		element("div", "report-subtitle", getText(`space.${space.space}`)),
		...space.contents.map((entry) => element("div", "", getText("reportEntry", { item: entry.material, amount: entry.amount })))
	]);
}

/** Le righe di un'orbita: con posti fissi, il satellite di ogni posto o "vuoto"; altrimenti la barra dei posti occupati. */
function orbitRows(row, getText)
{
	if(row.fixedSlots)
	{
		return row.fixedSlots.map(({ type, item, turnsLeft }) => element("span", "", item
			? getText("reportFixedSlot", { slot: getText(type), item: getText(item), turns: turnsLeft })
			: getText("reportFixedSlotEmpty", { slot: getText(type) })));
	}
	return [fillBar(row.used, row.total), element("span", "", getText("reportOrbitRow", { ...row, orbit: getText(row.orbit) }))];
}

/** Le righe di ogni orbita, i lanci disponibili e il satellite che scade per primo. */
function orbitSummary({ orbit }, { getText })
{
	const [first] = orbit.satellites;
	return [
		...orbit.orbits.flatMap((row) => orbitRows(row, getText)),
		element("span", "", getText("reportLaunches", { launches: orbit.launches })),
		...(orbit.dock ? [element("span", "", getText("reportDock", orbit.dock))] : []),
		...(first ? [element("span", "", getText("reportFirstExpiry", { item: getText(first.item), turns: first.turnsLeft }))] : [])
	];
}

/** I satelliti in orbita con la vita residua, dal primo che scade; poi lo Scalo orbitale con il pulsante della navicella. */
function orbitDetails({ orbit }, context)
{
	const { getText } = context;
	const satellites = orbit.satellites.length === 0
		? [element("div", "", getText("reportNoSatellites"))]
		: orbit.satellites.map((satellite) =>
			element("div", satellite.expiring ? "report-notice danger" : "", getText("reportSatellite", { item: getText(satellite.item), turns: satellite.turnsLeft })));
	return [...satellites, ...(orbit.dock ? dockDetails(orbit.dock, context) : [])];
}

/** I posti dello Scalo orbitale con il componente che c'è, e Lancia la navicella: spento, col motivo, se non può partire. */
function dockDetails(dock, { getText, send })
{
	const problem = dock.problem && getText(dock.problem.reason, {
		missing: (dock.problem.data.missing ?? []).map((type) => getText(type)).join(", ")
	});
	return [
		element("div", "report-subtitle", getText("reportDockTitle")),
		...dock.slots.map((slot) => element("div", "", getText("reportDockSlot", { slot: getText(slot.type), item: slot.item ? getText(slot.item) : getText("reportDockEmpty") }))),
		Object.assign(button("start-button", getText("launchShip"), () => send({ command: "launchShip", args: [] }), dock.problem !== null), { title: problem ?? "" }),
		...(problem ? [element("div", "", problem)] : [])
	];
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
 * @param {{ getText: Function, togglePage: (page: string) => void, focusBuilding: (id: number) => void,
 *   focusTile: (tile: { x: number, y: number }, layer: string) => void }} context
 */
export function mount(parent, context)
{
	const page = element("div", "report-page");
	page.hidden = true;
	parent.append(page);
	const expanded = new Set();
	let report = null;
	// La sezione che è stata chiesta aprendo il Report: si espande una volta sola, poi decide il giocatore.
	let opened = null;

	function render()
	{
		const header = pageHeader("report", "reportTitle", context);

		const sections = SECTIONS.filter((section) => section.shown?.(report) ?? true).map((section) =>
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
			if(view.reportSection && view.reportSection !== opened)
			{
				expanded.add(view.reportSection);
			}
			opened = view.reportSection;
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
