/**
 * Il generatore casuale con seme (docs/core/game.md, "core/random.js").
 *
 * mulberry32: numeri fra 0 e 1, sempre gli stessi per lo stesso seme. Lo stato è un numero,
 * quindi entra nel salvataggio e si copia per la previsione.
 */

/**
 * @param {number} seed
 * @param {number} [state] lo stato salvato da getState(), per riprendere la sequenza da lì
 * @returns {{ next: () => number, getState: () => number }}
 */
export function createRandom(seed, state = seed >>> 0)
{
	let current = state >>> 0;
	return {
		next()
		{
			current = (current + 0x6D2B79F5) >>> 0;
			let t = current;
			t = Math.imul(t ^ (t >>> 15), t | 1);
			t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
		},
		getState: () => current
	};
}

/** Quanti, su `count` tentativi, riescono con probabilità `chance`, col generatore `random`. */
export function countChances(random, count, chance)
{
	let successes = 0;
	for(let attempt = 0; attempt < count; attempt++)
	{
		successes += random.next() < chance ? 1 : 0;
	}
	return successes;
}
