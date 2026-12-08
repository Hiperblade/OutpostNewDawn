/**
 * Il pannello dell'edificio (docs/ui/ui.md, "Pannello dell'edificio"), in basso a sinistra sopra la barra
 * degli strumenti. Mostra la casella selezionata: l'edificio che c'è (immagine, nome, stato, avanzamento
 * del cantiere, integrità) o la casella stessa (morfologia, turni di Ruspa, risorsa).
 */

const STATUS_TEXTS = { construction: "statusConstruction", active: "statusActive", disconnected: "statusDisconnected" };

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
				getText("panelIntegrity", { integrity: panel.integrity, max: panel.maxIntegrity })
			]
		};
	}
	if(panel.hidden)
	{
		return { lines: [getText("panelHidden")] };
	}
	return {
		title: getText(panel.morphology),
		lines: [
			getText("panelLeveling", { turns: panel.leveling }),
			panel.resource ? getText("panelResource", { resource: panel.resource }) : getText("panelNoResource")
		]
	};
}

/**
 * @param {HTMLElement} element
 * @param {{ getText: Function }} context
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
			const children = lines.map((text) =>
			{
				const line = document.createElement("div");
				line.textContent = text;
				return line;
			});
			if(title)
			{
				const heading = document.createElement("div");
				heading.className = "building-panel-title";
				heading.textContent = title;
				children.unshift(heading);
			}
			if(image)
			{
				const picture = document.createElement("img");
				picture.src = image;
				children.unshift(picture);
			}
			box.replaceChildren(...children);
		},
		unmount()
		{
			box.remove();
		}
	};
}
