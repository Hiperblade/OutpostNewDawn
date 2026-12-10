/**
 * Il pannello degli studi (docs/ui/ui.md, "Pannello degli studi"), sopra la mappa: a sinistra il riepilogo dei
 * laboratori, al centro la coda, a destra le informazioni dello studio scelto, in basso l'albero degli studi. Mostra la
 * vista `view.studies` e manda le intenzioni enqueue, dequeue e reorder; comprime e riapre gli studi dell'albero.
 */

import { element, bar, sortable } from "../shared/dom.js";
import { RESEARCH_QUEUE } from "../../core/game/game.js";
import { svgIcon } from "../shared/icons.js";
import { pageHeader, turnsText, amountsText, facilitiesBox, markMissing } from "./page-parts.js";

/** Le misure dell'albero, in pixel: una colonna e una riga per studio. */
const COLUMN_WIDTH = 230;
const ROW_HEIGHT = 96;
const NODE_WIDTH = 190;
const NODE_HEIGHT = 74;

/** L'icona di uno studio senza illustrazione: una provetta. */
const STUDY_ICON = '<path d="M5.5 1h5v1.5h-1v4.2l3.8 6.4c.6 1-.1 2.4-1.3 2.4H4c-1.2 0-1.9-1.4-1.3-2.4l3.8-6.4V2.5h-1z"/>';

/** L'illustrazione di uno studio, o la provetta se non ne ha. */
function studyImage(image, className)
{
	if(image)
	{
		const picture = element("img", className);
		picture.src = image;
		return picture;
	}
	const icon = element("div", `${className} study-icon`);
	icon.innerHTML = svgIcon(STUDY_ICON);
	return icon;
}

/** Il pulsante che comprime uno studio dell'albero o lo riapre, con il segno se fra i nascosti c'è uno disponibile. */
function collapseButton(node, context)
{
	const button = element("button", "studies-collapse", node.collapsed ? (node.alert ? "+ (!)" : "+") : "−");
	button.title = context.getText(node.collapsed ? "studyExpand" : "studyCollapse") + (node.alert ? `\n${context.getText("studyHiddenAvailable")}` : "");
	button.classList.toggle("alert", node.alert);
	button.addEventListener("click", (event) =>
	{
		event.stopPropagation();
		context.toggleStudyCollapse(node.id);
	});
	button.addEventListener("dblclick", (event) => event.stopPropagation());
	return button;
}

/** Doppio clic su uno studio dell'albero: lo mette in coda o lo toglie; i completati restano come sono. */
function toggleQueue(node, send)
{
	if(node.status === "queued")
	{
		send({ command: "dequeue", args: [node.id] });
	}
	else if(node.status === "available")
	{
		send({ command: "enqueue", args: [node.id] });
	}
}

/** L'albero: le linee senza frecce in un SVG sotto, gli studi sopra. */
function treeOf(tree, context)
{
	const box = element("div", "studies-tree");
	const canvas = element("div", "studies-tree-canvas");
	const width = tree.columns * COLUMN_WIDTH;
	const height = tree.rows * ROW_HEIGHT;
	canvas.style.width = `${width}px`;
	canvas.style.height = `${height}px`;
	const position = Object.fromEntries(tree.nodes.map((node) => [node.id, { x: node.column * COLUMN_WIDTH + 10, y: node.row * ROW_HEIGHT + 10 }]));
	const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	svg.setAttribute("class", "studies-links");
	svg.setAttribute("width", width);
	svg.setAttribute("height", height);
	for(const { from, to } of tree.links)
	{
		const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
		line.setAttribute("x1", position[to].x + NODE_WIDTH);
		line.setAttribute("y1", position[to].y + NODE_HEIGHT / 2);
		line.setAttribute("x2", position[from].x);
		line.setAttribute("y2", position[from].y + NODE_HEIGHT / 2);
		svg.append(line);
	}
	canvas.append(svg);
	for(const node of tree.nodes)
	{
		const item = element("div", `studies-node ${node.status}`);
		item.style.left = `${position[node.id].x}px`;
		item.style.top = `${position[node.id].y}px`;
		const body = element("div", "studies-node-body");
		body.append(element("div", "studies-node-name", context.getText(node.id)));
		const thumbnails = element("div", "studies-node-unlocks");
		for(const unlock of node.unlocks)
		{
			const image = element("img");
			image.src = unlock.image;
			image.title = context.getText(unlock.item);
			thumbnails.append(image);
		}
		body.append(thumbnails);
		item.append(studyImage(node.image, "studies-node-image"), body);
		if(node.collapsible)
		{
			item.append(collapseButton(node, context));
		}
		item.title = context.getText(`studyStatus.${node.status}`);
		// Uno studio che non può avanzare è rosso: gli manca un laboratorio.
		markMissing(item, node.missing, context.getText);
		item.addEventListener("click", () => context.selectStudy(node.id));
		item.addEventListener("dblclick", () => toggleQueue(node, context.send));
		canvas.append(item);
	}
	box.append(canvas);
	return box;
}

/** La coda: si riordina trascinando le righe. */
function queueOf(queue, context)
{
	const box = element("div", "studies-queue");
	box.append(element("div", "page-heading", context.getText("studiesQueue")));
	if(queue.length === 0)
	{
		box.append(element("div", "page-empty", context.getText("studiesQueueEmpty")));
	}
	const rows = queue.map((entry) =>
	{
		const row = element("div", "studies-queue-row");
		const details = element("div", "queue-details");
		details.append(
			element("div", "queue-name", context.getText(entry.id)),
			bar(entry.percent / 100, "fill-ok"),
			element("div", "queue-turns", `${entry.progress}/${entry.points} · ${turnsText(entry.turnsLeft, context.getText)}`)
		);
		row.append(studyImage(entry.image, "queue-image"), details);
		markMissing(row, entry.missing, context.getText);
		row.addEventListener("click", () => context.selectStudy(entry.id));
		return row;
	});
	sortable(rows, queue.map((entry) => entry.id), (order) => context.send({ command: "reorder", args: [RESEARCH_QUEUE, order] }));
	box.append(...rows);
	return box;
}

/** Un elemento cliccabile che sceglie uno studio. */
function studyLink(id, context)
{
	const link = element("button", "studies-link", context.getText(id));
	link.addEventListener("click", () => context.selectStudy(id));
	return link;
}

/** Le informazioni dello studio scelto. */
function infoOf(info, context)
{
	const { getText } = context;
	const box = element("div", "page-info");
	if(!info)
	{
		box.append(element("div", "page-empty", getText("studiesChoose")));
		return box;
	}
	box.append(element("div", "page-heading", getText(info.id)));
	if(info.image)
	{
		const image = element("img", "page-illustration");
		image.src = info.image;
		box.append(image);
	}
	box.append(
		element("div", "page-text", getText(`${info.id}.description`)),
		element("div", "", getText(`studyStatus.${info.status}`)),
		element("div", "", getText("studyCost", { cost: amountsText(info.costPerPoint, getText) })),
		element("div", "", getText("studyPoints", { progress: info.progress, points: info.points })),
		element("div", "", turnsText(info.turnsLeft, getText))
	);
	// I requisiti contano solo per uno studio bloccato.
	if(info.requires)
	{
		const requires = element("div", "studies-requires", getText("studyRequires"));
		info.requires.studies.forEach((id) => requires.append(studyLink(id, context)));
		info.requires.discoveries.forEach((id) => requires.append(element("span", "studies-discovery", getText(id))));
		box.append(requires);
	}
	const unlocks = element("div", "studies-unlocks", getText("studyUnlocks"));
	for(const unlock of info.unlocks.buildings)
	{
		// L'immagine grande con il nome centrato sotto.
		const item = element("span", "studies-unlock studies-unlock-building");
		const image = element("img");
		image.src = unlock.image;
		item.append(image, element("span", "", getText(unlock.item)));
		unlocks.append(item);
	}
	info.unlocks.recipes.forEach((id) => unlocks.append(element("span", "studies-unlock", getText(id))));
	box.append(unlocks);
	return box;
}

/**
 * @param {HTMLElement} parent
 * @param {{ getText: Function, send: Function, togglePage: (page: string) => void, selectStudy: (id: string) => void,
 *   toggleStudyCollapse: (id: string) => void }} context
 */
export function mount(parent, context)
{
	const page = element("div", "studies-page");
	page.hidden = true;
	parent.append(page);
	let scroll = { left: 0, top: 0 };

	function render(studies)
	{
		// Il ridisegno non deve far perdere il punto dell'albero che si stava guardando.
		const previous = page.querySelector(".studies-tree");
		if(previous)
		{
			scroll = { left: previous.scrollLeft, top: previous.scrollTop };
		}
		const side = element("div", "page-side");
		side.append(infoOf(studies.info, context));
		const labs = facilitiesBox(studies.labs, { heading: "studiesLabs", empty: "studiesNoLabs", counts: "studiesLabCounts" }, context.getText);
		labs.classList.add("studies-labs");
		const tree = treeOf(studies.tree, context);
		page.replaceChildren(pageHeader("studies", "studiesTitle", context), labs, queueOf(studies.queue, context), side, tree);
		tree.scrollLeft = scroll.left;
		tree.scrollTop = scroll.top;
	}

	return {
		update(view)
		{
			page.hidden = !view.studies;
			if(view.studies)
			{
				render(view.studies);
			}
		},
		unmount()
		{
			page.remove();
		}
	};
}
