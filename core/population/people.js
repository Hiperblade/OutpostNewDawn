/**
 * Le persone della colonia (docs/core/population.md). Ogni persona ha il suo stato: tipo (`born`, `awakened`, `clone`),
 * turno di nascita, istruzione, sana o malata. Il modulo le conserva in `state.population.cohorts`: ogni Generazione
 * (glossario) vi è divisa in insiemi di persone uguali, dello stesso tipo e con la stessa istruzione,
 * { kind, born, education, sick, count }, dove `born` è il turno di nascita e `sick` quanti dell'insieme sono malati; è un dettaglio interno: fuori si usano solo le funzioni del modulo e il censimento.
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

/** Le persone della colonia, come insiemi di persone uguali. */
export const cohortsOf = (state) => state.population.cohorts;

/** L'età delle persone nel turno dello stato. */
export const ageOf = (state, cohort) => state.turn - cohort.born;

/** La fase di vita delle persone nel turno dello stato. */
export const phaseOf = (state, rules, cohort) => lifePhase(ageOf(state, cohort), cohort.education, rules);

/** Le persone sono cloni: non sono coloni. */
export const isClone = (cohort) => cohort.kind === "clone";

/** Le persone sane dell'insieme. */
export const healthyOf = (cohort) => cohort.count - cohort.sick;

/**
 * Fa arrivare `count` persone di un tipo alla fine del turno: adulte e istruite a `awakenedAge` anni (`grownUp`),
 * oppure bambini a 0 anni senza istruzione.
 * @param {"awakened"|"clone"|"born"} kind
 */
export function addPeople(state, rules, kind, count, grownUp)
{
	const { students, university } = rules.educationLevels;
	const age = grownUp ? rules.awakenedAge : 0;
	state.population.cohorts.push({ kind, born: state.turn + 1 - age, education: grownUp ? students + university : 0, sick: 0, count });
}

/** Toglie gli insiemi rimasti senza nessuno. */
function dropEmpty(state)
{
	state.population.cohorts = state.population.cohorts.filter((cohort) => cohort.count > 0);
}

/**
 * Toglie una persona da uno degli insiemi, scelta a caso col generatore della partita: fra i malati se ce ne sono,
 * altrimenti fra tutti; ogni insieme pesa quanto le persone che ha.
 */
export function removeOne(state, cohorts, random)
{
	const sickOnly = cohorts.some((cohort) => cohort.sick > 0);
	const weight = (cohort) => (sickOnly ? cohort.sick : cohort.count);
	let pick = Math.floor(random.next() * cohorts.reduce((total, cohort) => total + weight(cohort), 0));
	const chosen = cohorts.find((cohort) =>
	{
		pick -= weight(cohort);
		return pick < 0;
	});
	chosen.count -= 1;
	if(sickOnly)
	{
		chosen.sick -= 1;
	}
	dropEmpty(state);
}

/**
 * Toglie `count` persone scelte a caso fra tutte, coloni e cloni, sane o malate, col generatore della partita.
 * @returns quante ne ha tolte: meno di `count` se non ce n'erano abbastanza
 */
export function removeAnyone(state, count, random)
{
	let removed = 0;
	for(; removed < count; removed++)
	{
		const people = state.population.cohorts.reduce((total, cohort) => total + cohort.count, 0);
		if(people === 0)
		{
			break;
		}
		let pick = Math.floor(random.next() * people);
		const chosen = state.population.cohorts.find((cohort) =>
		{
			pick -= cohort.count;
			return pick < 0;
		});
		// Nell'insieme scelto, i primi `sick` sono malati.
		const sick = pick + chosen.count < chosen.sick ? 1 : 0;
		removeFrom(state, chosen, 1 - sick, sick);
	}
	return removed;
}

/** Toglie da un insieme `healthy` persone sane e `sick` malate. */
export function removeFrom(state, cohort, healthy, sick)
{
	cohort.count -= healthy + sick;
	cohort.sick -= sick;
	dropEmpty(state);
}

/**
 * Fa salire di un livello l'istruzione di `count` persone sane dell'insieme: se non sono tutte, quelle che imparano
 * passano all'insieme col livello dopo.
 */
export function educate(state, cohort, count)
{
	if(count <= 0)
	{
		return;
	}
	if(count === cohort.count)
	{
		cohort.education += 1;
		return;
	}
	cohort.count -= count;
	const next = state.population.cohorts.find((each) => each.kind === cohort.kind && each.born === cohort.born && each.education === cohort.education + 1);
	if(next)
	{
		next.count += count;
	}
	else
	{
		state.population.cohorts.push({ ...cohort, education: cohort.education + 1, sick: 0, count });
	}
}
