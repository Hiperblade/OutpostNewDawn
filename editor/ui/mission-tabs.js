/**
 * Le schede dell'editor di una missione (docs/editor/editor.md, "Schede"): ognuna disegna il suo contenuto, costruito
 * da editor-view.js, e chiama `change({ path, value })` per ogni modifica, che diventa un passo di annulla e ripeti.
 */

import { element, button } from "../../ui/shared/dom.js";
import { minimap } from "../../ui/shared/minimap.js";
import { textField, numberField, selectField, checkField, section } from "./fields.js";
import { newObjective, newStage, newEvent, withPlanet } from "../core/missions.js";

/** Le scelte di un elenco di id, col nome tradotto. */
const named = (ids, getText, prefix = "") => ids.map((id) => ({ value: id, text: getText(`${prefix}${id}`) }));

/** L'elenco con l'elemento `index` spostato di `step` (-1 su, +1 giù). */
function moved(list, index, step)
{
	const copy = [...list];
	const [item] = copy.splice(index, 1);
	copy.splice(Math.max(0, Math.min(copy.length, index + step)), 0, item);
	return copy;
}

/** Il valore di un campo facoltativo: null lo toglie dal file. */
const optional = (value) => (value === null ? undefined : value);

function general(content, { mission, data, getText, change })
{
	const set = (field) => (value) => change({ path: [field], value: optional(value) });
	return [
		textField(getText("editorId"), content.id, set("id")),
		textField(getText("editorMissionTitle"), content.title, set("title")),
		textField(getText("editorPresentation"), content.presentation, set("presentation"), { multiline: true }),
		// Cambiare pianeta sceglie il suo primo sito: un solo passo da annullare.
		selectField(getText("editorPlanet"), named(content.planets, getText), content.planet, (planet) => change({ path: [], value: withPlanet(mission, data, planet) })),
		selectField(getText("editorSite"), named(content.sites, getText), content.site, set("site")),
		numberField(getText("editorTurnLimit"), content.turnLimit, set("turnLimit"), { placeholder: getText("editorNone"), step: "1" })
	];
}

/** Un obiettivo con i suoi campi; `path` è dove sta nel file. */
function objectiveFields(objective, path, context)
{
	const { getText, change, view } = context;
	const set = (field) => (value) => change({ path: [...path, field], value: optional(value) });
	const param = ({ name, options, required, value, placeholder }) =>
	{
		const label = required ? getText("editorRequired", { name: getText(`param.${name}`) }) : getText(`param.${name}`);
		const onChange = (next) => change({ path: [...path, "params", name], value: optional(next) });
		return options === null
			? numberField(label, value, onChange, { placeholder: placeholder ?? "" })
			: selectField(label, options.map((option) => ({ value: option, text: getText(typeof option === "boolean" ? `editor.${option}` : option) })), value, onChange,
				{ empty: placeholder === null ? getText("editorAny") : getText("editorDefault", { value: placeholder }) });
	};
	const box = element("div", "objective");
	box.append(
		selectField(getText("editorMeasure"), named(view.measures, getText, "measure."), objective.measure,
			(measure) => change({ path, value: newObjective(measure) })),
		...objective.params.map(param),
		selectField(getText("editorCompare"), named(view.compares, getText, "compare."), objective.compare, set("compare")),
		numberField(getText("editorValue"), objective.value, set("value"), { placeholder: objective.placeholder ?? "" }),
		numberField(getText("editorForTurns"), objective.forTurns, set("forTurns"), { step: "1" }),
		selectField(getText("editorOutcome"), named(view.outcomes, getText, "outcome."), objective.outcome, set("outcome")),
		checkField(getText("editorShowSteps"), objective.showSteps, set("showSteps"))
	);
	return box;
}

/** Un elenco di obiettivi, con Togli per ognuno e Aggiungi in fondo. */
function objectiveList(objectives, path, list, context)
{
	const { getText, change } = context;
	return [
		...objectives.map((objective, index) =>
		{
			const box = objectiveFields(objective, [...path, index], context);
			box.append(button("", getText("editorRemove"), () => change({ path, value: list.filter((_, i) => i !== index) })));
			return box;
		}),
		button("", getText("editorAddObjective"), () => change({ path, value: [...list, newObjective()] }))
	];
}

function stages(content, context)
{
	const { mission, getText, change } = context;
	const all = mission.stages ?? [];
	const setStages = (value) => change({ path: ["stages"], value });
	return [
		...content.stages.map((stage, index) => section(getText("editorStage", { number: index + 1 }), [
			button("", getText("editorUp"), () => setStages(moved(all, index, -1)), index === 0),
			button("", getText("editorDown"), () => setStages(moved(all, index, 1)), index === all.length - 1),
			button("", getText("editorRemove"), () => setStages(all.filter((_, i) => i !== index))),
			textField(getText("editorStageTitle"), stage.title, (value) => change({ path: ["stages", index, "title"], value })),
			textField(getText("editorStageText"), stage.text, (value) => change({ path: ["stages", index, "text"], value }), { multiline: true }),
			...objectiveList(stage.objectives, ["stages", index, "objectives"], all[index].objectives ?? [], context)
		], "stage")),
		button("", getText("editorAddStage"), () => setStages([...all, newStage()])),
		section(getText("editorAlways"), objectiveList(content.always, ["always"], mission.always ?? [], context), "stage")
	];
}

/** Un elenco di id rimossi, con Togli per ognuno e una scelta per aggiungerne. */
function excludedList(title, ids, options, path, { getText, change })
{
	return section(title, [
		...ids.map((id) =>
		{
			const row = element("div", "row", getText(id));
			row.append(button("", getText("editorRemove"), () => change({ path, value: ids.filter((each) => each !== id) })));
			return row;
		}),
		selectField(getText("editorAdd"), named(options.filter((id) => !ids.includes(id)), getText), null,
			(id) => change({ path, value: [...ids, id] }), { empty: "—" })
	]);
}

function studies(content, context)
{
	const { getText, change, view } = context;
	const tree = element("div", "study-tree");
	tree.style.setProperty("--columns", content.columns);
	tree.style.setProperty("--rows", content.rows);
	for(const node of content.nodes)
	{
		const box = element("div", `study ${node.status}`);
		box.style.setProperty("--column", node.column);
		box.style.setProperty("--row", node.row);
		box.title = getText(`startState.${node.status}`);
		box.append(
			element("div", "study-name", getText(node.id)),
			selectField("", named(view.startStates, getText, "startState."), node.chosen,
				(value) => change({ path: ["studies", node.id], value: optional(value) }), { empty: getText("editorFromData") })
		);
		tree.append(box);
	}
	return [
		tree,
		excludedList(getText("editorExcludedBuildings"), content.excluded.buildings, content.buildings, ["excluded", "buildings"], context),
		excludedList(getText("editorExcludedRecipes"), content.excluded.recipes, content.recipes, ["excluded", "recipes"], context)
	];
}

function events(content, context)
{
	const { data, getText, change } = context;
	let newId = "";
	const idField = textField(getText("editorEventId"), "", (value) => { newId = value.trim(); });
	return [
		checkField(getText("editorEventsOn"), content.enabled, (on) => change({ path: ["events"], value: on ? undefined : false })),
		section(getText("editorStandardEvents"), content.standard.map(({ id, replaced }) =>
		{
			const row = element("div", "row", getText(id));
			row.append(replaced
				? element("span", "muted", getText("editorReplaced"))
				: button("", getText("editorReplace"), () => change({ path: ["missionEvents", id], value: structuredClone(data.events[id]) })));
			return row;
		})),
		section(getText("editorOwnEvents"), [
			element("div", "muted", getText("editorEventJson")),
			...content.own.map(({ id, text }) =>
			{
				const box = section(id, [
					textField("", text, (value, control) =>
					{
						try
						{
							change({ path: ["missionEvents", id], value: JSON.parse(value) });
						}
						catch(error)
						{
							// Il testo resta nel campo, segnato, finché non è un JSON.
							control.classList.add("invalid");
							control.title = getText("editorBadJson", { problem: error.message });
						}
					}, { multiline: true }),
					button("", getText("editorRemove"), () => change({ path: ["missionEvents", id], value: undefined }))
				], "event");
				return box;
			}),
			idField,
			button("", getText("editorNewEvent"), () => newId && change({ path: ["missionEvents", newId], value: newEvent() }))
		])
	];
}

function environment(content, { getText, change })
{
	return content.modifiers.map(({ modifier, base, value }) =>
		numberField(getText("editorModifier", { modifier: getText(`environment.${modifier}`), base }), value,
			(next) => change({ path: ["environment", modifier], value: optional(next) }), { placeholder: String(base), step: "1" }));
}

function map(content, { data, getText, change })
{
	return [
		minimap(content.preview, data),
		section(getText("editorOrbitSlots"), content.orbits.map(({ orbit, base, value }) =>
			numberField(getText(orbit), value, (next) => change({ path: ["orbitSlots", orbit], value: optional(next) }),
				{ placeholder: getText("editorDefault", { value: base }), step: "1" })))
	];
}

function cargo(content, { mission, getText, change })
{
	const choosable = mission.choosableCargo ?? [];
	return content.categories.map(({ category, choosable: chosen, items, used, max }) => section(getText(category), [
		checkField(getText("editorChoosable"), chosen, (on) => change({
			path: ["choosableCargo"], value: on ? [...choosable, category] : choosable.filter((each) => each !== category)
		})),
		...items.map(({ item, amount }) => numberField(getText(item), amount,
			(next) => change({ path: ["cargo", item], value: next ? next : undefined }), { step: "1" })),
		element("div", used > max ? "error" : "muted", getText("editorWeight", { used, max }))
	]));
}

/** Chi disegna ogni scheda. */
const TAB_RENDERERS = { general, stages, studies, events, environment, map, cargo };

/**
 * Il contenuto della scheda aperta.
 * @param {object} view missionEditorView
 * @param {{ mission: object, data: object, getText: Function, change: Function }} context
 */
export function tabContent(view, context)
{
	const box = element("div", `tab-content tab-${view.tab}`);
	if(view.content === null)
	{
		box.append(element("div", "muted", context.getText("editorNeedsSite")));
	}
	else
	{
		box.append(...TAB_RENDERERS[view.tab](view.content, { ...context, view }));
	}
	return box;
}
