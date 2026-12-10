/**
 * I campi dei moduli dell'editor: un'etichetta e un controllo che, cambiato, chiama `onChange` con il valore nuovo.
 * I campi di testo chiamano quando si lasciano (evento change), così la pagina si ridisegna senza togliere il cursore
 * mentre si scrive.
 */

import { element } from "../../ui/shared/dom.js";

/** Un'etichetta con il controllo dentro. */
function labelled(label, control)
{
	const each = element("label", "field", label);
	each.append(control);
	return each;
}

/** Un testo su una riga, o su più righe con `multiline`; `onChange` riceve anche il controllo. */
export function textField(label, value, onChange, { multiline = false } = {})
{
	const control = element(multiline ? "textarea" : "input");
	control.value = value ?? "";
	control.addEventListener("change", () => onChange(control.value, control));
	return labelled(label, control);
}

/** Un numero; vuoto vale null. `placeholder` dice il valore quando è vuoto. */
export function numberField(label, value, onChange, { placeholder = "", step = "any" } = {})
{
	const control = element("input");
	control.type = "number";
	control.step = step;
	control.value = value ?? "";
	control.placeholder = placeholder;
	control.addEventListener("change", () => onChange(control.value === "" ? null : Number(control.value)));
	return labelled(label, control);
}

/**
 * Una scelta fra `options` [{ value, text }]; i valori possono essere di qualunque tipo (anche true e false).
 * `empty`, se c'è, è il testo della scelta che vale null.
 */
export function selectField(label, options, value, onChange, { empty = null } = {})
{
	const choices = [...(empty === null ? [] : [{ value: null, text: empty }]), ...options];
	const control = element("select");
	choices.forEach((choice, index) =>
	{
		const option = element("option", "", choice.text);
		option.value = String(index);
		option.selected = choice.value === value;
		control.append(option);
	});
	control.addEventListener("change", () => onChange(choices[Number(control.value)].value));
	return labelled(label, control);
}

/** Una casella sì/no. */
export function checkField(label, checked, onChange)
{
	const control = element("input");
	control.type = "checkbox";
	control.checked = checked;
	control.addEventListener("change", () => onChange(control.checked));
	const each = element("label", "field check");
	each.append(control, label);
	return each;
}

/** Un riquadro con un titolo e i figli. */
export function section(title, children, className = "")
{
	const each = element("fieldset", className);
	each.append(element("legend", "", title), ...children);
	return each;
}
