import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { readData } from "../../helpers/files.js";

/** Lettore dei dati veri, con una modifica a un file prima di consegnarlo. */
function readWith(name, change)
{
	return async (file) =>
	{
		const content = await readData(file);
		if(file === name)
		{
			change(content);
		}
		return content;
	};
}

test("i dati del gioco si caricano senza errori", async () =>
{
	const data = await loadData(readData);
	assert.equal(data.buildings.landingModule.placement.layer, "surface");
	assert.equal(data.studies.physics.points, 12);
});

test("uno studio che sblocca un edificio inesistente blocca il caricamento", async () =>
{
	const read = readWith("studies", (studies) => studies.physics.unlocks.buildings.push("teleporter"));
	await assert.rejects(loadData(read), /physics.*teleporter/);
});

test("uno studio senza costo per punto blocca il caricamento", async () =>
{
	const read = readWith("studies", (studies) => { studies.physics.costPerPoint = {}; });
	await assert.rejects(loadData(read), /physics\.costPerPoint/);
});

test("una ricetta senza costo per punto blocca il caricamento", async () =>
{
	const read = readWith("recipes", (recipes) => { recipes.dozer.costPerPoint = {}; });
	await assert.rejects(loadData(read), /dozer\.costPerPoint/);
});

test("un edificio che consuma un materiale inesistente blocca il caricamento", async () =>
{
	const read = readWith("buildings", (buildings) => { buildings.smelter.operation.consumption.unobtainium = 1; });
	await assert.rejects(loadData(read), /smelter.*unobtainium/);
});

test("una capacità per un materiale che sta in uno spazio blocca il caricamento: va data allo spazio", async () =>
{
	const read = readWith("materials", (materials) => { materials.food.space = "storage"; });
	await assert.rejects(loadData(read), /agridome.*food.*storage/);
});

test("uno studio che richiede uno studio o una scoperta inesistenti blocca il caricamento", async () =>
{
	const read = readWith("studies", (studies) =>
	{
		studies.chemistry.requires.studies.push("alchemy");
		studies.chemistry.requires.discoveries.push("philosopherStone");
	});
	await assert.rejects(loadData(read), /chemistry.*alchemy[\s\S]*chemistry.*philosopherStone/);
});

test("uno studio che sblocca una ricetta inesistente blocca il caricamento", async () =>
{
	const read = readWith("studies", (studies) => studies.chemistry.unlocks.recipes.push("elixir"));
	await assert.rejects(loadData(read), /chemistry.*elixir/);
});

test("un edificio che richiede una risorsa inesistente blocca il caricamento", async () =>
{
	const read = readWith("buildings", (buildings) => { buildings.mineMetal.placement.requires = "gold"; });
	await assert.rejects(loadData(read), /mineMetal.*gold/);
});

test("un edificio che dispiega un edificio inesistente blocca il caricamento", async () =>
{
	const read = readWith("buildings", (buildings) => buildings.landingModule.lifecycle.deploys.push({ building: "beacon", dx: 2, dy: 2 }));
	await assert.rejects(loadData(read), /landingModule.*beacon/);
});

test("un materiale consumato che nessuno produce blocca il caricamento", async () =>
{
	const read = readWith("buildings", (buildings) => { delete buildings.smelter.operation.production.ironBar; delete buildings.smelterAdv.operation.production.ironBar; });
	await assert.rejects(loadData(read), /ironBar.*nessuno lo produce/);
});

test("un ciclo fra i requisiti degli studi blocca il caricamento", async () =>
{
	const read = readWith("studies", (studies) => studies.physics.requires.studies.push("quantumPhysics"));
	await assert.rejects(loadData(read), /ciclo.*physics.*quantumPhysics/);
});

test("un edificio o una ricetta che nessuno studio sblocca bloccano il caricamento", async () =>
{
	const read = readWith("studies", (studies) =>
	{
		studies.lifeSupport.unlocks.buildings = studies.lifeSupport.unlocks.buildings.filter((id) => id !== "agridome");
		studies.chemistry.unlocks.recipes = [];
	});
	await assert.rejects(loadData(read), /agridome.*nessuno studio[\s\S]*goods.*nessuno studio/);
});

test("il Modulo d'Atterraggio e gli edifici dispiegati non hanno bisogno di uno studio", async () =>
{
	const data = await loadData(readData);
	const unlocked = Object.values(data.studies).flatMap((study) => study.unlocks.buildings);
	assert.ok(!unlocked.includes("landingModule"));
	assert.ok(!unlocked.includes("commandCenter"));
});

test("una proprietà sconosciuta in un edificio blocca il caricamento", async () =>
{
	const read = readWith("buildings", (buildings) =>
	{
		buildings.agridome.onCompleted = "magic";
		buildings.agridome.operation.speed = 2;
	});
	const error = await loadData(read).then(() => null, (e) => e);
	assert.match(error.message, /buildings\.agridome: .*"onCompleted"/);
	assert.match(error.message, /buildings\.agridome\.operation: .*"speed"/);
});

test("una proprietà sconosciuta in uno studio, una ricetta, una risorsa o un materiale blocca il caricamento", async () =>
{
	const read = async (file) =>
	{
		const content = await readData(file);
		const first = { studies: "physics", recipes: "goods", resources: "metal", materials: "food" }[file];
		if(first)
		{
			content[first].color2 = "red";
		}
		return content;
	};
	const error = await loadData(read).then(() => null, (e) => e);
	for(const where of ["studies.physics", "recipes.goods", "resources.metal", "materials.food"])
	{
		assert.match(error.message, new RegExp(`${where}.*color2`));
	}
});

test("due parti dello stesso edificio sulla stessa casella e sullo stesso strato bloccano il caricamento", async () =>
{
	const read = readWith("buildings", (buildings) => buildings.park.placement.parts.push({ dx: 1, dy: 0, layer: 0, image: "park_e.gif" }));
	await assert.rejects(loadData(read), /park.*parti sovrapposte/);
});

test("un campo obbligatorio mancante blocca il caricamento con un errore chiaro", async () =>
{
	await assert.rejects(loadData(readWith("buildings", (buildings) => delete buildings.park.placement)),
		/buildings\.park: manca "placement"/);
	await assert.rejects(loadData(readWith("studies", (studies) => delete studies.physics.unlocks.recipes)),
		/studies\.physics: manca "unlocks\.recipes"/);
});

test("riferimenti sbagliati in risorse, carico, obiettivi ed eventi bloccano il caricamento", async () =>
{
	await assert.rejects(loadData(readWith("resources", (resources) => resources.metal.discovery = "gold")),
		/resources\.metal.*scoperta inesistente "gold"/);
	await assert.rejects(loadData(readWith("cargo", (cargo) => cargo.materials.items.unobtainium = { weight: 1 })),
		/cargo\.materials.*materiale inesistente "unobtainium"/);
	await assert.rejects(loadData(readWith("objectives", (objectives) => objectives.superintelligence.params.study = "magic")),
		/objectives\.superintelligence.*studio inesistente "magic"/);
	await assert.rejects(loadData(readWith("events", (events) => events.thaw.trigger.conditions[0].params = { consumes: "plutonium" })),
		/events\.thaw.*materiale inesistente "plutonium"/);
});

test("un pianeta di un tipo inesistente blocca il caricamento", async () =>
{
	await assert.rejects(loadData(readWith("planets", (planets) => planets.planets[0].type = "gas")),
		/planets\.ignis.*tipo di pianeta inesistente "gas"/);
});

test("i siti elencati dai pianeti si caricano con il resto dei dati", async () =>
{
	const data = await loadData(readData);
	assert.equal(data.sites["arida-canyon"].seed, 402);
	assert.equal(Object.keys(data.sites).length, data.planets.planets.flatMap((planet) => planet.sites).length);
});

test("un sito con parametri sbagliati blocca il caricamento", async () =>
{
	const wrong = (change) => loadData(readWith("sites/arida-canyon", change));
	await assert.rejects(wrong((site) => site.terrain.surface.shape = "spiral"), /sites\.arida-canyon.*forma.*"spiral"/);
	await assert.rejects(wrong((site) => site.terrain.deep = { rough: 60, impervious: 30, inaccessible: 20, scale: 8, shape: "patches" }),
		/sites\.arida-canyon.*deep.*110/);
	await assert.rejects(wrong((site) => site.id = "arida-dunes"), /sites\.arida-canyon.*"arida-dunes"/);
	await assert.rejects(wrong((site) => site.terrain.surface.height = 3), /sites\.arida-canyon.*proprietà sconosciuta "height"/);
	await assert.rejects(wrong((site) => site.terrain.surface.rough = -5), /sites\.arida-canyon.*surface.*"rough".*-5/);
	await assert.rejects(wrong((site) => site.terrain.surface.scale = 0), /sites\.arida-canyon.*surface.*"scale".*0/);
});

test("i posti fissi dell'orbita di osservazione non si cambiano dal tipo di pianeta; un'orbita ha un numero di posti oppure i posti fissi", async () =>
{
	const planetType = readWith("planets", (planets) => { Object.values(planets.planetTypes)[0].orbitSlots = { orbitObservation: 2 }; });
	await assert.rejects(loadData(planetType), /orbitObservation.*posti fissi/);
	const both = readWith("orbit", (orbit) => { orbit.orbits.orbitObservation.slots = 2; });
	await assert.rejects(loadData(both), /orbit\.orbits\.orbitObservation/);
	const unknown = readWith("buildings", (buildings) => { buildings.thermalSatelliteAdv.placement.requires = "orbitObservation"; });
	await assert.rejects(loadData(unknown), /thermalSatelliteAdv.*non è un'orbita né un posto fisso/);
});
