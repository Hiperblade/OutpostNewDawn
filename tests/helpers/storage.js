/**
 * Lo storage in memoria per i test (ADR 0004): lo stesso adapter che nel gioco usa il browser.
 * `failing`: se vero, ogni scrittura fallisce, come uno storage pieno.
 */
export function memoryStorage({ failing = false } = {})
{
	const items = new Map();
	return {
		items,
		read: (key) => items.get(key) ?? null,
		write(key, text)
		{
			if(failing)
			{
				throw new Error("storage pieno");
			}
			items.set(key, text);
		},
		remove: (key) => items.delete(key),
		list: () => [...items.keys()]
	};
}
