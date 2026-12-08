/**
 * La mappa isometrica (docs/ui/ui.md, "Mappa isometrica"): disegno e input.
 *
 * Disegna la vista che riceve, senza decidere niente; le coordinate stanno in coordinates.js.
 * Si trascina per scorrere, la rotellina cambia lo zoom intorno al puntatore. Passando sopra il sito
 * la mappa dice alla schermata quale casella è sotto il puntatore; un clic senza trascinare piazza
 * l'edificio in anteprima, se si può.
 */

import { TILE, tileToWorld, toScreen, toTile, visibleTiles, zoomAt, centerOn } from "./coordinates.js";
import { terrainImage } from "../shared/images.js";

const ZOOM_MIN = 0.25;
const ZOOM_MAX = 2;
const ZOOM_STEP = 1.15;
/** Il verde dell'interfaccia di OutpostTLH (lo stesso di ui/style.css). */
const GREEN = "rgb(119, 207, 60)";
const GRID_COLOR = "rgba(119, 207, 60, 0.35)";
const GRID_MIN_ZOOM = 0.5;
const MISSING_TERRAIN = "rgb(10, 10, 10)";
const PREVIEW_OK = "rgba(119, 207, 60, 0.45)";
const PREVIEW_BAD = "rgba(220, 40, 30, 0.5)";
const PREVIEW_ALPHA = 0.7;
/** Oltre questi pixel il gesto è un trascinamento, non un clic. */
const CLICK_TOLERANCE = 4;

/** Il rombo di una casella, intorno al suo centro nel mondo. */
function addTile(path, center)
{
	path.moveTo(center.x - TILE.width / 2, center.y);
	path.lineTo(center.x, center.y - TILE.height / 2);
	path.lineTo(center.x + TILE.width / 2, center.y);
	path.lineTo(center.x, center.y + TILE.height / 2);
	path.closePath();
}

/** Da dietro in avanti: prima le caselle più in alto sullo schermo. */
const byDepth = (a, b) => (a.y - a.x) - (b.y - b.x) || (a.x + a.y) - (b.x + b.y);

/**
 * @param {HTMLElement} element
 * @param {{ images: Map<string, HTMLImageElement>, getText: Function, send: Function, hover: Function }} context
 */
export function mount(element, context)
{
	const canvas = document.createElement("canvas");
	canvas.className = "map";
	element.append(canvas);
	const ctx = canvas.getContext("2d");
	const patterns = new Map();
	let view = null;
	let camera = null;
	let drag = null;
	let hovered = null;
	let frame = 0;

	const viewport = () => ({ width: canvas.clientWidth, height: canvas.clientHeight });

	function pattern(path)
	{
		if(!patterns.has(path))
		{
			const image = context.images.get(path);
			patterns.set(path, image ? ctx.createPattern(image, "repeat") : MISSING_TERRAIN);
		}
		return patterns.get(path);
	}

	function redraw()
	{
		if(!frame)
		{
			frame = requestAnimationFrame(() =>
			{
				frame = 0;
				draw();
			});
		}
	}

	function draw()
	{
		const ratio = window.devicePixelRatio || 1;
		const { width, height } = viewport();
		if(canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio))
		{
			canvas.width = Math.round(width * ratio);
			canvas.height = Math.round(height * ratio);
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.fillStyle = "black";
		ctx.fillRect(0, 0, canvas.width, canvas.height);
		if(!view)
		{
			return;
		}
		// Da qui in poi si disegna in coordinate del mondo.
		const scale = ratio * camera.zoom;
		ctx.setTransform(scale, 0, 0, scale, -camera.x * scale, -camera.y * scale);
		drawTerrain();
		drawPreviewTiles();
		drawSprites();
		drawLandingZones(ratio);
		drawProblem(ratio);
	}

	/** Un solo tracciato per spianatura, riempito con l'immagine del terreno. */
	function drawTerrain()
	{
		const { size, cells, terrain, layer } = view.map;
		const range = visibleTiles(camera, viewport(), size);
		const paths = new Map();
		// Da lontano la griglia non si distingue e costa: si disegna solo da vicino.
		const grid = camera.zoom >= GRID_MIN_ZOOM ? new Path2D() : null;
		for(let x = range.x0; x <= range.x1; x++)
		{
			for(let y = range.y0; y <= range.y1; y++)
			{
				const leveling = cells[x + y * size.x];
				if(!paths.has(leveling))
				{
					paths.set(leveling, new Path2D());
				}
				const center = tileToWorld({ x, y });
				addTile(paths.get(leveling), center);
				if(grid)
				{
					addTile(grid, center);
				}
			}
		}
		for(const [leveling, path] of paths)
		{
			ctx.fillStyle = pattern(terrainImage(terrain, layer, leveling));
			ctx.fill(path);
		}
		if(grid)
		{
			ctx.strokeStyle = GRID_COLOR;
			ctx.lineWidth = 0.6;
			ctx.stroke(grid);
		}
	}

	/** Le caselle dell'anteprima: verdi se ci si può costruire, rosse se no. */
	function drawPreviewTiles()
	{
		const preview = view.placement?.preview;
		if(!preview)
		{
			return;
		}
		for(const ok of [true, false])
		{
			const path = new Path2D();
			preview.tiles.filter((tile) => tile.ok === ok).forEach((tile) => addTile(path, tileToWorld(tile)));
			ctx.fillStyle = ok ? PREVIEW_OK : PREVIEW_BAD;
			ctx.fill(path);
		}
	}

	/** Edifici, cantieri e immagini dell'anteprima, appoggiati sul fondo della loro casella come in OutpostTLH. */
	function drawSprites()
	{
		const preview = (view.placement?.preview?.sprites ?? []).map((sprite) => ({ ...sprite, ghost: true }));
		for(const sprite of [...view.buildings, ...preview].sort(byDepth))
		{
			const image = context.images.get(sprite.image);
			if(!image)
			{
				continue;
			}
			const center = tileToWorld(sprite);
			ctx.globalAlpha = sprite.ghost ? PREVIEW_ALPHA : 1;
			ctx.drawImage(image, center.x - TILE.width / 2, center.y + TILE.height / 2 - image.height);
		}
		ctx.globalAlpha = 1;
	}

	/** Il motivo per cui non si può piazzare, sopra la casella sotto il puntatore. Si disegna in pixel dello schermo. */
	function drawProblem(ratio)
	{
		const { problem } = view.placement?.preview ?? {};
		if(!problem || !hovered)
		{
			return;
		}
		ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
		const point = toScreen(hovered, camera);
		const text = context.getText(problem.reason, problem.data);
		ctx.font = "bold 16px sans-serif";
		ctx.textAlign = "center";
		ctx.textBaseline = "bottom";
		ctx.lineWidth = 4;
		ctx.strokeStyle = "black";
		ctx.strokeText(text, point.x, point.y - 60);
		ctx.fillStyle = "rgb(255, 90, 70)";
		ctx.fillText(text, point.x, point.y - 60);
	}

	/** Cerchi numerati: il cerchio è nel piano del sito, quindi sullo schermo è un'ellisse. */
	function drawLandingZones(ratio)
	{
		for(const zone of view.landingZones)
		{
			ctx.save();
			// Da casella a mondo: x' = W/2·x + W/2·y, y' = −H/2·x + H/2·y.
			ctx.transform(TILE.width / 2, -TILE.height / 2, TILE.width / 2, TILE.height / 2, 0, 0);
			ctx.beginPath();
			ctx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2);
			ctx.restore();
			ctx.lineWidth = 6 / camera.zoom;
			ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
			ctx.stroke();
			ctx.lineWidth = 3 / camera.zoom;
			ctx.strokeStyle = GREEN;
			ctx.stroke();
		}
		// I numeri in pixel dello schermo, sempre della stessa grandezza.
		ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
		ctx.font = "bold 22px sans-serif";
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		for(const zone of view.landingZones)
		{
			// Il punto più alto dell'ellisse: sul cerchio, nella direzione (1, −1).
			const top = toScreen({ x: zone.x + zone.radius * Math.SQRT1_2, y: zone.y - zone.radius * Math.SQRT1_2 }, camera);
			ctx.lineWidth = 4;
			ctx.strokeStyle = "black";
			ctx.strokeText(String(zone.rank), top.x, top.y);
			ctx.fillStyle = GREEN;
			ctx.fillText(String(zone.rank), top.x, top.y);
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
		drag = { x: event.clientX, y: event.clientY, start: { x: event.clientX, y: event.clientY }, moved: false };
		canvas.setPointerCapture(event.pointerId);
	}

	function onPointerMove(event)
	{
		if(!camera)
		{
			return;
		}
		if(!drag)
		{
			reportHover(siteTileUnder(event));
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
		const click = drag && !drag.moved;
		drag = null;
		const placement = view?.placement;
		const tile = camera && view ? siteTileUnder(event) : null;
		if(click && placement && tile)
		{
			context.send({ command: "place", args: [placement.item, tile, placement.layer] });
		}
	}

	function onWheel(event)
	{
		if(!camera)
		{
			return;
		}
		event.preventDefault();
		const zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, camera.zoom * (event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP)));
		const rect = canvas.getBoundingClientRect();
		camera = zoomAt(camera, { x: event.clientX - rect.left, y: event.clientY - rect.top }, zoom);
		redraw();
	}

	canvas.addEventListener("pointerdown", onPointerDown);
	canvas.addEventListener("pointermove", onPointerMove);
	canvas.addEventListener("pointerup", onPointerUp);
	canvas.addEventListener("pointerleave", () => reportHover(null));
	canvas.addEventListener("wheel", onWheel, { passive: false });
	window.addEventListener("resize", redraw);

	return {
		update(next)
		{
			view = next;
			if(!camera)
			{
				// La prima volta: al centro della zona migliore, altrimenti al centro del sito.
				const target = view.landingZones[0] ?? { x: view.map.size.x / 2, y: view.map.size.y / 2 };
				camera = centerOn(target, viewport(), 0.5);
			}
			redraw();
		},
		unmount()
		{
			cancelAnimationFrame(frame);
			window.removeEventListener("resize", redraw);
			canvas.remove();
		}
	};
}
