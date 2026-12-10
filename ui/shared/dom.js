/**
 * Piccoli aiuti per costruire il DOM delle pagine sopra la mappa (Report, pannelli degli studi e della produzione).
 */

/** Un elemento con la classe e il testo indicati, se ci sono. */
export function element(tag, className, text)
{
	const node = document.createElement(tag);
	if(className)
	{
		node.className = className;
	}
	if(text !== undefined)
	{
		node.textContent = text;
	}
	return node;
}

/** Un riquadro con la classe e i figli indicati. */
export function group(className, children)
{
	const each = element("div", className);
	each.append(...children);
	return each;
}

/** Un pulsante di testo che chiama `action`; `disabled` lo spegne. */
export function button(className, text, action, disabled = false)
{
	const each = element("button", className, text);
	each.disabled = disabled;
	each.addEventListener("click", action);
	return each;
}

/**
 * Rende riordinabili trascinando le righe di una coda: lasciata una riga su un'altra, chiama `reorder` con il nuovo
 * ordine degli id.
 * @param {HTMLElement[]} rows le righe, nell'ordine di `ids`
 * @param {string[]} ids
 * @param {(order: string[]) => void} reorder
 */
export function sortable(rows, ids, reorder)
{
	let dragged = null;
	rows.forEach((row, index) =>
	{
		row.draggable = true;
		row.addEventListener("dragstart", (event) =>
		{
			dragged = index;
			event.dataTransfer.effectAllowed = "move";
		});
		row.addEventListener("dragover", (event) => event.preventDefault());
		row.addEventListener("drop", (event) =>
		{
			event.preventDefault();
			if(dragged === null || dragged === index)
			{
				return;
			}
			const order = [...ids];
			const [moved] = order.splice(dragged, 1);
			order.splice(index, 0, moved);
			reorder(order);
		});
	});
}

/** Una barra con la parte `share` (da 0 a 1) riempita nel colore `fillClass`. */
export function bar(share, fillClass)
{
	const outer = element("div", "fill-bar");
	const fill = element("div", fillClass);
	fill.style.width = `${Math.min(1, share) * 100}%`;
	outer.append(fill);
	return outer;
}
