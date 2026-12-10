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

/**
 * I dati per provare il lavoro: gli edifici indicati sono sempre disponibili, sempre collegati, si costruiscono
 * in un turno, si piazzano senza Ruspa e producono senza modificatori ambientali; i moduli di base e i condotti non producono né consumano, per non disturbare i conti.
 * @param {object} data i dati caricati
 * @param {Record<string, object>} changes per edificio, i campi di `operation` (e `priority`) da cambiare
 */
export function workData(data, changes)
{
	const changed = structuredClone(data);
	for(const item of ["supportModule", "commandCenter", "landingModule", "autoLandingModule", "pipeSurface", "verticalPipeSurface"])
	{
		changed.buildings[item].operation = {};
	}
	for(const [item, { priority, ...operation }] of Object.entries(changes))
	{
		const building = changed.buildings[item];
		Object.assign(building, { alwaysAvailable: true, ...(priority ? { priority } : {}) });
		// Il modificatore ambientale del pianeta non deve cambiare i conti, se il test non lo chiede.
		delete building.operation.environment;
		Object.assign(building.operation, operation);
		Object.assign(building.construction, { work: 1, costPerTurn: {} });
		building.placement.levelGround = false;
		delete building.network;
	}
	return changed;
}

/** Una partita atterrata con gli edifici `items` piazzati e completati, uno per casella: i loro id, in ordine. */
export function workGame({ mission, data, items, cargo = {} })
{
	const { game, center } = landedGame({ mission, data, cargo: { roboWorker: 50, ...cargo } });
	const tiles = clearRow(game, center, items.length);
	items.forEach((item, i) => assert.equal(game.place(item, tiles[i], "surface"), "ok"));
	game.advanceTurn();
	return { game, ids: tiles.map((tile) => buildingAt(game, tile).id) };
}

/**
 * Una colonia con un Centro di Manutenzione che produce `repairUnit` riparazioni e `teams` squadre d'emergenza.
 * Con lui ci sono 10 edifici e cantieri collegati: il Modulo d'Atterraggio, quattro cantieri dei moduli di base,
 * quattro condotti e il Centro stesso; servono quindi 100 riparazioni. Nel turno in cui il Centro si completa
 * non c'erano ancora riparazioni: gli edifici partono già danneggiati.
 * @returns {{ game: object, gameData: object, center: number }}
 */
export function maintenanceGame({ mission, data, repairUnit, teams = 0 })
{
	const gameData = workData(data, { maintenanceCenter: { consumption: {}, production: { repairUnit, emergencyTeamUnit: teams } } });
	const { game, ids: [center] } = workGame({ mission, data: gameData, items: ["maintenanceCenter"] });
	return { game, gameData, center };
}

/**
 * Una colonia pronta ad accogliere i coloni: un Centro Criogenico che prepara 4 punti a turno su 8, alloggi, cibo
 * e habitat come indicati; ogni condotto chiede `pipeHabitat` di habitat. `population` cambia i dati della popolazione,
 * `items` aggiunge edifici, `extra` cambia i loro dati come in workData, `cargo` aggiunge al carico. Il Centro è acceso.
 * @returns {{ game, gameData, ids: Record<string, number> }} gli id del Centro e degli altri edifici, per nome
 */
export function populationGame({ mission, data, housing = 16, food = 20, habitat = 50, pipeHabitat = 0, capsules = 20, cargo = {}, population = {}, extra = {}, items = [] } = {})
{
	const gameData = workData(data, {
		cryoCenter: { consumption: {} },
		residential: { consumption: {}, production: { residentialUnit: housing } },
		agridome: { consumption: {}, production: { food } },
		environmentalControl: { consumption: {}, production: { habitatUnit: habitat } },
		...extra
	});
	Object.assign(gameData.population, population);
	gameData.buildings.pipeSurface.operation.habitat = pipeHabitat;
	const all = ["cryoCenter", "residential", "agridome", "environmentalControl", ...items];
	// Tutti in superficie, per piazzarli in fila.
	all.forEach((item) => { gameData.buildings[item].placement.layer = "surface"; });
	const { game, ids } = workGame({ mission, data: gameData, items: all, cargo: { cryoCapsule: capsules, ...cargo } });
	// Il Centro Criogenico parte spento.
	assert.equal(game.turnOn("awakened"), "ok");
	return { game, gameData, ids: Object.fromEntries(all.map((item, i) => [item, ids[i]])) };
}

/** Fa passare i turni finché non arrivano coloni; il resoconto del turno dell'arrivo. */
export function untilArrival(game)
{
	for(let turns = 0; turns < 5; turns++)
	{
		const report = game.advanceTurn();
		if(report.facts.some((fact) => fact.type === "colonistsArrived"))
		{
			return report;
		}
	}
	assert.fail("nessun arrivo");
}
