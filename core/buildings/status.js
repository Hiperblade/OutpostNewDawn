/**
 * Lo stato degli edifici piazzati (docs/core/map.md, "core/buildings"): cantiere, attivo, fermo, a riposo,
 * spento, in demolizione o scollegato. Gli ultimi quattro vengono dal lavoro previsto per il turno.
 */

/**
 * @param {{ efficiency: number, reasons: { reason: string }[] } | undefined} work il lavoro previsto dell'edificio
 * @returns {"construction" | "active" | "stopped" | "idle" | "off" | "demolishing" | "disconnected"}
 */
export function buildingStatus(building, work)
{
	const reasons = (work?.reasons ?? []).map((each) => each.reason);
	if(reasons.includes("disconnected"))
	{
		return "disconnected";
	}
	if(building.construction)
	{
		return "construction";
	}
	if(reasons.includes("demolishing"))
	{
		return "demolishing";
	}
	if(reasons.includes("off"))
	{
		return "off";
	}
	if(reasons.includes("idle"))
	{
		return "idle";
	}
	return work?.efficiency === 0 ? "stopped" : "active";
}
