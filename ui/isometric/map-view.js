/**
 * La mappa isometrica (docs/ui/ui.md, "Mappa isometrica"): la vista e il suo input. Il disegno sta in
 * map-drawing.js, le coordinate in coordinates.js.
 *
 * Si trascina per scorrere (col tasto centrale sempre, col sinistro se non si sta tracciando una linea),
 * la rotellina cambia lo zoom intorno al puntatore, fino alle dimensioni reali delle immagini. Passando sopra il sito la mappa dice alla schermata
 * quale casella è sotto il puntatore; un clic senza trascinare piazza ciò che è in anteprima. Con il Condotto
 * il tasto sinistro traccia una linea e al rilascio si piazzano le caselle verdi. Il tasto destro annulla.
 * Senza niente da piazzare, un clic seleziona la casella per il pannello; su un condotto verticale porta anche
 * allo strato dove conduce. Quando la vista chiede di centrare una casella (`focus`, per esempio da un clic nel
 * Report) la telecamera va lì. In alto a destra la minimappa: un clic sposta lì la vista. Il sito e la mappa orbitale hanno ciascuno la sua telecamera: cambiando strato fra i
 * tre del sito resta dov'è; la prima volta sulla mappa orbitale è centrata sul pianeta.
 */

import { toTile, zoomAt, centerOn, centerOnPoint, maxZoom } from "./coordinates.js";
import { ORBIT } from "../shared/layers.js";
import { createDrawing } from "./map-drawing.js";
import { mountMinimap } from "./minimap.js";

const ZOOM_MIN = 0.25;
const ZOOM_STEP = 1.15;
const LEFT_BUTTON = 0;
const MIDDLE_BUTTON = 1;
/** Oltre questi pixel il gesto è un trascinamento, non un clic. */
const CLICK_TOLERANCE = 4;

/**
 * @param {HTMLElement} element
 * @param {{ images: Map<string, HTMLImageElement>, getText: Function, send: Function, hover: Function,
 *   setLineStart: Function, selectLayer: Function, select: Function, cancel: Function }} context
 */
export function mount(element, context)
{
	const canvas = document.createElement("canvas");
	canvas.className = "map";
	element.append(canvas);
	const draw = createDrawing(canvas, context);
	let view = null;
	let camera = null;
	/** La mappa che si guarda (il sito, o la mappa orbitale `ORBIT`) e la telecamera lasciata sull'altra. */
	const SITE = "site";
	let map = SITE;
	const cameras = {};
	let drag = null;
	let hovered = null;
	/** Mentre si traccia una linea di condotti. */
	let tracing = false;
	let frame = 0;
	/** L'ultima richiesta di centrare già eseguita. */
	let focusSerial = 0;

	const viewport = () => ({ width: canvas.clientWidth, height: canvas.clientHeight });
	// Un clic sulla minimappa mette al centro il punto scelto.
	const minimap = mountMinimap(element, (world) =>
	{
		camera = centerOnPoint(world, viewport(), camera.zoom);
		redraw();
	});

	function redraw()
	{
		if(!frame)
		{
			frame = requestAnimationFrame(() =>
			{
				frame = 0;
				draw(view, camera, hovered);
				if(view && camera)
				{
					minimap.draw(view.minimap, camera, viewport());
				}
			});
		}
	}

	/** La casella del sito sotto il puntatore, o null fuori dal sito. */
	function siteTileUnder(event)
	{
		const rect = canvas.getBoundingClientRect();
		const tile = toTile({ x: event.clientX - rect.left, y: event.clientY - rect.top }, camera);
		const { size } = view.map;
		return tile.x >= 0 && tile.y >= 0 && tile.x < size.x && tile.y < size.y ? tile : null;
	}

	/** Dice alla schermata la casella sotto il puntatore, solo quando cambia. */
	function reportHover(tile)
	{
		if(tile?.x !== hovered?.x || tile?.y !== hovered?.y)
		{
			hovered = tile;
			context.hover(tile);
		}
	}

	function onPointerDown(event)
	{
		canvas.setPointerCapture(event.pointerId);
		if(event.button === LEFT_BUTTON && view?.placement?.mode === "line")
		{
			const tile = siteTileUnder(event);
			if(tile)
			{
				tracing = true;
				reportHover(tile);
				context.setLineStart(tile);
			}
			return;
		}
		if(event.button !== LEFT_BUTTON && event.button !== MIDDLE_BUTTON)
		{
			return;
		}
		drag = { x: event.clientX, y: event.clientY, start: { x: event.clientX, y: event.clientY }, moved: false, button: event.button };
	}

	function onPointerMove(event)
	{
		if(!camera)
		{
			return;
		}
		if(!drag)
		{
			const tile = siteTileUnder(event);
			// Mentre si traccia, fuori dal sito la linea resta dov'era.
			if(tile || !tracing)
			{
				reportHover(tile);
			}
			return;
		}
		drag.moved ||= Math.hypot(event.clientX - drag.start.x, event.clientY - drag.start.y) > CLICK_TOLERANCE;
		camera = {
			...camera,
			x: camera.x - (event.clientX - drag.x) / camera.zoom,
			y: camera.y - (event.clientY - drag.y) / camera.zoom
		};
		drag = { ...drag, x: event.clientX, y: event.clientY };
		redraw();
	}

	function onPointerUp(event)
	{
		if(tracing)
		{
			tracing = false;
			const { item, layer, preview } = view.placement ?? {};
			// Si piazzano le caselle verdi della linea, in ordine.
			for(const tile of preview?.tiles.filter((each) => each.ok) ?? [])
			{
				context.send({ command: "place", args: [item, { x: tile.x, y: tile.y }, layer] });
			}
			context.setLineStart(null);
			return;
		}
		const click = drag && !drag.moved && drag.button === LEFT_BUTTON;
		drag = null;
		const placement = view?.placement;
		const tile = camera && view ? siteTileUnder(event) : null;
		if(click && placement && tile)
		{
			context.send({ command: "place", args: [placement.item, tile, placement.layer] });
		}
		else if(click && tile)
		{
			// Senza niente da piazzare il clic seleziona la casella; sul condotto verticale cambia anche strato.
			context.select(tile);
			const passage = view.buildings.find((sprite) => sprite.passage && sprite.x === tile.x && sprite.y === tile.y);
			if(passage)
			{
				context.selectLayer(passage.passage);
			}
		}
	}

	function onWheel(event)
	{
		if(!camera)
		{
			return;
		}
		event.preventDefault();
		const zoom = Math.min(maxZoom(window.devicePixelRatio || 1), Math.max(ZOOM_MIN, camera.zoom * (event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP)));
		const rect = canvas.getBoundingClientRect();
		camera = zoomAt(camera, { x: event.clientX - rect.left, y: event.clientY - rect.top }, zoom);
		redraw();
	}

	canvas.addEventListener("pointerdown", onPointerDown);
	canvas.addEventListener("pointermove", onPointerMove);
	canvas.addEventListener("pointerup", onPointerUp);
	canvas.addEventListener("pointerleave", () =>
	{
		if(!tracing)
		{
			reportHover(null);
		}
	});
	canvas.addEventListener("contextmenu", (event) =>
	{
		event.preventDefault();
		context.cancel();
	});
	canvas.addEventListener("wheel", onWheel, { passive: false });
	window.addEventListener("resize", redraw);

	return {
		update(next)
		{
			view = next;
			canvas.classList.toggle("tracing", view.placement?.mode === "line");
			const shown = view.map.layer === ORBIT ? ORBIT : SITE;
			if(shown !== map)
			{
				cameras[map] = camera;
				camera = cameras[shown] ?? null;
				map = shown;
			}
			if(!camera)
			{
				// La prima volta: al centro della zona migliore, altrimenti al centro della mappa (sull'orbita, il pianeta).
				const target = view.landingZones[0] ?? { x: view.map.size.x / 2, y: view.map.size.y / 2 };
				// Lo zoom di partenza non supera quello massimo dello schermo.
				camera = centerOn(target, viewport(), Math.min(0.5, maxZoom(window.devicePixelRatio || 1)));
			}
			if(view.focus && view.focus.serial !== focusSerial)
			{
				focusSerial = view.focus.serial;
				camera = centerOn(view.focus, viewport(), camera.zoom);
			}
			redraw();
		},
		unmount()
		{
			cancelAnimationFrame(frame);
			window.removeEventListener("resize", redraw);
			minimap.unmount();
			canvas.remove();
		}
	};
}
