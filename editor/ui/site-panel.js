/**
 * Il pannello dello strumento dei siti: scelta del sito, seme, parametri dello strato mostrato,
 * statistiche e salvataggio. Non cambia nulla da sé: manda le intenzioni a `context`.
 */

import { getText } from "../../ui/shared/texts.js";
import { LAYERS, SHAPES } from "../../core/map/site-generator.js";

const PERCENTS = ["rough", "impervious", "inaccessible"];
const LABELS = {
	rough: "Accidentata %", impervious: "Impervia %", inaccessible: "Inaccessibile %", scale: "Scala", shape: "Forma"
};

/**
 * @param {HTMLElement} element
 * @param {{ siteIds: string[], onSelectSite: Function, onSelectLayer: Function, onSeed: Function,
 *   onParams: Function, onUseDefaults: Function, onOpenFolder: Function, onSave: Function, canOpenFolder: boolean }} context
 */
export function mount(element, context)
{
	const panel = document.createElement("div");
	panel.className = "site-panel";
	panel.innerHTML = `
		<label>Sito <select name="site"></select></label>
		<label>Seme <input name="seed" type="number" step="1"></label>
		<div class="layers"></div>
		<fieldset class="params">
			<legend></legend>
			<label><input name="defaults" type="checkbox"> usa i valori predefiniti</label>
			${PERCENTS.map((key) => `<label>${LABELS[key]} <input name="${key}" type="number" min="0" max="100"></label>`).join("")}
			<label>${LABELS.scale} <input name="scale" type="number" min="1"></label>
			<label>${LABELS.shape} <select name="shape">${Object.keys(SHAPES).map((shape) => `<option>${shape}</option>`).join("")}</select></label>
		</fieldset>
		<div class="stats"></div>
		<div class="actions">
			<button name="open">Apri cartella data/</button>
			<button name="save">Salva</button>
			<span class="message"></span>
		</div>`;
	element.append(panel);

	const field = (name) => panel.querySelector(`[name="${name}"]`);
	const siteSelect = field("site");
	siteSelect.innerHTML = context.siteIds.map((id) => `<option value="${id}">${getText(id)} (${id})</option>`).join("");
	const layerButtons = LAYERS.map((layer) =>
	{
		const button = document.createElement("button");
		button.textContent = getText(layer);
		button.addEventListener("click", () => context.onSelectLayer(layer));
		panel.querySelector(".layers").append(button);
		return button;
	});
	field("open").hidden = !context.canOpenFolder;

	siteSelect.addEventListener("change", () => context.onSelectSite(siteSelect.value));
	field("seed").addEventListener("change", () => context.onSeed(Number(field("seed").value)));
	field("defaults").addEventListener("change", () => context.onUseDefaults(field("defaults").checked));
	for(const name of [...PERCENTS, "scale", "shape"])
	{
		field(name).addEventListener("change", () =>
		{
			const value = name === "shape" ? field(name).value : Number(field(name).value);
			context.onParams({ [name]: value });
		});
	}
	field("open").addEventListener("click", () => context.onOpenFolder());
	field("save").addEventListener("click", () => context.onSave());

	return {
		/**
		 * @param {{ siteId: string, file: object, layer: string, params: object, usesDefaults: boolean,
		 *   stats: object, error: string|null, message: string, folderOpen: boolean }} view
		 */
		update(view)
		{
			siteSelect.value = view.siteId;
			field("seed").value = view.file.seed;
			layerButtons.forEach((button, index) => button.classList.toggle("selected", LAYERS[index] === view.layer));
			panel.querySelector("legend").textContent = getText(view.layer);
			field("defaults").checked = view.usesDefaults;
			for(const name of [...PERCENTS, "scale", "shape"])
			{
				field(name).value = view.params[name];
				field(name).disabled = view.usesDefaults;
			}
			field("save").textContent = view.folderOpen ? `Salva sites/${view.siteId}.json` : "Esporta il file";
			panel.querySelector(".message").textContent = view.message;
			panel.querySelector(".stats").innerHTML = view.error ? `<p class="error">${view.error}</p>` : statsHtml(view);
		},

		unmount()
		{
			panel.remove();
		}
	};
}

function statsHtml(view)
{
	const { stats, file, layer } = view;
	const terrain = stats.terrain[layer];
	const total = Object.values(terrain).reduce((sum, count) => sum + count, 0);
	const percent = (count) => `${Math.round(count * 100 / total)}%`;
	const seedNote = stats.seed === file.seed ? "" :
		`<p class="warning">Il seme ${file.seed} non dà un sito giocabile: si usa il ${stats.seed}.</p>`;
	const rule = (ok, text) => `<li class="${ok ? "ok" : "fail"}">${ok ? "✔" : "✖"} ${text}</li>`;
	return `
		${seedNote}
		<h3>Terreno (${getText(layer)})</h3>
		<table>${Object.entries(terrain).map(([name, count]) =>
			`<tr><td>${getText(name)}</td><td>${count}</td><td>${percent(count)}</td></tr>`).join("")}</table>
		<h3>Risorse</h3>
		<table>${Object.entries(stats.resources).map(([type, count]) =>
			`<tr><td>${getText(type)}</td><td>${count}</td></tr>`).join("")}</table>
		<h3>Regole dei siti giocabili</h3>
		<ul class="rules">
			${rule(stats.playable.landing, "zona d'atterraggio libera")}
			${rule(stats.playable.metalNear, "metallo vicino alla zona d'atterraggio")}
			${rule(stats.playable.noResourceOnBorder, "nessuna risorsa sul bordo")}
		</ul>`;
}
