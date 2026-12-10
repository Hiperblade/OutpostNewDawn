/**
 * Il disegno della mappa isometrica (docs/ui/ui.md, "Mappa isometrica"): riceve la vista, la telecamera e la casella
 * sotto il puntatore e disegna, senza decidere niente. L'input sta in map-view.js, le coordinate in coordinates.js.
 * Le caselle nascoste del sottosuolo e della profondità restano nere.
 */

import { TILE, tileToWorld, toScreen, visibleTiles } from "./coordinates.js";

/** Il verde dell'interfaccia di OutpostTLH (lo stesso di ui/style.css). */
const GREEN = "rgb(119, 207, 60)";
const GRID_COLOR = "rgba(119, 207, 60, 0.35)";
const GRID_MIN_ZOOM = 0.5;
const MISSING_TERRAIN = "rgb(10, 10, 10)";
const PREVIEW_OK = "rgba(119, 207, 60, 0.45)";
const PREVIEW_BAD = "rgba(220, 40, 30, 0.5)";
const PREVIEW_ALPHA = 0.7;
const DISCONNECTED_COLOR = "rgb(230, 40, 30)";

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
 * @param {HTMLCanvasElement} canvas
 * @param {{ images: Map<string, HTMLImageElement>, getText: Function }} context
 * @returns {(view: object, camera: object, hovered: object | null) => void} disegna tutto
 */
export function createDrawing(canvas, context)
{
	const ctx = canvas.getContext("2d");
	const patterns = new Map();
	/** Le caselle rivelate dello strato, come insieme; si rifà solo quando la vista ne porta un elenco nuovo. */
	let revealed = { list: null, set: null };
	let view = null;
	let camera = null;
	let hovered = null;

	const viewport = () => ({ width: canvas.clientWidth, height: canvas.clientHeight });

	/** Il riempimento con l'immagine del terreno, creato una volta per immagine. */
	function pattern(path)
	{
		if(!patterns.has(path))
		{
			const image = context.images.get(path);
			patterns.set(path, image ? ctx.createPattern(image, "repeat") : MISSING_TERRAIN);
		}
		return patterns.get(path);
	}

	/** Tutto da capo: terreno, anteprima, edifici e robot, zone di atterraggio, motivo del piazzamento. */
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
		drawBorders();
		drawPlanet();
		drawPreviewTiles();
		drawSprites();
		drawLandingZones(ratio);
		drawProblem(ratio);
	}

	/** Se la casella si vede: in superficie tutte, sotto solo quelle rivelate. */
	function isShown(x, y)
	{
		if(view.map.revealed === null)
		{
			return true;
		}
		if(revealed.list !== view.map.revealed)
		{
			revealed = { list: view.map.revealed, set: new Set(view.map.revealed) };
		}
		return revealed.set.has(x + y * view.map.size.x);
	}

	/** Un solo tracciato per spianatura, riempito con l'immagine del terreno; le caselle nascoste restano nere. */
	function drawTerrain()
	{
		const { size, cells, terrainImages } = view.map;
		const range = visibleTiles(camera, viewport(), size);
		const paths = new Map();
		// Da lontano la griglia non si distingue e costa: si disegna solo da vicino.
		const grid = camera.zoom >= GRID_MIN_ZOOM ? new Path2D() : null;
		for(let x = range.x0; x <= range.x1; x++)
		{
			for(let y = range.y0; y <= range.y1; y++)
			{
				if(!isShown(x, y))
				{
					continue;
				}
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
			ctx.fillStyle = pattern(terrainImages[leveling]);
			ctx.fill(path);
		}
		if(grid)
		{
			ctx.strokeStyle = GRID_COLOR;
			ctx.lineWidth = 0.6;
			ctx.stroke(grid);
		}
	}

	/** I bordi lungo i due lati inferiori del sito, appena fuori: a sinistra le caselle x = -1, a destra y = size.y. */
	function drawBorders()
	{
		const borders = view.map.borders;
		const left = borders && context.images.get(borders.left);
		const right = borders && context.images.get(borders.right);
		if(!left || !right)
		{
			return;
		}
		const { size } = view.map;
		const place = (image, tile) =>
		{
			const center = tileToWorld(tile);
			ctx.drawImage(image, center.x - image.width / 2, center.y - image.height / 2);
		};
		for(let y = 0; y < size.y; y++)
		{
			place(left, { x: -1, y });
		}
		for(let x = 0; x < size.x; x++)
		{
			place(right, { x, y: size.y });
		}
	}

	/**
	 * Il pianeta al centro della mappa orbitale, come una semisfera appoggiata sul piano: l'immagine resta rotonda,
	 * larga quanto il cerchio delle sue caselle visto in prospettiva; sopra il centro si vede la cupola intera, sotto la
	 * si taglia con l'impronta sul piano (un'ellisse), senza schiacciarla.
	 */
	function drawPlanet()
	{
		const planet = view.map.planet;
		const image = planet && context.images.get(planet.image);
		if(!image)
		{
			return;
		}
		const center = tileToWorld(planet);
		const half = { x: planet.radius * TILE.width / Math.SQRT2, y: planet.radius * TILE.height / Math.SQRT2 };
		ctx.save();
		ctx.beginPath();
		// La cupola, da sinistra a destra passando in alto; poi l'impronta, da destra a sinistra passando in basso.
		ctx.arc(center.x, center.y, half.x, Math.PI, 0);
		ctx.ellipse(center.x, center.y, half.x, half.y, 0, 0, Math.PI);
		ctx.closePath();
		ctx.clip();
		ctx.drawImage(image, center.x - half.x, center.y - half.x, half.x * 2, half.x * 2);
		ctx.restore();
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

	/** Giacimenti, edifici, cantieri e immagini dell'anteprima, appoggiati sul fondo della loro casella come in OutpostTLH. */
	function drawSprites()
	{
		const preview = (view.placement?.preview?.sprites ?? []).map((sprite) => ({ ...sprite, ghost: true }));
		for(const sprite of [...view.resources, ...view.buildings, ...view.robots, ...preview].sort(byDepth))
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
		view.buildings.filter((sprite) => sprite.disconnected).forEach(drawDisconnected);
	}

	/** Il segnale di edificio scollegato: un cerchio rosso con il punto esclamativo, sopra l'edificio. */
	function drawDisconnected(sprite)
	{
		const center = tileToWorld(sprite);
		const y = center.y - TILE.height * 1.2;
		ctx.beginPath();
		ctx.arc(center.x, y, 9, 0, Math.PI * 2);
		ctx.fillStyle = DISCONNECTED_COLOR;
		ctx.fill();
		ctx.lineWidth = 1.5;
		ctx.strokeStyle = "white";
		ctx.stroke();
		ctx.fillStyle = "white";
		ctx.font = "bold 14px sans-serif";
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		ctx.fillText("!", center.x, y + 1);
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

	return (nextView, nextCamera, nextHovered) =>
	{
		view = nextView;
		camera = nextCamera;
		hovered = nextHovered;
		draw();
	};
}
