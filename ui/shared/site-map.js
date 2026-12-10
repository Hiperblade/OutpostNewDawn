/**
 * Il sito visto dall'alto come nella minimappa di OutpostTLH (docs/ui/ui.md, "Minimappa"): la foto del sito, con la
 * casella (x, y) nel punto (y, size.x − x), cioè con le x che salgono verso l'alto e le y che vanno a destra; sopra, i
 * segnalatori delle risorse, con una forma per tipo, e gli edifici come punti. La usano la minimappa della partita e la
 * scheda Mappa dell'editor. La geometria è pura e testata.
 */

/** La forma dei segnalatori per tipo di risorsa: la forma aiuta chi distingue male i colori. */
const MARKER_SHAPES = { metal: "circle", mineral: "diamond", radioactive: "triangle", fumarole: "square", alienNest: "cross", pointOfInterest: "star" };
const MARKER_SIZE = 4;
const BUILDING_COLOR = "#00FFFF";

/**
 * La forma della mappa per un sito di `size` caselle in un riquadro di `width` × `height` pixel: la più grande che ci
 * sta, al centro. Senza `height` il riquadro è alto quanto la mappa.
 */
export function siteMapLayout(size, width, height = Infinity)
{
	const scale = Math.min(width / size.y, height / size.x);
	const box = { width, height: Number.isFinite(height) ? height : size.x * scale };
	const left = (box.width - size.y * scale) / 2;
	const top = (box.height - size.x * scale) / 2;
	return { size, scale, left, top, ...box };
}

/** Il centro di una casella sulla mappa; vale anche per una casella frazionaria. */
export const tileToSiteMap = ({ size, scale, left, top }, tile) =>
	({ x: left + (tile.y + 0.5) * scale, y: top + (size.x - tile.x - 0.5) * scale });

/** La casella sotto un punto della mappa. */
export const siteMapToTile = ({ size, scale, left, top }, point) =>
	({ x: Math.floor(size.x - (point.y - top) / scale), y: Math.floor((point.x - left) / scale) });

/** Il tracciato di un segnalatore. */
function markerPath(ctx, shape, { x, y })
{
	const r = MARKER_SIZE;
	ctx.beginPath();
	if(shape === "diamond")
	{
		ctx.moveTo(x, y - r - 1); ctx.lineTo(x + r + 1, y); ctx.lineTo(x, y + r + 1); ctx.lineTo(x - r - 1, y);
	}
	else if(shape === "triangle")
	{
		ctx.moveTo(x, y - r - 1); ctx.lineTo(x + r + 1, y + r); ctx.lineTo(x - r - 1, y + r);
	}
	else if(shape === "square")
	{
		ctx.rect(x - r, y - r, r * 2, r * 2);
	}
	else if(shape === "star")
	{
		for(let k = 0; k < 10; k++)
		{
			const radius = k % 2 === 0 ? r + 3 : r;
			const angle = -Math.PI / 2 + k * Math.PI / 5;
			ctx[k === 0 ? "moveTo" : "lineTo"](x + radius * Math.cos(angle), y + radius * Math.sin(angle));
		}
	}
	else if(shape === "cross")
	{
		ctx.moveTo(x - r, y - r - 1); ctx.lineTo(x + r + 1, y + r); ctx.lineTo(x + r, y + r + 1); ctx.lineTo(x - r - 1, y - r);
		ctx.moveTo(x + r, y - r - 1); ctx.lineTo(x + r + 1, y - r); ctx.lineTo(x - r, y + r + 1); ctx.lineTo(x - r - 1, y + r);
	}
	else
	{
		ctx.arc(x, y, r, 0, Math.PI * 2);
	}
	ctx.closePath();
}

/**
 * Disegna la mappa sul contesto, già scalato ai pixel CSS.
 * @param {{ background: CanvasImageSource | null, planet?: { x, y, radius, image: CanvasImageSource } | null,
 *   markers: { x, y, type, color }[], buildings: { x, y }[] }} content `background`: la foto del sito, o null (fondo
 *   nero); `planet`: sulla mappa orbitale il pianeta, un disco di `radius` caselle
 */
export function drawSiteMap(ctx, layout, { background, planet = null, markers, buildings })
{
	ctx.fillStyle = "black";
	ctx.fillRect(0, 0, layout.width, layout.height);
	if(background)
	{
		ctx.drawImage(background, layout.left, layout.top, layout.size.y * layout.scale, layout.size.x * layout.scale);
	}
	if(planet)
	{
		const center = tileToSiteMap(layout, planet);
		const radius = planet.radius * layout.scale;
		ctx.drawImage(planet.image, center.x - radius, center.y - radius, radius * 2, radius * 2);
	}
	ctx.fillStyle = BUILDING_COLOR;
	for(const building of buildings)
	{
		const point = tileToSiteMap(layout, building);
		ctx.fillRect(point.x - 1, point.y - 1, 2, 2);
	}
	for(const marker of markers)
	{
		const shape = MARKER_SHAPES[marker.type] ?? "circle";
		markerPath(ctx, shape, tileToSiteMap(layout, marker));
		ctx.fillStyle = marker.color;
		ctx.fill();
		// La stella è sottile: un contorno largo la coprirebbe.
		ctx.lineWidth = shape === "star" ? 1 : 2;
		ctx.strokeStyle = "#000";
		ctx.stroke();
	}
}
