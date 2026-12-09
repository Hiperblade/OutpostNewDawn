/**
 * Le condizioni di vita per il Report (docs/ui/reports.md, "Condizioni di vita"): un bisogno per riga, con il
 * disponibile, il necessario e gli edifici che producono ciò che lo soddisfa.
 */

import { movements } from "../colony/balance.js";

/** La parte che manca di un bisogno { needed, available }: 1 − disponibile/necessario, fra 0 e 1; 0 senza bisogno. */
export const missingShare = ({ needed, available }) => (needed > 0 ? Math.max(0, 1 - available / needed) : 0);

/** I bisogni, in ordine, e il materiale che li soddisfa. */
const NEED_MATERIALS = {
	habitat: "habitatUnit",
	housing: "residentialUnit",
	medical: "medicalUnit",
	education: "educationUnit",
	university: "highEducationUnit",
	recreation: "recreationalUnit",
	goods: "goods"
};

/**
 * @param {object} state lo stato alla fine del turno
 * @param {object} report il resoconto del turno
 * @returns {{ need, material, needed, available, met, producers: { id, item, amount }[] }[]} `met` se il disponibile basta
 */
export function livingConditions(state, report)
{
	return Object.entries(NEED_MATERIALS).map(([need, material]) => ({
		need,
		material,
		...report.population.needs[need],
		met: missingShare(report.population.needs[need]) === 0,
		producers: movements(state, report.work ?? {}, material).producers
	}));
}
