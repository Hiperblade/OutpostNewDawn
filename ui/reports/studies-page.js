/**
 * Il pannello degli studi (docs/ui/ui.md, "Pannello degli studi"), sopra la mappa: la coda a sinistra, il riepilogo
 * dei laboratori e le informazioni dello studio scelto a destra, l'albero degli studi in basso. Mostra la vista
 * `view.studies` e manda le intenzioni enqueue, dequeue e reorder.
 */

import { element, bar } from "../shared/dom.js";
import { RESEARCH_QUEUE } from "../../core/game/game.js";

/** Le misure dell'albero, in pixel: una colonna e una riga per studio. */
const COLUMN_WIDTH = 190;
const ROW_HEIGHT = 96;
const NODE_WIDTH = 150;
const NODE_HEIGHT = 74;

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
		item.append(element("div", "studies-node-name", context.getText(node.id)));
		const thumbnails = element("div", "studies-node-unlocks");
		for(const unlock of node.unlocks)
		{
			const image = element("img");
			image.src = unlock.image;
			image.title = context.getText(unlock.item);
			thumbnails.append(image);
		}
		item.append(thumbnails);
		item.title = context.getText(`studyStatus.${node.status}`);
		item.addEventListener("click", () => context.selectStudy(node.id));
		item.addEventListener("dblclick", () => toggleQueue(node, context.send));
		canvas.append(item);
	}
	box.append(canvas);
	return box;
}

/** I turni stimati, o un trattino se nel turno previsto lo studio non avanza. */
const turnsText = (turnsLeft, getText) => (turnsLeft === null ? "—" : getText("studyTurns", { turns: turnsLeft }));

/** La coda: si riordina trascinando le righe. */
function queueOf(queue, context)
{
	const box = element("div", "studies-queue");
	box.append(element("div", "studies-heading", context.getText("studiesQueue")));
	if(queue.length === 0)
	{
		box.append(element("div", "studies-empty", context.getText("studiesQueueEmpty")));
	}
	let dragged = null;
	queue.forEach((entry, index) =>
	{
		const row = element("div", "studies-queue-row");
		row.draggable = true;
		row.append(
			element("div", "studies-queue-name", context.getText(entry.id)),
			bar(entry.percent / 100, "fill-ok"),
			element("div", "studies-queue-turns", `${entry.progress}/${entry.points} · ${turnsText(entry.turnsLeft, context.getText)}`)
		);
		row.addEventListener("click", () => context.selectStudy(entry.id));
		row.addEventListener("dragstart", (event) =>
		{
			dragged = index;
			event.dataTransfer.effectAllowed = "move";
		});
		row.addEventListener("dragover", (event) => event.preventDefault());
		row.addEventListener("drop", (event) =>
		{
			event.preventDefault();
			if(dragged === null || dragged === index)
			{
				return;
			}
			const order = queue.map((each) => each.id);
			const [moved] = order.splice(dragged, 1);
			order.splice(index, 0, moved);
			context.send({ command: "reorder", args: [RESEARCH_QUEUE, order] });
		});
		box.append(row);
	});
	return box;
}

/** Il riepilogo dei laboratori: per unità, prodotte e usate nel turno e laboratori attivi, fermi o a riposo. */
function labsOf(labs, { getText })
{
	const box = element("div", "studies-labs");
	box.append(element("div", "studies-heading", getText("studiesLabs")));
	if(labs.length === 0)
	{
		box.append(element("div", "studies-empty", getText("studiesNoLabs")));
	}
	labs.forEach((lab) => box.append(element("div", "studies-lab", getText("studiesLab", lab))));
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
	const box = element("div", "studies-info");
	if(!info)
	{
		box.append(element("div", "studies-empty", getText("studiesChoose")));
		return box;
	}
	box.append(element("div", "studies-heading", getText(info.id)));
	if(info.image)
	{
		const image = element("img", "studies-illustration");
		image.src = info.image;
		box.append(image);
	}
	const cost = Object.entries(info.costPerPoint).map(([unit, amount]) => `${amount} ${getText(unit)}`).join(", ");
	box.append(
		element("div", "studies-text", getText(`${info.id}.description`)),
		element("div", "", getText(`studyStatus.${info.status}`)),
		element("div", "", getText("studyCost", { cost })),
		element("div", "", getText("studyPoints", { progress: info.progress, points: info.points })),
		element("div", "", turnsText(info.turnsLeft, getText))
	);
	const requires = element("div", "studies-requires", getText("studyRequires"));
	info.requires.studies.forEach((id) => requires.append(studyLink(id, context)));
	info.requires.discoveries.forEach((id) => requires.append(element("span", "studies-discovery", getText(id))));
	const unlocks = element("div", "studies-unlocks", getText("studyUnlocks"));
	for(const unlock of info.unlocks.buildings)
	{
		const item = element("span", "studies-unlock");
		const image = element("img");
		image.src = unlock.image;
		item.append(image, element("span", "", getText(unlock.item)));
		unlocks.append(item);
	}
	info.unlocks.recipes.forEach((id) => unlocks.append(element("span", "studies-unlock", getText(id))));
	box.append(requires, unlocks);
	return box;
}

/**
 * @param {HTMLElement} parent
 * @param {{ getText: Function, send: Function, toggleStudies: Function, selectStudy: (id: string) => void }} context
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
		const header = element("div", "report-header");
		const close = element("button", "report-close", "×");
		close.title = context.getText("reportClose");
		close.addEventListener("click", () => context.toggleStudies());
		header.append(element("span", "report-title", context.getText("studiesTitle")), close);
		const side = element("div", "studies-side");
		side.append(labsOf(studies.labs, context), infoOf(studies.info, context));
		const tree = treeOf(studies.tree, context);
		page.replaceChildren(header, queueOf(studies.queue, context), side, tree);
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
