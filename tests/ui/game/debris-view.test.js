import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { buildGameView } from "../../../ui/game/game-view.js";
import { readData } from "../../helpers/files.js";
import { workData, workGame } from "../../helpers/game.js";

const data = await loadData(readData);
const trial = await readData("missions/trial");

/** Un evento che parte di sicuro alla fine del turno `turn`, una volta sola. */
const sureEvent = (turn, effects) => ({ duration: 0, trigger: { probability: 1, once: true, conditions: [{ measure: "turn", value: turn }] }, effects });

/** Una colonia con un Tokamak (su due strati), una Ruspa e le unità di controllo; l'evento `event` della missione. */
function ruinedGame(event)
{
	const mission = { ...trial, events: false, missionEvents: { collapse: event } };
	const gameData = workData(data, { tokamak: { consumption: {}, production: {} } });
	// workData toglie la produzione ai moduli: il Modulo d'Atterraggio dà le unità di controllo per la Ruspa.
	gameData.buildings.landingModule.operation = { production: { controlUnit: 4 } };
	const { game, ids: [tokamak] } = workGame({ mission, data: gameData, items: ["tokamak"], cargo: { dozer: 1 } });
	const building = game.getState().buildings.find((each) => each.id === tokamak);
	return { game, gameData, tile: { x: building.x, y: building.y } };
}

test("le Macerie: sulla mappa l'immagine del loro strato; il pannello dice di quale edificio erano, con Demolisci", () =>
{
	const { game, gameData, tile } = ruinedGame(sureEvent(2, [{ effect: "destroyInRadius", target: { building: "tokamak" }, radius: 0 }]));
	game.advanceTurn();
	game.advanceTurn();
	game.advanceTurn();
	const panel = buildGameView(game, gameData, { selected: tile }).panel;
	assert.deepEqual(panel, { kind: "debris", item: "tokamak", image: "images/buildings/ruin_surface.gif", demolish: { ...tile, layer: "surface", problem: null } });
	const spriteAt = (layer) => buildGameView(game, gameData, { layer }).buildings.find((sprite) => sprite.x === tile.x && sprite.y === tile.y);
	assert.deepEqual(spriteAt("surface"), { ...tile, image: "images/buildings/ruin_surface.gif" });
	assert.deepEqual(spriteAt("underground"), { ...tile, image: "images/buildings/ruin_underground.gif" });
});
