import { test } from "node:test";
import assert from "node:assert/strict";
import { generateSite, LEVELING } from "../../../core/map/site-generator.js";
import { loadData } from "../../../core/data/load.js";
import { readData } from "../../helpers/files.js";

const data = await loadData(readData);

/** Un sito piccolo per i test, con i parametri indicati per gli strati. */
function site(seed, terrain = {}, size = { x: 60, y: 80 })
{
	return { id: "test", size, seed, terrain };
}

const OPTIONS = { planetType: "rock" };

test("lo stesso seme con gli stessi parametri dà sempre lo stesso sito", () =>
{
	const first = generateSite(site(7), data, OPTIONS);
	const second = generateSite(site(7), data, OPTIONS);
	const other = generateSite(site(8), data, OPTIONS);
	assert.deepEqual(second, first);
	assert.notDeepEqual(other.layers.surface, first.layers.surface);
});

/** Quante caselle di ogni morfologia, in percentuale, in uno strato. */
function shares(cells)
{
	const count = (value) => Math.round(cells.filter((cell) => cell === value).length * 100 / cells.length);
	return {
		clear: count(LEVELING.clear), rough: count(LEVELING.rough),
		impervious: count(LEVELING.impervious), inaccessible: count(LEVELING.inaccessible)
	};
}

test("le quote decidono quante caselle ha ogni morfologia; uno strato senza parametri usa terrainDefaults", () =>
{
	const surface = { rough: 20, impervious: 15, inaccessible: 5, scale: 10, shape: "patches" };
	const result = generateSite(site(3, { surface }), data, OPTIONS);
	assert.deepEqual(shares([...result.layers.surface]), { clear: 60, rough: 20, impervious: 15, inaccessible: 5 });
	const defaults = data.rules.terrainDefaults.deep;
	assert.deepEqual(shares([...result.layers.deep]), {
		clear: 100 - defaults.rough - defaults.impervious - defaults.inaccessible,
		rough: defaults.rough, impervious: defaults.impervious, inaccessible: defaults.inaccessible
	});
});

const SIZE = { x: 60, y: 80 };

/** Lo strato di superficie generato con i parametri indicati (gli altri predefiniti). */
function surfaceWith(params, seed = 11)
{
	const surface = { rough: 25, impervious: 25, inaccessible: 10, scale: 8, shape: "patches", ...params };
	return generateSite(site(seed, { surface }), data, OPTIONS).layers.surface;
}

/** La parte delle coppie di caselle vicine, in orizzontale e in verticale, con morfologie diverse. */
function borders(cells)
{
	let horizontal = 0;
	let vertical = 0;
	for(let y = 0; y < SIZE.y; y++)
	{
		for(let x = 0; x < SIZE.x; x++)
		{
			const here = cells[x + y * SIZE.x];
			if(x + 1 < SIZE.x && cells[x + 1 + y * SIZE.x] !== here) { horizontal++; }
			if(y + 1 < SIZE.y && cells[x + (y + 1) * SIZE.x] !== here) { vertical++; }
		}
	}
	return { horizontal: horizontal / ((SIZE.x - 1) * SIZE.y), vertical: vertical / (SIZE.x * (SIZE.y - 1)) };
}

/** Le caselle di un valore raggruppate in zone collegate: le grandezze delle zone, dalla più grande. */
function zones(cells, value)
{
	const seen = new Uint8Array(cells.length);
	const sizes = [];
	for(let start = 0; start < cells.length; start++)
	{
		if(cells[start] !== value || seen[start]) { continue; }
		let count = 0;
		const stack = [start];
		seen[start] = 1;
		while(stack.length > 0)
		{
			const cell = stack.pop();
			count++;
			const x = cell % SIZE.x;
			const near = [x > 0 ? cell - 1 : -1, x + 1 < SIZE.x ? cell + 1 : -1, cell - SIZE.x, cell + SIZE.x];
			for(const next of near)
			{
				if(next >= 0 && next < cells.length && cells[next] === value && !seen[next])
				{
					seen[next] = 1;
					stack.push(next);
				}
			}
		}
		sizes.push(count);
	}
	return sizes.sort((a, b) => b - a);
}

test("una scala più grande dà zone più grandi", () =>
{
	const small = borders(surfaceWith({ scale: 3 }));
	const large = borders(surfaceWith({ scale: 20 }));
	assert.ok(large.horizontal < small.horizontal / 2, `${large.horizontal} contro ${small.horizontal}`);
});

test("la forma ridges disegna creste lunghe nel verso lungo della mappa", () =>
{
	const ridges = borders(surfaceWith({ shape: "ridges" }));
	assert.ok(ridges.vertical < ridges.horizontal / 2, JSON.stringify(ridges));
});

test("la forma basin lascia sgombra una conca al centro", () =>
{
	const cells = surfaceWith({ shape: "basin", rough: 30, impervious: 20, inaccessible: 10 });
	let clear = 0;
	let total = 0;
	for(let y = SIZE.y * 0.4; y < SIZE.y * 0.6; y++)
	{
		for(let x = SIZE.x * 0.4; x < SIZE.x * 0.6; x++)
		{
			total++;
			if(cells[x + y * SIZE.x] === LEVELING.clear) { clear++; }
		}
	}
	assert.ok(clear / total > 0.9, `${clear} su ${total}`);
});

test("la forma islands mette isole piane in un mare inaccessibile", () =>
{
	const params = { rough: 15, impervious: 15, inaccessible: 25 };
	const islands = surfaceWith({ ...params, shape: "islands" });
	const sea = zones(islands, LEVELING.inaccessible);
	const total = sea.reduce((sum, size) => sum + size, 0);
	assert.ok(sea[0] / total > 0.8, `il mare più grande è ${sea[0]} su ${total}`);
	assert.ok(zones(islands, LEVELING.clear).filter((size) => size >= 20).length >= 3, "almeno tre isole");
});

/** Quante risorse di ogni tipo. */
function countByType(resources)
{
	const counts = {};
	resources.forEach((resource) => counts[resource.type] = (counts[resource.type] ?? 0) + 1);
	return counts;
}

test("le risorse seguono l'abbondanza del tipo di pianeta; fumarole e Nidi il loro modificatore ambientale; i punti di interesse sono sempre 4", () =>
{
	const calm = generateSite(site(5), data, { planetType: "rock", environment: { volcanicActivity: 50, biosphere: 50 } });
	assert.deepEqual(countByType(calm.resources), { metal: 70, mineral: 40, radioactive: 10, fumarole: 20, alienNest: 4, pointOfInterest: 4 });
	const wild = generateSite(site(5), data, { planetType: "ice", environment: { volcanicActivity: 100, biosphere: 0 } });
	assert.deepEqual(countByType(wild.resources), { metal: 40, mineral: 60, radioactive: 5, fumarole: 40, pointOfInterest: 4 });
	// Senza modificatori propri vale l'ambiente del tipo di pianeta: la giungla ha biosfera 90, 4 × 90 / 50 = 7,2.
	const jungle = generateSite(site(5), data, { planetType: "jungle" });
	assert.equal(countByType(jungle.resources).alienNest, 7);
});

test("ogni risorsa sta nel suo strato, una sola per casella su tutti gli strati e mai sul bordo", () =>
{
	const result = generateSite(site(9), data, OPTIONS);
	const cells = new Set();
	for(const resource of result.resources)
	{
		assert.equal(resource.layer, data.resources[resource.type].layer, resource.type);
		const cell = `${resource.x},${resource.y}`;
		assert.ok(!cells.has(cell), `due risorse in ${cell}`);
		cells.add(cell);
		assert.ok(resource.x >= 1 && resource.y >= 1 && resource.x <= 58 && resource.y <= 78, `sul bordo in ${cell}`);
	}
});

/** Controlla a mano le regole dei siti giocabili sul risultato. */
function assertPlayable(result)
{
	const rules = data.rules.playableSite;
	const { x, y } = result.landing;
	const side = rules.landingArea;
	for(let dy = 0; dy < side; dy++)
	{
		for(let dx = 0; dx < side; dx++)
		{
			assert.notEqual(result.layers.surface[x + dx + (y + dy) * result.size.x], LEVELING.inaccessible, "atterraggio su casella inaccessibile");
			assert.ok(!result.resources.some((resource) => resource.x === x + dx && resource.y === y + dy), "risorsa nella zona d'atterraggio");
		}
	}
	const centerX = x + (side - 1) / 2;
	const centerY = y + (side - 1) / 2;
	const near = result.resources.filter((resource) => resource.type === "metal"
		&& Math.hypot(resource.x - centerX, resource.y - centerY) <= rules.metalWithin);
	assert.ok(near.length > 0, "nessun metallo vicino");
}

test("il sito generato ha una zona d'atterraggio libera con del metallo vicino", () =>
{
	assertPlayable(generateSite(site(21), data, OPTIONS));
});

test("se il seme non dà un sito giocabile il generatore prova il seme successivo", () =>
{
	const crowded = { surface: { rough: 0, impervious: 0, inaccessible: 90, scale: 2, shape: "patches" } };
	const result = generateSite(site(1, crowded), data, OPTIONS);
	assert.ok(result.seed > 1, `seme usato ${result.seed}`);
	assertPlayable(result);
	assert.deepEqual(generateSite(site(result.seed, crowded), data, OPTIONS), result);
});

test("se nessun seme dà un sito giocabile il generatore lo dice", () =>
{
	const closed = { surface: { rough: 0, impervious: 0, inaccessible: 100, scale: 8, shape: "patches" } };
	assert.throws(() => generateSite(site(1, closed), data, OPTIONS), /test.*nessun seme giocabile/);
});

test("ogni sito del gioco dà un sito giocabile", () =>
{
	for(const site of Object.values(data.sites))
	{
		assertPlayable(generateSite(site, data));
	}
});
