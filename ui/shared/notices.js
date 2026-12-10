/**
 * Quale fatto del resoconto va dove (docs/ui/ui.md, "Fatti del turno"): i pericoli negli avvisi brevi e in rosso
 * nelle Notifiche, gli avvisi in giallo, il resto come informazione. Lo decide questa tabella, non le viste.
 */

/** I fatti che sono pericoli: inizio di un evento, cibo in esaurimento, distruzioni e morti. */
const DANGERS = ["eventStarted", "eventHappened", "satelliteExpiring", "foodShortage", "buildingDestroyed", "peopleKilled", "starvationDeaths", "autosaveFailed", "campaignSaveFailed"];

/** I fatti che sono avvisi: qualcosa non va, ma non è un pericolo immediato. */
const WARNINGS = ["satelliteExpired", 
	"eventDamage", "buildingsStopped", "peopleInfected", "terrainChanged", "illnessDeaths", "colonistsSick", "clonesExpiring",
	"clonesExpired", "constructionStalled", "disconnected", "maintenanceDamage", "materialsLost", "robotsWaiting", "productionBlocked"
];

/** I fatti che non si notificano: li mostrano già altre parti dell'interfaccia. */
const HIDDEN = ["tilesRevealed"];

/** Il livello di un fatto: "danger", "warning" o "info". */
export function noticeLevel(type)
{
	return DANGERS.includes(type) ? "danger" : WARNINGS.includes(type) ? "warning" : "info";
}

const ORDER = ["danger", "warning", "info"];

/**
 * Le notifiche di un turno: i fatti con il loro livello, i pericoli per primi.
 * @returns {{ level: "danger" | "warning" | "info", fact: object }[]}
 */
export function noticesOf(facts)
{
	return facts.filter((fact) => !HIDDEN.includes(fact.type))
		.map((fact) => ({ level: noticeLevel(fact.type), fact }))
		.sort((first, second) => ORDER.indexOf(first.level) - ORDER.indexOf(second.level));
}

/** I fatti con un testo diverso secondo i campi: un punto di interesse della missione si nomina. */
const VARIANTS = { pointExplored: (fact) => (fact.name ? (fact.text ? "pointExploredStory" : "pointExploredNamed") : "pointExplored") };

/** Il testo di un fatto: il testo del suo tipo con i suoi campi (i nomi degli id li traduce getText). */
export const noticeText = (fact, getText) => getText(VARIANTS[fact.type]?.(fact) ?? fact.type, fact);

/** Gli avvisi brevi di un turno: solo i pericoli. */
export const toastsOf = (facts) => noticesOf(facts).filter((notice) => notice.level === "danger");

/** Se fra le notifiche c'è un pericolo: la sezione Notifiche ha il bordo rosso. */
export const hasDanger = (notices) => notices.some((notice) => notice.level === "danger");
