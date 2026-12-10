/**
 * Il pannello dell'edificio (docs/ui/ui.md, "Pannello dell'edificio"), in basso a sinistra sopra la barra
 * degli strumenti. Mostra la casella selezionata: l'edificio che c'è (immagine, nome, stato con i motivi, avanzamento
 * del cantiere, rendimento, produzione e consumo del turno, integrità, precedenza e interruttore) o la casella stessa
 * (morfologia, turni di Ruspa, risorsa) o le Macerie, con il pulsante Demolisci; i controlli sono icone in cima; sulla mappa orbitale il satellite con la vita residua, o il posto. I valori
 * del turno sono quelli previsti: cambiano a ogni comando.
 */

import { PRECEDENCES, SHORTAGES } from "../../core/game/game.js";
import { TOOLS, BUTTON_BASES, PRECEDENCE_IMAGES, interfaceImage } from "../shared/tools.js";
import { DASH_ICON, svgIcon } from "../shared/icons.js";

/** La Z dell'interruttore. */
const SLEEP_ICON = '<path d="M3.5 3h9v2l-6.4 6h6.4v2h-9v-2l6.4-6H3.5z"/>';

/** Le icone della precedenza: un'immagine di OutpostTLH o, per la normale, il trattino. */
const PRECEDENCE_ICONS = { high: { image: PRECEDENCE_IMAGES.high }, normal: { svg: DASH_ICON }, low: { image: PRECEDENCE_IMAGES.low } };

/** Il fondo dei pulsanti con un'icona sopra, come nella barra degli strumenti. */
const [BUTTON_BASE] = BUTTON_BASES;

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
		title: panel.name ?? getText(panel.morphology),
		lines: [
			...(panel.text ? [panel.text] : []),
			getText("panelLeveling", { turns: panel.leveling }),
			panel.resource ? getText("panelResource", { resource: panel.resource }) : getText("panelNoResource"),
			...(panel.explored === undefined ? [] : [getText(panel.explored ? "panelExplored" : "panelNotExplored")])
		]
	};
}

/**
 * I controlli di un edificio, in cima al pannello, tutti a icona con il nome nel suggerimento: Demolisci se si può
 * demolire, uno spazio, i pulsanti della precedenza e, se non è un cantiere, l'interruttore (premuto da spento).
 * Delle Macerie solo Demolisci. Mandano i comandi della Partita.
 */
function controlsOf(panel, { getText, send })
{
	const controls = document.createElement("div");
	controls.className = "building-panel-controls";
	if(panel.demolish)
	{
		controls.append(demolishButton(panel.demolish, { getText, send }));
	}
	if(panel.kind === "debris")
	{
		return controls;
	}
	const gap = document.createElement("span");
	gap.className = "building-panel-gap";
	controls.append(gap);
	for(const precedence of PRECEDENCES)
	{
		const button = iconButton(PRECEDENCE_ICONS[precedence], `${getText("panelPrecedence")}: ${getText(`precedence.${precedence}`)}`);
		button.classList.toggle("pressed", panel.precedence === precedence);
		button.addEventListener("click", () => send({ command: "setPrecedence", args: [panel.id, precedence] }));
		controls.append(button);
	}
	if(panel.on !== null)
	{
		controls.append(switchButton(panel.on, getText(panel.on ? "switchOff" : "switchOn"), () => send({ command: panel.on ? "turnOff" : "turnOn", args: [panel.id] })));
	}
	if(panel.colonySwitch)
	{
		// Vale per tutta la colonia: accende o spegne il tipo di arrivo.
		const { target, on } = panel.colonySwitch;
		controls.append(switchButton(on, getText(on ? "colonySwitchOff" : "colonySwitchOn"), () => send({ command: on ? "turnOff" : "turnOn", args: [target] })));
	}
	return controls;
}

/** Un pulsante a icona del pannello: un'immagine dell'interfaccia (sopra il fondo, se `base`) o un'icona SVG (i suoi tracciati). */
function iconButton({ image, base = false, svg }, title)
{
	const button = document.createElement("button");
	button.className = "building-panel-icon";
	button.title = title;
	if(svg)
	{
		button.classList.add("building-panel-svg");
		button.innerHTML = svgIcon(svg);
	}
	else
	{
		button.style.backgroundImage = [image, ...(base ? [BUTTON_BASE] : [])].map((each) => `url("${interfaceImage(each)}")`).join(", ");
	}
	return button;
}

/** L'interruttore, con la Z: premuto quando l'edificio (o il tipo di arrivo) è spento. */
function switchButton(on, title, onClick)
{
	const button = iconButton({ svg: SLEEP_ICON }, title);
	button.classList.toggle("pressed", !on);
	button.addEventListener("click", onClick);
	return button;
}

/** Il pulsante Demolisci, con l'icona della Ruspa: senza Ruspe libere o già in demolizione è spento, col motivo nel suggerimento. */
function demolishButton({ x, y, layer, problem }, { getText, send })
{
	const name = getText("demolish");
	const button = iconButton({ image: TOOLS.dozer.icon, base: true }, problem ? `${name}: ${getText(problem.reason, problem.data)}` : name);
	button.disabled = Boolean(problem);
	button.addEventListener("click", () => send({ command: "demolish", args: [{ x, y }, layer] }));
	return button;
}

/** L'immagine del pannello: un clic centra la mappa sulla casella. */
function pictureOf(image, selected, { getText, focusTile })
{
	const picture = document.createElement("img");
	picture.src = image;
	picture.className = "building-panel-image";
	picture.title = getText("panelCenter");
	picture.addEventListener("click", () => selected && focusTile(selected, selected.layer));
	return picture;
}

/** Il titolo del pannello. */
function titleOf(title)
{
	const heading = document.createElement("div");
	heading.className = "building-panel-title";
	heading.textContent = title;
	return heading;
}

/**
 * @param {HTMLElement} element
 * @param {{ getText: Function, send: Function, focusTile: Function }} context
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
			// Dall'alto: i controlli, l'immagine, il titolo e le righe.
			const hasControls = panel.kind === "building" || panel.kind === "debris";
			const children = [
				...(hasControls ? [controlsOf(panel, context)] : []),
				...(image ? [pictureOf(image, view.selected, context)] : []),
				...(title ? [titleOf(title)] : []),
				...lines.map((text) =>
				{
					const line = document.createElement("div");
					line.textContent = text;
					return line;
				})
			];
			box.replaceChildren(...children);
		},
		unmount()
		{
			box.remove();
		}
	};
}
