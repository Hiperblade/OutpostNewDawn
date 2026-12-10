import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { readData } from "../../helpers/files.js";
import { populationGame, untilArrival } from "../../helpers/game.js";

const data = await loadData(readData);
const mission = await readData("missions/trial");

const colony = (options) => populationGame({ mission, data, ...options });
const factOf = (report, type) => report.facts.find((fact) => fact.type === type);

/** Fa passare i turni finché non succede un fatto di quel tipo; il resoconto di quel turno. */
function until(game, type, turns = 6)
{
	for(let turn = 0; turn < turns; turn++)
	{
		const report = game.advanceTurn();
		if(factOf(report, type))
		{
			return report;
		}
	}
	assert.fail(`nessun ${type}`);
}

test("Centro Criogenico e Impianto di clonazione partono spenti: l'interruttore vale per tutta la colonia", () =>
{
	const { game, ids } = colony({ items: ["cloningFacility"], extra: { cloningFacility: { consumption: {} } }, cargo: { geneticUnit: 10 } });
	assert.equal(game.getPopulation().switches.clone, false);
	assert.deepEqual(game.getForecastReport().work[ids.cloningFacility].reasons, [{ reason: "suspended" }]);
	assert.equal(game.getPopulation().preparing.find((entry) => entry.kind === "clone").points, 0);
	assert.equal(game.turnOn("clone"), "ok");
	assert.equal(game.getPopulation().preparing.find((entry) => entry.kind === "clone").points, 4);
	assert.deepEqual(game.turnOn("robots"), { reason: "unknownArrival", data: { kind: "robots" } });
});

test("i cloni arrivano dalle unità genetiche, mangiano la metà, danno 1 punto di manodopera e non contano fra i coloni", () =>
{
	const { game } = colony({ items: ["cloningFacility"], extra: { cloningFacility: { consumption: {} } }, cargo: { geneticUnit: 10 } });
	assert.equal(game.turnOff("awakened"), "ok");
	assert.equal(game.turnOn("clone"), "ok");
	const report = until(game, "clonesArrived");
	assert.equal(factOf(report, "clonesArrived").count, 5);
	const { start } = game.getPopulation();
	assert.deepEqual([start.clones, start.colonists, start.foodNeed, start.labor, start.adults], [5, 0, 3, 5, 5]);
	assert.equal(game.getState().stock.geneticUnit, 5);
});

test("a fine vita lavorativa i cloni muoiono tutti insieme, con l'avviso il turno prima", () =>
{
	const { game } = colony({
		items: ["cloningFacility"], extra: { cloningFacility: { consumption: {} } }, cargo: { geneticUnit: 5 },
		population: { awakenedAge: 79 }
	});
	game.turnOff("awakened");
	game.turnOn("clone");
	until(game, "clonesArrived");
	assert.deepEqual(factOf(game.advanceTurn(), "clonesExpiring"), { type: "clonesExpiring", count: 5 });
	assert.deepEqual(factOf(game.advanceTurn(), "clonesExpired"), { type: "clonesExpired", count: 5 });
	assert.equal(game.getPopulation().start.clones, 0);
});

test("se capsule e cloni sono pronti insieme e il cibo basta per pochi, il posto va prima ai coloni dalle capsule", () =>
{
	const { game } = colony({ food: 5, items: ["cloningFacility"], extra: { cloningFacility: { consumption: {} } }, cargo: { geneticUnit: 10 } });
	game.turnOn("clone");
	const report = untilArrival(game);
	assert.equal(factOf(report, "colonistsArrived").count, 5);
	assert.equal(factOf(report, "clonesArrived"), undefined);
});

test("l'Asilo fa nascere al massimo un bambino ogni due adulti, contando tutti gli Asili", () =>
{
	const nursery = { consumption: {}, staff: 1 };
	const { game } = colony({ items: ["nursery", "nursery"], extra: { nursery } });
	untilArrival(game);
	// Solo i primi 5 coloni.
	game.turnOff("awakened");
	const report = until(game, "childrenBorn");
	const born = report.facts.filter((fact) => fact.type === "childrenBorn").reduce((total, fact) => total + fact.count, 0);
	assert.equal(born, 2, "5 adulti: 2 bambini nel turno");
	assert.equal(game.getPopulation().start.phases.infant, 2);
});

test("quando l'istruzione non basta per tutti, imparano prima i più avanti", () =>
{
	// Con infantsUntil 0 chi nasce è subito Studente; la scuola insegna a 2 studenti a turno.
	const { game } = colony({
		items: ["nursery", "school"],
		extra: { nursery: { consumption: {}, staff: 1 }, school: { consumption: {}, staff: 1, production: { educationUnit: 2 } } },
		population: { infantsUntil: 0, illness: { rate: 0, recovery: 0, death: 0, retireeDeath: 0 } }
	});
	untilArrival(game);
	game.turnOff("awakened");
	until(game, "childrenBorn");
	game.advanceTurn();
	game.advanceTurn();
	until(game, "childrenBorn");
	const { needs } = game.advanceTurn().population;
	const students = game.getState().population.cohorts.filter((cohort) => cohort.kind === "born").map((cohort) => cohort.education);
	assert.ok(students.length >= 2);
	assert.ok(Math.max(...students) >= 3, "i primi nati continuano a imparare");
	assert.equal(Math.min(...students), 0, "gli ultimi aspettano");
	assert.equal(needs.education.available, 2);
	assert.ok(needs.education.needed > 2);
});

test("i malati non lavorano; le Strutture Mediche accese li curano con i Kit Medici, prima i Lavoratori", () =>
{
	const { game, ids } = colony({
		items: ["medicalStructure"],
		extra: { medicalStructure: { consumption: {}, production: {}, staff: 0, cures: 3 } },
		cargo: { mediKit: 4 },
		population: { illness: { rate: 1, recovery: 0, death: 0, retireeDeath: 0 } }
	});
	assert.equal(game.turnOff(ids.medicalStructure), "ok");
	untilArrival(game);
	// Senza cure mediche il benessere è 0: si ammalano tutti.
	const report = game.advanceTurn();
	assert.deepEqual(factOf(report, "colonistsSick"), { type: "colonistsSick", count: 5 });
	assert.equal(game.getPopulation().start.sick, 5);
	assert.equal(game.getPopulation().start.labor, 0);
	assert.equal(game.turnOn(ids.medicalStructure), "ok");
	assert.equal(game.getPopulation().cured, 3);
	game.advanceTurn();
	assert.equal(game.getState().stock.mediKit, 1);
});

test("il benessere viene da alloggi e cure mediche; la felicità da istruzione, svago e beni, e aumenta la manodopera", () =>
{
	const { game } = colony({
		items: ["medicalStructure", "recreationalFacility"],
		extra: {
			medicalStructure: { consumption: {}, staff: 0, production: { medicalUnit: 5 } },
			recreationalFacility: { consumption: {}, staff: 0, production: { recreationalUnit: 5 } }
		}
	});
	untilArrival(game);
	const population = game.getPopulation();
	assert.equal(population.wellness, 1);
	assert.equal(population.happiness, 1);
	assert.deepEqual(population.needs.recreation, { needed: 5, available: 5 });
	game.advanceTurn();
	assert.equal(game.getPopulation().start.labor, 30, "felicità piena: 20 × 1,5");
	assert.equal(game.getPopulation().start.happyColonists, 5);
});

test("i beni danno un quarto di felicità anche senza svago", () =>
{
	const { game } = colony({ cargo: { goods: 10 } });
	untilArrival(game);
	const population = game.getPopulation();
	assert.equal(population.happiness, 0.25);
	assert.deepEqual(population.needs.goods, { needed: 1, available: game.getState().stock.goods });
	assert.equal(population.wellness, 0, "senza cure mediche");
});

test("con l'interruttore di colonia spento non arriva nessuno, anche se la preparazione era già finita", () =>
{
	const { game, ids } = colony({});
	assert.equal(game.turnOff(ids.residential), "ok");
	// Senza alloggi la preparazione finisce ma l'arrivo aspetta.
	game.advanceTurn();
	game.advanceTurn();
	game.advanceTurn();
	assert.equal(game.getPopulation().start.colonists, 0);
	game.turnOff("awakened");
	game.turnOn(ids.residential);
	const report = game.advanceTurn();
	assert.equal(factOf(report, "colonistsArrived"), undefined);
	assert.equal(game.getPopulation().start.colonists, 0);
});

test("il limite delle nascite conta gli adulti di inizio turno, non quelli appena arrivati", () =>
{
	const { game } = colony({ items: ["nursery"], extra: { nursery: { consumption: {}, staff: 0 } } });
	const report = untilArrival(game);
	assert.equal(factOf(report, "childrenBorn"), undefined);
	assert.ok(factOf(game.advanceTurn(), "childrenBorn"), "il turno dopo i 5 adulti contano");
});
