/**
 * Le persone della colonia (docs/core/population.md). Ogni persona ha il suo stato: tipo (`born`, `awakened`, `clone`),
 * turno di nascita, istruzione, sana o malata. Il modulo le conserva in `state.population.people` come lotti di
 * persone uguali { kind, born, education, sick, count }, dove `sick` è quanti del lotto sono malati; è un dettaglio
 * interno: fuori si usano solo le funzioni di qui e il censimento.
 *
 * La fase di vita non si memorizza: la calcola `lifePhase` dall'età e dall'istruzione.
 */

/** Le fasi di vita, dalla più giovane. */
export const LIFE_PHASES = ["infant", "student", "universityStudent", "worker", "retiree"];

/**
 * La fase di vita di una persona: l'unica funzione che la calcola.
 * @param {number} age in turni
 * @param {number} education i livelli di istruzione raggiunti
 * @param {object} rules `data.population`
 * @returns {"infant"|"student"|"universityStudent"|"worker"|"retiree"}
 */
export function lifePhase(age, education, rules)
{
	const { students, university } = rules.educationLevels;
	if(age < rules.infantsUntil)
	{
		return "infant";
	}
	if(age >= rules.retireAfter)
	{
		return "retiree";
	}
	if(education < students)
	{
		return "student";
	}
	return education < students + university ? "universityStudent" : "worker";
}

/** I lotti di persone della colonia. */
export const batchesOf = (state) => state.population.people;

/** La fase di vita di un lotto nel turno dello stato. */
export const phaseOf = (state, rules, batch) => lifePhase(state.turn - batch.born, batch.education, rules);

/** Il lotto è di cloni: non sono coloni. */
export const isClone = (batch) => batch.kind === "clone";

/**
 * Aggiunge `count` persone adulte e istruite di un tipo, che arrivano alla fine del turno all'età `age`.
 * @param {"awakened"|"clone"} kind
 */
export function addAdults(state, rules, kind, count, age)
{
	const { students, university } = rules.educationLevels;
	state.population.people.push({ kind, born: state.turn + 1 - age, education: students + university, sick: 0, count });
}

/**
 * Toglie una persona da uno dei lotti, scelta a caso col generatore della partita: fra i malati se ce ne sono,
 * altrimenti fra tutti; ogni lotto pesa quanto le persone che ha.
 */
export function removeOne(state, batches, random)
{
	const sickOnly = batches.some((batch) => batch.sick > 0);
	const weight = (batch) => (sickOnly ? batch.sick : batch.count);
	let pick = Math.floor(random.next() * batches.reduce((total, batch) => total + weight(batch), 0));
	const chosen = batches.find((batch) =>
	{
		pick -= weight(batch);
		return pick < 0;
	});
	chosen.count -= 1;
	if(sickOnly)
	{
		chosen.sick -= 1;
	}
	if(chosen.count === 0)
	{
		state.population.people.splice(state.population.people.indexOf(chosen), 1);
	}
}
