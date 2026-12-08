/**
 * Le immagini da caricare (docs/ui/ui.md, "Immagini").
 *
 * L'elenco si ricava dai dati: parti e cantieri degli edifici, risorse e i loro aspetti, pianeti, foto dei siti,
 * terreno di ogni tipo di pianeta.
 * Più un piccolo elenco fisso per l'interfaccia. Non c'è un elenco scritto a mano.
 */

import { LAYERS, LEVELING, morphology } from "../../core/map/site-generator.js";
import { TOOLS, BUTTON_BASES, STEP_BUTTONS, interfaceImage } from "./tools.js";

/**
 * L'immagine di una casella: tipo di pianeta, strato e spianatura (il numero di core/map, LEVELING).
 * @returns {string}
 */
export function terrainImage(planetType, layer, leveling)
{
	return `images/planets/terrains/terrain_${planetType}_${layer}_${morphology(leveling)}.png`;
}

/**
 * L'immagine di un edificio o di un cantiere, dal nome scritto nei dati (docs/data/buildings.md).
 * Un'immagine con varianti ({ default, ns, ew }, come i condotti) usa quella dei lati collegati, se c'è,
 * altrimenti quella di base.
 * @param {string | Record<string, string>} image
 * @param {string} [sides] i lati collegati, nell'ordine n, e, s, w
 * @returns {string}
 */
export function buildingImage(image, sides = "")
{
	return `images/buildings/${typeof image === "string" ? image : image[sides] ?? image.default}`;
}

/** L'immagine di un giacimento, dal nome scritto nei dati delle risorse. */
export const resourceImage = (image) => `images/resources/${image}`;

/** Le immagini dei robot al lavoro. */
const ROBOT_IMAGES = { dozer: "RoboDozer.gif" };

/** L'immagine di un robot al lavoro. */
export function robotImage(type)
{
	return interfaceImage(ROBOT_IMAGES[type]);
}

/** Immagini dell'interfaccia che non dipendono dai dati: robot, fondi e icone dei pulsanti, Su e Giù. */
const INTERFACE_IMAGES = [
	...Object.values(ROBOT_IMAGES),
	...BUTTON_BASES,
	...Object.values(TOOLS).map((tool) => tool.icon),
	...Object.values(STEP_BUTTONS).flatMap((button) => Object.values(button.images))
];

/**
 * Tutti i percorsi delle immagini, senza ripetizioni.
 * @param {object} data i dati caricati
 * @returns {string[]}
 */
export function imageList(data)
{
	const paths = new Set(INTERFACE_IMAGES.map(interfaceImage));
	const add = (folder, image) =>
	{
		// Un'immagine può avere varianti, come i condotti: { default, ns, ew }.
		const files = typeof image === "string" ? [image] : Object.values(image ?? {});
		files.forEach((file) => paths.add(`images/${folder}/${file}`));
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
