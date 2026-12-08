/**
 * Aiuti per i test della Partita: una partita già atterrata e qualche ricerca sulle caselle.
 */

import assert from "node:assert/strict";
import { createGame } from "../../core/game/game.js";

export const offset = (tile, dx, dy) => ({ x: tile.x + dx, y: tile.y + dy });

/** L'edificio con il punto di piazzamento in quella casella, in superficie se lo strato non è indicato, o undefined. */
export const buildingAt = (game, tile, layer = "surface") => game.getState().buildings
	.find((b) => b.x === tile.x && b.y === tile.y && b.layer === layer);

/** La spianatura di una casella, in superficie se lo strato non è indicato. */
export const levelingAt = (game, tile, layer = "surface") => game.getState().site.layers[layer][tile.x + tile.y * game.getState().site.size.x];

/** Spiana le caselle con le Ruspe, una per casella (al massimo 3), facendo passare i turni che servono. */
export function levelTiles(game, tiles, layer = "surface")
{
	tiles.forEach((tile) => assert.equal(game.place("dozer", tile, layer), "ok"));
	while(tiles.some((tile) => levelingAt(game, tile, layer) > 0))
	{
		game.advanceTurn();
	}
	return tiles;
}

/** Fa passare i turni finché l'edificio in quella casella non è completo. */
export function completeAt(game, tile)
{
	const reports = [];
	while(buildingAt(game, tile).construction)
	{
		reports.push(game.advanceTurn());
		assert.ok(reports.length < 20, "il cantiere non si completa");
	}
	return reports;
}

/**
 * Una partita con il Modulo d'Atterraggio completo al centro della zona d'atterraggio:
 * il carico è arrivato e i moduli di base sono cantieri.
 * @returns {{ game: object, center: { x: number, y: number } }}
 */
export function landedGame({ mission, data, cargo = { roboWorker: 10, dozer: 3, metalOre: 50 }, seed = 9 })
{
	const game = createGame({ mission, cargo, data, seed });
	const { landing } = game.getState().site;
	const center = { x: landing.x + 1, y: landing.y + 1 };
	assert.equal(game.place("landingModule", center, "surface"), "ok");
	game.advanceTurn();
	return { game, center };
}

/**
 * La prima riga di `length` caselle sgombre (spianatura 1) senza risorse né edifici, lungo x, a `distance`
 * caselle o più dalla base: una Ruspa le spiana in un turno.
 */
export function clearRow(game, center, length, distance = 20)
{
	const { resources } = game.getState().site;
	const free = (tile) => levelingAt(game, tile) === 1 && !buildingAt(game, tile)
		&& !resources.some((r) => r.layer === "surface" && r.x === tile.x && r.y === tile.y);
	for(let dy = 0; dy < 60; dy++)
	{
		for(let dx = distance; dx < 60; dx++)
		{
			const row = Array.from({ length }, (_, i) => offset(center, dx + i, dy));
			if(row.every(free))
			{
				return row;
			}
		}
	}
	throw new Error("nessuna riga sgombra");
}
