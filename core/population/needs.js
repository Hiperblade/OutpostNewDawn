/**
 * I bisogni della colonia (docs/core/population.md, "Condizioni di vita"): ciascuno con il materiale che lo soddisfa,
 * e quanto ne manca. Un bisogno del turno è { needed, available }.
 */

/** I bisogni, nell'ordine del Report, e il materiale che li soddisfa. */
export const NEED_MATERIALS = {
	habitat: "habitatUnit",
	housing: "residentialUnit",
	medical: "medicalUnit",
	education: "educationUnit",
	university: "highEducationUnit",
	recreation: "recreationalUnit",
	goods: "goods"
};

/** Un bisogno del turno: il necessario e il materiale che c'è in magazzino. */
export const needOf = (state, need, needed) => ({ needed, available: state.stock[NEED_MATERIALS[need]] ?? 0 });

/** La parte che manca di un bisogno: 1 − disponibile/necessario, fra 0 e 1; 0 senza bisogno. */
export const missingShare = ({ needed, available }) => (needed > 0 ? Math.max(0, 1 - available / needed) : 0);

/** La parte coperta di un bisogno, fra 0 e 1; piena senza bisogno. */
export const coveredShare = (need) => 1 - missingShare(need);
