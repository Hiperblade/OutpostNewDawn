/**
 * Piccoli aiuti per costruire il DOM delle pagine sopra la mappa (Report, pannello degli studi).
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

/** Una barra con la parte `share` (da 0 a 1) riempita nel colore `fillClass`. */
export function bar(share, fillClass)
{
	const outer = element("div", "fill-bar");
	const fill = element("div", fillClass);
	fill.style.width = `${Math.min(1, share) * 100}%`;
	outer.append(fill);
	return outer;
}
