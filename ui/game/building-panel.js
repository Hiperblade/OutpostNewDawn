/**
 * Il pannello dell'edificio (docs/ui/ui.md, "Pannello dell'edificio"), in basso a sinistra sopra la barra
 * degli strumenti. Mostra la casella selezionata: l'edificio che c'è (immagine, nome, stato con i motivi, avanzamento
 * del cantiere, rendimento, produzione e consumo del turno, integrità, precedenza e interruttore) o la casella stessa
 * (morfologia, turni di Ruspa, risorsa) o le Macerie, con il pulsante Demolisci; sulla mappa orbitale il satellite con la vita residua, o il posto. I valori
 * del turno sono quelli previsti: cambiano a ogni comando.
 */

import { PRECEDENCES, SHORTAGES } from "../../core/game/game.js";

const STATUS_TEXTS = {
	construction: "statusConstruction",
	active: "statusActive",
	stopped: "statusStopped",
	idle: "statusIdle",
	off: "statusOff",
	demolishing: "statusDemolishing",
	disconnected: "statusDisconnected"
};

/** Le righe del lavoro di un edificio completato: rendimento, motivi, produzione e consumo sui valori pieni. */
function workLines(work, getText)
{
	if(!work)
	{
		return [];
	}
	return [
		getText("panelEfficiency", { percent: Math.round(work.efficiency * 100) }),
		// Spento, a riposo e scollegato li dice già lo stato; qui ciò che manca.
		...work.reasons.filter((each) => SHORTAGES.includes(each.reason))
			.map(({ reason, material }) => getText(`reason.${reason}`, { material })),
		...work.production.map((row) => getText("panelProduces", row)),
		...work.consumption.map((row) => getText("panelConsumes", row))
	];
}

/**
 * Che cosa mostra il pannello: { image, title, lines }; l'immagine e il titolo mancano se non ci sono.
 * Di un edificio immagine, nome e stato; di una casella la morfologia; di una nascosta solo che lo è.
 */
function contentOf(panel, getText)
{
	if(panel.kind === "building")
	{
		return {
			image: panel.image,
			title: getText(panel.item),
			lines: [
				getText(STATUS_TEXTS[panel.status]),
				...(panel.progress ? [getText("panelProgress", panel.progress)] : []),
				...workLines(panel.work, getText),
				getText("panelIntegrity", { integrity: panel.integrity, max: panel.maxIntegrity })
			]
		};
	}
	if(panel.kind === "debris")
	{
		return { image: panel.image, title: getText("debris"), lines: [getText("panelDebrisOf", { item: getText(panel.item) })] };
	}
	if(panel.kind === "satellite")
	{
		return { image: panel.image, title: getText(panel.item), lines: [getText("panelLifetime", { turns: panel.turnsLeft })] };
	}
	if(panel.kind === "component")
	{
		return { image: panel.image, title: getText(panel.item), lines: [getText("panelComponent")] };
	}
	if(panel.kind === "space")
	{
		return { lines: [panel.slot ? getText("panelSlot", { slot: panel.slot }) : getText("panelSpace")] };
	}
	if(panel.hidden)
	{
		return { lines: [getText("panelHidden")] };
	}
	return {
		title: getText(panel.morphology),
		lines: [
			getText("panelLeveling", { turns: panel.leveling }),
			panel.resource ? getText("panelResource", { resource: panel.resource }) : getText("panelNoResource"),
			...(panel.explored === undefined ? [] : [getText(panel.explored ? "panelExplored" : "panelNotExplored")])
		]
	};
}

/**
 * I controlli di un edificio: i pulsanti della precedenza, se non è un cantiere l'interruttore, e se si può
 * demolire il pulsante Demolisci. Delle Macerie solo Demolisci.
 * Mandano i comandi della Partita.
 */
function controlsOf(panel, { getText, send })
{
	const controls = controlsBox();
	if(panel.kind === "debris")
	{
		controls.append(...(panel.demolish ? [demolishButton(panel.demolish, { getText, send })] : []));
		return controls;
	}
	const label = document.createElement("span");
	label.textContent = getText("panelPrecedence");
	controls.append(label);
	for(const precedence of PRECEDENCES)
	{
		const button = document.createElement("button");
		button.textContent = getText(`precedence.${precedence}`);
		button.classList.toggle("pressed", panel.precedence === precedence);
		button.addEventListener("click", () => send({ command: "setPrecedence", args: [panel.id, precedence] }));
		controls.append(button);
	}
	if(panel.on !== null)
	{
		const button = document.createElement("button");
		button.className = "building-panel-switch";
		button.textContent = getText(panel.on ? "switchOff" : "switchOn");
		button.addEventListener("click", () => send({ command: panel.on ? "turnOff" : "turnOn", args: [panel.id] }));
		controls.append(button);
	}
	if(panel.colonySwitch)
	{
		// Vale per tutta la colonia: accende o spegne il tipo di arrivo.
		const { target, on } = panel.colonySwitch;
		const button = document.createElement("button");
		button.className = "building-panel-switch";
		button.textContent = getText(on ? "colonySwitchOff" : "colonySwitchOn");
		button.addEventListener("click", () => send({ command: on ? "turnOff" : "turnOn", args: [target] }));
		controls.append(button);
	}
	if(panel.demolish)
	{
		controls.append(demolishButton(panel.demolish, { getText, send }));
	}
	return controls;
}

/** Il riquadro dei controlli del pannello. */
function controlsBox()
{
	const controls = document.createElement("div");
	controls.className = "building-panel-controls";
	return controls;
}

/** Il pulsante Demolisci: senza Ruspe libere o già in demolizione è spento, col motivo nel suggerimento. */
function demolishButton({ x, y, layer, problem }, { getText, send })
{
	const button = document.createElement("button");
	button.className = "building-panel-demolish";
	button.textContent = getText("demolish");
	button.disabled = Boolean(problem);
	button.title = problem ? getText(problem.reason, problem.data) : "";
	button.addEventListener("click", () => send({ command: "demolish", args: [{ x, y }, layer] }));
	return button;
}

/**
 * @param {HTMLElement} element
 * @param {{ getText: Function, send: Function }} context
 */
export function mount(element, context)
{
	const box = document.createElement("div");
	box.className = "building-panel";
	element.append(box);
	return {
		update(view)
		{
			const { panel } = view;
			box.hidden = !panel;
			if(!panel)
			{
				return;
			}
			const { image, title, lines } = contentOf(panel, context.getText);
			const children = lines.map((text) =>
			{
				const line = document.createElement("div");
				line.textContent = text;
				return line;
			});
			if(title)
			{
				const heading = document.createElement("div");
				heading.className = "building-panel-title";
				heading.textContent = title;
				children.unshift(heading);
			}
			if(image)
			{
				// Un clic sull'immagine centra la mappa sulla casella.
				const picture = document.createElement("img");
				picture.src = image;
				picture.className = "building-panel-image";
				picture.title = context.getText("panelCenter");
				const { selected } = view;
				picture.addEventListener("click", () => selected && context.focusTile(selected, selected.layer));
				children.unshift(picture);
			}
			if(panel.kind === "building" || panel.kind === "debris")
			{
				children.push(controlsOf(panel, context));
			}
			box.replaceChildren(...children);
		},
		unmount()
		{
			box.remove();
		}
	};
}
