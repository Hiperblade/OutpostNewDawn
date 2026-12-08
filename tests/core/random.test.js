import { test } from "node:test";
import assert from "node:assert/strict";
import { createRandom } from "../../core/random.js";

const draw = (random, count) => Array.from({ length: count }, () => random.next());

test("lo stesso seme dà sempre la stessa sequenza, con numeri fra 0 e 1", () =>
{
	const numbers = draw(createRandom(7), 100);
	assert.deepEqual(draw(createRandom(7), 100), numbers);
	assert.ok(numbers.every((n) => n >= 0 && n < 1));
	assert.notDeepEqual(draw(createRandom(8), 100), numbers);
});

test("un generatore ripreso da uno stato salvato continua la stessa sequenza", () =>
{
	const random = createRandom(42);
	draw(random, 10);
	const saved = JSON.parse(JSON.stringify(random.getState()));
	const resumed = createRandom(42, saved);
	assert.deepEqual(draw(resumed, 20), draw(random, 20));
});
