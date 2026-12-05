/**
 * Le immagini da caricare (docs/ui/ui.md, "Immagini").
 *
 * L'elenco si ricava dai dati: parti e cantieri degli edifici, risorse e i loro aspetti, pianeti, foto dei siti.
 * Più un piccolo elenco fisso per l'interfaccia. Non c'è un elenco scritto a mano.
 */

/** Immagini dell'interfaccia che non dipendono dai dati. */
const INTERFACE_IMAGES = [];

/**
 * Tutti i percorsi delle immagini, senza ripetizioni.
 * @param {object} data i dati caricati
 * @returns {string[]}
 */
export function imageList(data)
{
	const paths = new Set(INTERFACE_IMAGES.map((file) => `images/interface/${file}`));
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
	}
	for(const site of Object.values(data.sites))
	{
		add("planets/sites", site.photo);
	}
	return [...paths];
}
