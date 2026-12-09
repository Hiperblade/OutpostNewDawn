import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../../../core/game/game.js";
import { loadData } from "../../../core/data/load.js";
import { morphology } from "../../../core/map/site-generator.js";
import { buildGameView } from "../../../ui/game/game-view.js";
import { layerForKey } from "../../../ui/game/keys.js";
import { readData } from "../../helpers/files.js";
import { landedGame, offset, levelTiles, levelingAt, completeAt } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

/** Una partita atterrata con un Condotto verticale completato accanto alla rete. */
function withVerticalPipe(gameData = data)
{
	const { game, center } = landedGame({ mission, data: gameData });
	const tile = [[0, -2], [2, -1], [1, -2], [-2, 0], [-2, 1], [0, 2]].map(([dx, dy]) => offset(center, dx, dy))
		.find((candidate) => game.canPlace("dozer", candidate, "surface") === "ok"
			&& !game.getState().site.resources.some((r) => r.layer === "underground" && r.x === candidate.x && r.y === candidate.y)
			&& morphology(levelingAt(game, candidate, "underground")) !== "inaccessible");
	levelTiles(game, [tile]);
	assert.equal(game.place("verticalPipeSurface", tile, "surface"), "ok");
	return { game, center, tile };
}

test("la vista mostra lo strato scelto: in superficie tutto è rivelato, sotto solo le caselle rivelate", () =>
{
	const game = createGame({ mission, data, seed: 3 });
	const surface = buildGameView(game, data).map;
	assert.equal(surface.layer, "surface");
	assert.equal(surface.revealed, null);

	const underground = buildGameView(game, data, { layer: "underground" }).map;
	assert.equal(underground.layer, "underground");
	assert.equal(underground.cells, game.getState().site.layers.underground);
	assert.deepEqual(underground.revealed, []);
});

test("in superficie si vedono i giacimenti rilevati dai satelliti, sotto solo le risorse delle caselle rivelate", () =>
{
	// La missione di prova porta un satellite che rileva metallo e minerali.
	const game = createGame({ mission, data, seed: 3 });
	const { resources } = game.getState().site;
	const metals = resources.filter((r) => r.type === "metal");
	// Oltre ai punti di interesse, che si vedono sempre.
	const deposits = buildGameView(game, data).resources.filter((r) => !r.image.includes("crashed_probe"));
	assert.deepEqual(deposits, metals.map(({ x, y }) => ({ x, y, image: "images/resources/metal.gif" })));
	assert.deepEqual(buildGameView(game, data, { layer: "underground" }).resources, [], "i minerali rilevati restano sulle caselle nascoste");

	// Sotto si vede solo ciò che il Condotto verticale ha rivelato.
	const wide = structuredClone(data);
	wide.buildings.verticalPipeSurface.lifecycle.revealsNearTiles = 20;
	const { game: landed, tile } = withVerticalPipe(wide);
	assert.deepEqual(buildGameView(landed, wide, { layer: "underground" }).resources, []);
	completeAt(landed, tile);
	const shown = buildGameView(landed, wide, { layer: "underground" }).resources;
	assert.ok(shown.length > 0);
	assert.ok(shown.every((r) => Math.abs(r.x - tile.x) <= 20 && Math.abs(r.y - tile.y) <= 20));
});

test("di un edificio su più strati si vede la parte dello strato scelto; un clic sul Condotto verticale cambia strato", () =>
{
	const { game, tile } = withVerticalPipe();
	completeAt(game, tile);
	const top = buildGameView(game, data).buildings.find((b) => b.x === tile.x && b.y === tile.y);
	assert.equal(top.image, "images/buildings/pipe_d_surface.gif");
	assert.equal(top.passage, "underground", "dalla parte di sopra si scende");

	const below = buildGameView(game, data, { layer: "underground" }).buildings;
	assert.equal(below.length, 1, "nel sottosuolo c'è solo la parte di sotto del condotto verticale");
	assert.equal(below[0].image, "images/buildings/pipe_u_underground.gif");
	assert.equal(below[0].passage, "surface", "dalla parte di sotto si sale");
	assert.equal(buildGameView(game, data).buildings.filter((b) => b.passage).length, 1, "gli altri edifici non cambiano strato");
});

test("gli strumenti lavorano nello strato scelto; il Condotto verticale non c'è in profondità", () =>
{
	const { game } = landedGame({ mission, data });
	const placement = (tool, layer) => buildGameView(game, data, { tool, layer }).placement;
	assert.deepEqual([placement("pipe", "surface").item, placement("pipe", "underground").item, placement("pipe", "deep").item],
		["pipeSurface", "pipeUnderground", "pipeDeep"]);
	assert.equal(placement("pipe", "underground").layer, "underground");
	assert.deepEqual([placement("verticalPipe", "surface").item, placement("verticalPipe", "underground").item],
		["verticalPipeSurface", "verticalPipeDeep"]);
	assert.equal(placement("dozer", "deep").item, "dozer");

	const deep = buildGameView(game, data, { tool: "verticalPipe", layer: "deep" });
	assert.equal(deep.placement, null);
	assert.equal(deep.tool, null);
	assert.ok(!deep.enabledTools.includes("verticalPipe"));
	assert.ok(deep.enabledTools.includes("pipe"));
});

test("i tasti 1-4 scelgono lo strato; PageUp e PageDown salgono e scendono, fermandosi agli estremi; l'Orbita solo con la mappa orbitale aperta", () =>
{
	assert.deepEqual(["1", "2", "3"].map((key) => layerForKey(key, "deep")), ["surface", "underground", "deep"]);
	assert.equal(layerForKey("PageDown", "surface"), "underground");
	assert.equal(layerForKey("PageUp", "deep"), "underground");
	assert.equal(layerForKey("PageUp", "surface"), undefined, "la mappa orbitale è chiusa");
	assert.equal(layerForKey("4", "surface"), undefined);
	assert.equal(layerForKey("PageUp", "surface", true), "orbit");
	assert.equal(layerForKey("4", "deep", true), "orbit");
	assert.equal(layerForKey("PageDown", "orbit", true), "surface");
	assert.equal(layerForKey("PageUp", "orbit", true), undefined);
	assert.equal(layerForKey("PageDown", "deep"), undefined);
	assert.equal(layerForKey("q", "surface"), undefined);
});
