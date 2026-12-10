import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { createGame } from "../../../core/game/game.js";
import { validateMission } from "../../../core/editor.js";
import { readData } from "../../helpers/files.js";
import { landedGame } from "../../helpers/game.js";

const data = await loadData(readData);
const trial = await readData("missions/trial");
const plain = { ...trial, turnLimit: undefined, events: false };

/** Le risorse generate del sito della missione di prova, prima di quelle della missione. */
const generated = createGame({ mission: plain, data, seed: 9 }).getState().site.resources;
const at = (resources, tile) => resources.filter((each) => each.x === tile.x && each.y === tile.y);

test("la missione piazza le sue risorse: tolgono quella generata sulla casella, nello strato del tipo; le conosciute si vedono da subito", () =>
{
	const taken = generated.find((each) => each.type === "metal");
	const free = (dx) => ({ x: 3 + dx, y: 4 });
	const mission = {
		...plain,
		siteResources: [
			{ type: "alienNest", x: taken.x, y: taken.y, known: false },
			{ type: "metal", ...free(0), known: true },
			{ type: "fumarole", ...free(1), known: true },
			{ type: "radioactive", ...free(2) }
		].map(({ type, x, y, known }) => ({ type, x, y, ...(known === undefined ? {} : { known }) }))
	};
	const game = createGame({ mission, data, seed: 9 });
	const { resources } = game.getState().site;
	assert.deepEqual(at(resources, taken), [{ type: "alienNest", layer: "underground", x: taken.x, y: taken.y }], "una sola risorsa per casella, nello strato del tipo");
	const known = game.getKnownResources().map(({ type, layer, x }) => `${type}:${layer}:${x}`);
	assert.ok(known.includes("metal:surface:3"), "conosciuta fin dall'inizio");
	assert.ok(known.includes("fumarole:deep:4"), "anche sotto, senza rivelare la casella");
	assert.ok(!known.includes("radioactive:deep:5"), "da scoprire come le altre");
	assert.ok(!known.some((each) => each.startsWith(`alienNest:underground:${taken.x}`)));
	assert.deepEqual(game.getMapResources("surface").filter((each) => each.x === 3 && each.y === 4).map(({ type }) => type), ["metal"]);
});

test("i punti di interesse della missione hanno aspetto, nome e testo; esplorati danno il loro contenuto e completano gli studi", () =>
{
	const { landing } = createGame({ mission: plain, data, seed: 9 }).getState().site;
	const point = { x: landing.x + 1, y: landing.y + 6 };
	const mission = {
		...plain,
		pointsOfInterest: [{ ...point, aspect: "crashedProbe", name: "Sonda Ares", text: "Una sonda caduta anni fa.", content: { materials: { goods: 7 }, studies: ["physics"] } }]
	};
	const { game } = landedGame({ mission, data, cargo: { roboWorker: 10, dozer: 3, explorer: 1 } });
	const shown = game.getMapResources("surface").find((each) => each.x === point.x && each.y === point.y);
	assert.deepEqual(shown, { type: "pointOfInterest", layer: "surface", ...point, aspect: "crashedProbe", name: "Sonda Ares", text: "Una sonda caduta anni fa.", explored: false });
	const planetAspect = game.getMapResources("surface").find((each) => each.type === "pointOfInterest" && each.name === undefined);
	assert.equal(planetAspect.aspect, data.planets.planetTypes.desert.pointOfInterestAspect, "quelli generati hanno l'aspetto del tipo di pianeta");

	assert.equal(game.place("explorer", point, "surface"), "ok");
	const reports = [];
	while(game.getAvailableRobots("explorer") === 0)
	{
		reports.push(game.advanceTurn());
		assert.ok(reports.length < 60, "l'Esploratore non torna");
	}
	const fact = reports.at(-1).facts.find((each) => each.type === "pointExplored");
	assert.deepEqual(fact, { type: "pointExplored", ...point, name: "Sonda Ares", text: "Una sonda caduta anni fa.", materials: { goods: 7 }, studies: ["physics"] });
	assert.ok(game.getState().studies.completed.includes("physics"));
	assert.equal(game.getState().stock.goods >= 7, true);
});

test("la mappa della missione si controlla: tipi e aspetti esistenti, caselle nel sito, una cosa per casella, contenuto valido", () =>
{
	const errors = validateMission({
		...plain,
		siteResources: [
			{ type: "unobtainium", x: 1, y: 1 },
			{ type: "miningSlot", x: 2, y: 2 },
			{ type: "pointOfInterest", x: 2, y: 3 },
			{ type: "metal", x: 150, y: 0 },
			{ type: "metal", x: 4, y: 4, known: "sì" },
			{ type: "mineral", x: 5, y: 5 }
		],
		pointsOfInterest: [
			{ x: 5, y: 5 },
			{ x: 6, y: 6, aspect: "teapot", name: 3 },
			{ x: 7, y: 7, content: { materials: { unobtainium: 1, goods: -1 }, studies: ["alchemy"] } }
		]
	}, data);
	assert.deepEqual(errors, [
		"siteResources.0: la risorsa \"unobtainium\" non esiste",
		"siteResources.1: \"miningSlot\" non si piazza sul sito",
		"siteResources.2: \"pointOfInterest\" non si piazza sul sito",
		"siteResources.3: la casella (150, 0) non è nel sito",
		"siteResources.4: known è vero o falso",
		"pointsOfInterest.0: la casella (5, 5) ha già una risorsa della missione",
		"pointsOfInterest.1: l'aspetto \"teapot\" non esiste",
		"pointsOfInterest.1: name è un testo",
		"pointsOfInterest.2: il materiale \"unobtainium\" non esiste",
		"pointsOfInterest.2: -1 non è una quantità",
		"pointsOfInterest.2: lo studio \"alchemy\" non esiste"
	]);
	assert.deepEqual(validateMission({ ...plain, siteResources: [{ type: "metal", x: 4, y: 4, known: true }], pointsOfInterest: [{ x: 6, y: 6 }] }, data), []);
	assert.deepEqual(validateMission({ ...plain, pointsOfInterest: [{ x: 6, y: 6, content: { materials: [1], studies: "physics" } }] }, data), [
		"pointsOfInterest.0: i materiali del contenuto sono { materiale: quantità }",
		"pointsOfInterest.0: gli studi del contenuto sono un elenco"
	], "un contenuto scritto male nell'editor è un errore, non un'eccezione");
});

test("una risorsa della missione già conosciuta non si scopre di nuovo avvicinandosi", () =>
{
	const { landing } = createGame({ mission: plain, data, seed: 9 }).getState().site;
	const near = { x: landing.x + 4, y: landing.y + 1 };
	const mission = { ...plain, siteResources: [{ type: "metal", ...near, known: true }] };
	const { game } = landedGame({ mission, data });
	game.advanceTurn();
	const { size, known } = game.getState().site;
	assert.ok(!known.includes(near.x + near.y * size.x), "non entra fra quelle imparate");
	assert.equal(game.getKnownResources().filter((each) => each.x === near.x && each.y === near.y).length, 1, "una volta sola");
});
