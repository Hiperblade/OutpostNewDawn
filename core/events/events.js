/**
 * Gli eventi (docs/core/events.md): imprevisti duraturi o istantanei. Ogni evento ha un innesco (probabilità per turno,
 * `scaledBy`, condizioni, `once`) e degli effetti dell'elenco chiuso (effects.js). Nuovi eventi partono alla fine del
 * turno con effetto dal turno dopo; gli eventi in corso agiscono all'inizio di ogni turno.
 *
 * Lo stato sta in `state.events` = { active, happened, recovery }: gli eventi in corso
 * `{ id, duration, turnsLeft, intensity, environment?, stopped?, area? }`, gli id di quelli già partiti (per `once`)
 * e i turni in cui, dopo un'epidemia, si guarisce più facilmente.
 */

import { MEASURES, isMet } from "../mission/measures/index.js";
import { environmentFactor } from "./environment.js";
import { EFFECTS, amountOf, targetsOf } from "./effects.js";

/** Lo stato degli eventi a inizio partita. */
export const initialEvents = () => ({ active: [], happened: [], recovery: 0 });

/**
 * Gli eventi di una missione: quelli standard di data/events.json, se la missione non li spegne (`events: false`),
 * con sopra i suoi (`missionEvents`), che aggiungono eventi o ne sostituiscono di standard con lo stesso id.
 */
export function eventsOf(data, mission)
{
	return { ...(mission.events === false ? {} : data.events), ...mission.missionEvents };
}

/** Se l'evento in corso agisce già: parte il turno dopo la sua partenza. */
const isActing = (state, entry) => entry.from <= state.turn;

/** Gli eventi in corso che agiscono già in questo turno. */
export const actingEvents = (state) => state.events.active.filter((entry) => isActing(state, entry));

/** Se l'evento è istantaneo: agisce una volta sola, il turno dopo la partenza. */
const isInstant = (event) => event.duration === 0;

/** Il valore di una condizione dell'innesco: la misura con i suoi parametri. */
function conditionValue(state, data, report, { measure, params })
{
	const { defaults, measure: measureOf } = MEASURES[measure];
	return measureOf(state, { ...defaults.params, ...params }, data, report);
}

/** Se tutte le condizioni dell'innesco sono vere. */
const conditionsMet = (state, data, report, event) => (event.trigger.conditions ?? [])
	.every((condition) => isMet(condition, conditionValue(state, data, report, condition)));

/** Il bersaglio di un effetto che lo sceglie, se l'evento ne ha uno: il suo selettore, o null. */
const targetOf = (event) => event.effects.find((effect) => EFFECTS[effect.effect].targeted)?.target ?? null;

/**
 * La probabilità per turno: quella dell'innesco, per il fattore del modificatore `scaledBy`; negli eventi istantanei con
 * bersaglio fra gli edifici, per la somma del rischio dei bersagli possibili. Al massimo 1.
 */
function chanceOf(state, data, event, targets)
{
	const { probability, scaledBy } = event.trigger;
	const environment = scaledBy ? environmentFactor(state, scaledBy) : 1;
	const target = targetOf(event);
	const risk = isInstant(event) && target && !target.resource ? targets.reduce((total, each) => total + each.weight, 0) : 1;
	return Math.min(1, probability * environment * risk);
}

/** Se l'evento è `once` ed è già successo: non partirà più. */
const isUsedUp = (state, id, event) => Boolean(event.trigger.once) && state.events.happened.includes(id);

/** Se l'evento può partire: non già in corso se è duraturo, non già successo se è `once`, condizioni vere. */
function canStart(state, data, report, id, event)
{
	return !isUsedUp(state, id, event)
		&& !(!isInstant(event) && state.events.active.some((entry) => entry.id === id))
		&& conditionsMet(state, data, report, event);
}

/** Il contesto degli effetti, con `startEvent` per gli eventi che ne avviano altri. */
function effectContext(state, context, events)
{
	const effects = { ...context, addFact: (fact) => context.report.facts.push(fact) };
	effects.startEvent = (id) => startEvent(state, effects, id, events[id]);
	return effects;
}

/** Fa partire un evento: durata e intensità estratte, bersagli scelti, il fatto `eventStarted` (`eventHappened` se istantaneo). */
function startEvent(state, context, id, event)
{
	const duration = amountOf(event.duration, context.random);
	// Agisce dal turno dopo: anche un evento avviato da un altro, all'inizio di un turno, aspetta il prossimo.
	const entry = { id, from: state.turn + 1, duration, turnsLeft: duration, intensity: amountOf(event.intensity ?? 1, context.random) };
	context.addFact(isInstant(event) ? { type: "eventHappened", event: id } : { type: "eventStarted", event: id, turns: duration });
	event.effects.forEach((effect) => EFFECTS[effect.effect].start?.(state, context, entry, effect));
	state.events.active.push(entry);
	if(!state.events.happened.includes(id))
	{
		state.events.happened.push(id);
	}
}

/** Finisce un evento: lo toglie, chiama la fine degli effetti, e il fatto `eventEnded` per quelli duraturi. */
function endEvent(state, context, entry, event)
{
	state.events.active.splice(state.events.active.indexOf(entry), 1);
	if(!isInstant(event))
	{
		context.addFact({ type: "eventEnded", event: entry.id });
	}
	event.effects.forEach((effect) => EFFECTS[effect.effect].end?.(state, context, entry, effect));
}

/**
 * Il passo Eventi in corso, all'inizio del turno: gli istantanei agiscono e finiscono; i duraturi agiscono e contano un
 * turno in meno, e finiscono il turno dopo l'ultimo. Gli effetti che durano (modificatori, edifici fermi) valgono
 * finché l'evento è in corso.
 */
export function activeEventsStep(state, context)
{
	const events = eventsOf(context.data, context.mission);
	const effects = effectContext(state, context, events);
	state.events.recovery = Math.max(0, state.events.recovery - 1);
	for(const entry of state.events.active.filter((each) => isActing(state, each)))
	{
		const event = events[entry.id];
		if(!isInstant(event) && entry.turnsLeft === 0)
		{
			endEvent(state, effects, entry, event);
			continue;
		}
		event.effects.forEach((effect) => EFFECTS[effect.effect].apply?.(state, effects, entry, effect));
		entry.turnsLeft -= 1;
		if(isInstant(event))
		{
			endEvent(state, effects, entry, event);
		}
	}
}

/**
 * Il passo Nuovi eventi, alla fine del turno, con il resoconto del turno: ogni evento che può partire parte con la sua
 * probabilità. Un evento che sceglie un bersaglio parte solo se ce n'è uno.
 */
export function newEventsStep(state, context)
{
	const { data, mission, report, random } = context;
	const events = eventsOf(data, mission);
	const effects = effectContext(state, context, events);
	for(const [id, event] of Object.entries(events))
	{
		if(!canStart(state, data, report, id, event))
		{
			continue;
		}
		const target = targetOf(event);
		const targets = target ? targetsOf(state, data, target, report.work) : [];
		if(target && targets.length === 0)
		{
			continue;
		}
		if(random.next() < chanceOf(state, data, event, targets))
		{
			startEvent(state, effects, id, event);
		}
	}
}

/** Gli edifici fermati dagli eventi in corso, per id. */
export const stoppedByEvents = (state) => new Set(actingEvents(state).flatMap((entry) => entry.stopped ?? []));

/** Il fattore della guarigione spontanea: doppia nei turni dopo un'epidemia. */
export const recoveryFactor = (state) => (state.events.recovery > 0 ? 2 : 1);

/**
 * Gli eventi per l'interfaccia: quelli in corso con i turni rimasti, e i conti alla rovescia delle condizioni visibili
 * (`visible: true` su una condizione `turn` "atLeast") degli eventi che possono ancora partire.
 * @returns {{ active: { event: string, turnsLeft: number }[], countdowns: { event: string, turns: number }[] }}
 */
export function eventsStatus(state, data, mission)
{
	const events = eventsOf(data, mission);
	const active = state.events.active.filter((entry) => !isInstant(events[entry.id]))
		.map((entry) => ({ event: entry.id, turnsLeft: entry.turnsLeft }));
	const countdowns = Object.entries(events)
		.filter(([id, event]) => !isUsedUp(state, id, event) && !active.some((each) => each.event === id))
		.flatMap(([id, event]) => (event.trigger.conditions ?? [])
			.filter((condition) => condition.visible && condition.measure === "turn" && (condition.compare ?? "atLeast") === "atLeast" && condition.value > state.turn)
			.map((condition) => ({ event: id, turns: condition.value - state.turn })));
	return { active, countdowns };
}
