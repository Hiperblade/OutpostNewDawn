/**
 * Le immagini da caricare (docs/ui/ui.md, "Immagini").
 *
 * L'elenco si ricava dai dati: parti e cantieri degli edifici, risorse e i loro aspetti, pianeti, foto dei siti,
 * terreno di ogni tipo di pianeta, illustrazioni degli studi.
 * Più un piccolo elenco fisso per l'interfaccia. Non c'è un elenco scritto a mano.
 */

import { LAYERS, LEVELING, morphology } from "../../core/game/game.js";
import { TOOLS, BUTTON_BASES, BUILDINGS_BUTTON, PAGES, SAVES_BUTTON, MUSIC_ICONS, END_TURN_BUTTON, PRECEDENCE_IMAGES, interfaceImage } from "./tools.js";
import { STEP_BUTTONS } from "./layers.js";

/**
 * L'immagine di una casella: tipo di pianeta, strato e spianatura (il numero di core/map, LEVELING).
 * @returns {string}
 */
export function terrainImage(planetType, layer, leveling)
{
	return `images/planets/terrains/terrain_${planetType}_${layer}_${morphology(leveling)}.png`;
}

/** Il terreno stellato della mappa orbitale, uguale su ogni pianeta. */
export const ORBIT_TERRAIN = "images/planets/terrains/terrain_orbit.png";

/** L'immagine di un pianeta, dal nome scritto nei dati; la mappa orbitale la mette al centro. */
export const planetImage = (image) => `images/planets/${image}`;

/** I file di un'immagine scritta nei dati: uno solo, o tutte le varianti ({ default, ns, ew }, come i condotti). */
const imageFiles = (image) => (typeof image === "string" ? [image] : Object.values(image ?? {}));

/**
 * L'immagine di un edificio o di un cantiere, dal nome scritto nei dati (docs/data/buildings.md).
 * Un'immagine con varianti ({ default, ns, ew }, come i condotti) usa la prima variante che comprende
 * tutti i lati collegati: la fine di una linea nord-sud ha l'immagine `ns`. Altrimenti quella di base.
 * @param {string | Record<string, string>} image
 * @param {string} [sides] i lati collegati, nell'ordine n, e, s, w
 * @returns {string}
 */
export function buildingImage(image, sides = "")
{
	if(typeof image === "string")
	{
		return `images/buildings/${image}`;
	}
	const variant = sides && Object.keys(image).find((name) => name !== "default" && [...sides].every((side) => name.includes(side)));
	return `images/buildings/${image[variant] ?? image.default}`;
}

/** L'immagine del cantiere delle parti sotto lo strato più alto di un edificio, per strato. */
const LOWER_SITE_IMAGES = { underground: "site_underground.gif", deep: "site_deep.gif" };

/** L'immagine del cantiere di una parte sotto lo strato più alto, come nome di file. */
export const lowerSiteImage = (layer) => LOWER_SITE_IMAGES[layer];

/** L'immagine delle Macerie, per strato. */
const DEBRIS_IMAGES = { surface: "ruin_surface.gif", underground: "ruin_underground.gif", deep: "ruin_deep.gif" };

/** L'immagine delle Macerie in uno strato. */
export const debrisImage = (layer) => buildingImage(DEBRIS_IMAGES[layer]);

/** L'illustrazione di uno studio o di una ricetta, dal nome scritto nei dati; null se non ne ha. */
export const illustrationImage = (image) => (image ? `images/illustrations/${image}` : null);

/** La foto di un sito, dal nome scritto nei dati dei siti. */
export const sitePhoto = (photo) => `images/planets/sites/${photo}`;

/** L'immagine di un giacimento, dal nome scritto nei dati delle risorse. */
export const resourceImage = (image) => `images/resources/${image}`;

/** Le immagini dei robot al lavoro. */
const ROBOT_IMAGES = { dozer: "RoboDozer.gif", digger: "RoboDigger.gif", miner: "RoboMiner.gif", explorer: "RoboExplorer.gif" };

/** L'immagine di un robot al lavoro. */
export function robotImage(type)
{
	return interfaceImage(ROBOT_IMAGES[type]);
}

/** I bordi verdi lungo i due lati inferiori del sito, come in OutpostTLH. */
export const MAP_BORDERS = { left: interfaceImage("tileBorder_left.gif"), right: interfaceImage("tileBorder_right.gif") };

/** Immagini dell'interfaccia che non dipendono dai dati: robot, fondi e icone dei pulsanti, Su e Giù. */
const INTERFACE_IMAGES = [
	...Object.values(ROBOT_IMAGES),
	...BUTTON_BASES,
	...Object.values(TOOLS).map((tool) => tool.icon),
	BUILDINGS_BUTTON.icon,
	...Object.values(PAGES).map((page) => page.icon),
	SAVES_BUTTON.icon,
	...Object.values(MUSIC_ICONS),
	...Object.values(END_TURN_BUTTON.images),
	...Object.values(PRECEDENCE_IMAGES),
	...Object.values(STEP_BUTTONS).flatMap((button) => Object.values(button.images))
];

/**
 * Tutti i percorsi delle immagini, senza ripetizioni.
 * @param {object} data i dati caricati
 * @returns {string[]}
 */
export function imageList(data)
{
	const paths = new Set([...INTERFACE_IMAGES.map(interfaceImage), ...Object.values(MAP_BORDERS), ORBIT_TERRAIN, ...LAYERS.map(debrisImage),
		...Object.values(LOWER_SITE_IMAGES).map((image) => buildingImage(image))]);
	const add = (folder, image) =>
	{
		imageFiles(image).forEach((file) => paths.add(`images/${folder}/${file}`));
	};

	for(const building of Object.values(data.buildings))
	{
		building.placement.parts.forEach((part) => add("buildings", part.image));
		add("buildings", building.construction?.image);
	}
	for(const resource of Object.values(data.resources))
	{
		add("resources", resource.image);
		add("resources", resource.aspects);
	}
	for(const planet of data.planets.planets)
	{
		add("planets", planet.image);
		for(const layer of LAYERS)
		{
			Object.values(LEVELING).forEach((leveling) => paths.add(terrainImage(planet.type, layer, leveling)));
		}
	}
	for(const site of Object.values(data.sites))
	{
		add("planets/sites", site.photo);
	}
	for(const item of [...Object.values(data.studies ?? {}), ...Object.values(data.recipes ?? {})])
	{
		add("illustrations", item.image);
	}
	return [...paths];
}

/**
 * Carica le immagini nel browser.
 * @param {string[]} paths
 * @returns {Promise<Map<string, HTMLImageElement>>} percorso → immagine; quelle che non si caricano mancano
 */
export async function loadImages(paths)
{
	const entries = await Promise.all(paths.map((path) => new Promise((resolve) =>
	{
		const image = new Image();
		image.onload = () => resolve([path, image]);
		image.onerror = () =>
		{
			console.warn(`immagine mancante: ${path}`);
			resolve(null);
		};
		image.src = path;
	})));
	return new Map(entries.filter(Boolean));
}
