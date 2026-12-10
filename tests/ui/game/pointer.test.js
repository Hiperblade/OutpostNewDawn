import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../../../core/data/load.js";
import { createPointer, withTool, withBuilding, withPickerToggled, withLayer, cancelled, afterCommand, withPageToggled, withFocus } from "../../../ui/game/pointer.js";
import { readData } from "../../helpers/files.js";

const data = await loadData(readData);
const place = (item) => ({ command: "place", args: [item, { x: 1, y: 1 }, "surface"] });

test("strumento ed edificio scelto si escludono; scegliere un edificio chiude il selettore", () =>
{
	const open = withPickerToggled(withTool(createPointer(), "dozer"));
	const chosen = withBuilding(open, "warehouse");
	assert.deepEqual([chosen.tool, chosen.building, chosen.pickerOpen], [null, "warehouse", false]);
	assert.deepEqual([withTool(chosen, "pipe").building, withTool(chosen, "pipe").tool], [null, "pipe"]);
});

test("un edificio esce dalla modalità dopo un piazzamento riuscito; dopo uno fallito, e per condotti e robot, no", () =>
{
	const chosen = withBuilding(createPointer(), "warehouse");
	assert.equal(afterCommand(chosen, place("warehouse"), "ok").building, null);
	assert.equal(afterCommand(chosen, place("warehouse"), { reason: "occupied" }).building, "warehouse");
	const pipe = withTool(createPointer(), "pipe");
	assert.equal(afterCommand(pipe, place("pipeSurface"), "ok").tool, "pipe");
});

test("Esc annulla il piazzamento, poi chiude il selettore, poi il pannello", () =>
{
	let pointer = { ...withPickerToggled(withBuilding(createPointer(), "warehouse")), pickerOpen: true, selected: { x: 1, y: 1 } };
	pointer = cancelled(pointer);
	assert.deepEqual([pointer.building, pointer.pickerOpen, pointer.selected], [null, true, { x: 1, y: 1 }]);
	pointer = cancelled(pointer);
	assert.deepEqual([pointer.pickerOpen, pointer.selected], [false, { x: 1, y: 1 }]);
	assert.equal(cancelled(pointer).selected, null);
});

test("cambiando strato l'edificio scelto si annulla se non va in quello strato; lo strumento resta", () =>
{
	const chosen = withBuilding(createPointer(), "warehouse");
	assert.equal(withLayer(chosen, "underground", data).building, null);
	assert.equal(withLayer(chosen, "surface", data).building, "warehouse");
	assert.equal(withLayer(withTool(createPointer(), "pipe"), "deep", data).tool, "pipe");
});

test("una pagina si apre e si chiude, aprendone un'altra la prima si chiude; Esc la chiude prima di tutto il resto", () =>
{
	const open = withPageToggled(withBuilding(createPointer(), "warehouse"), "report");
	assert.equal(open.page, "report");
	assert.deepEqual([cancelled(open).page, cancelled(open).building], [null, "warehouse"]);
	assert.equal(withPageToggled(open, "report").page, null);
	assert.equal(withPageToggled(open, "production").page, "production");
});

test("un clic su un edificio del Report lo chiude, va nello strato dell'edificio, lo seleziona e chiede di centrarlo", () =>
{
	const open = withPageToggled(withTool(createPointer(), "dozer"), "report");
	const focused = withFocus(open, { x: 4, y: 7, layer: "underground" });
	assert.deepEqual([focused.page, focused.layer, focused.selected, focused.tool], [null, "underground", { x: 4, y: 7 }, null]);
	assert.deepEqual(focused.focus, { x: 4, y: 7, serial: 1 });
	assert.equal(withFocus(focused, { x: 4, y: 7, layer: "underground" }).focus.serial, 2, "anche sullo stesso edificio la mappa si ricentra");
});
