export interface PlantedCrop {
  itemId: string;
  seedId?: string;
  location: string;
  place: string;
  phases: number[];
  phase: number;
  day: number;
  regrowing: boolean;
  dead: boolean;
  valid: boolean;
}
const child = (e: Element, name: string) =>
  Array.from(e.children).find((c) => c.tagName === name);
export function readPlanted(locations: Element): PlantedCrop[] {
  const result: PlantedCrop[] = [];
  for (const crop of Array.from(locations.querySelectorAll("crop"))) {
    const soil = crop.parentElement;
    if (!soil) continue;
    const terrain =
      soil.parentElement?.tagName === "value" &&
      soil.parentElement.parentElement?.parentElement?.tagName ===
        "terrainFeatures";
    const pot =
      soil.tagName === "hoeDirt" &&
      soil.parentElement?.parentElement?.tagName === "value" &&
      soil.parentElement.parentElement.parentElement?.parentElement?.tagName ===
        "objects";
    if (!terrain && !pot) continue;
    const itemId = child(crop, "indexOfHarvest")?.textContent?.replace(
      /^\(O\)/,
      "",
    );
    if (!itemId) continue;
    let location: Element | null = soil;
    while (location && location !== locations && !child(location, "name"))
      location = location.parentElement;
    const name = (location && child(location, "name")?.textContent) || "";
    const outside = location && child(location, "isOutdoors")?.textContent;
    const place =
      name === "Greenhouse"
        ? "온실"
        : /^Island/.test(name)
          ? "진저섬"
          : outside === "true"
            ? "노지"
            : outside === "false"
              ? "실내"
              : "미확인";
    const phases = Array.from(child(crop, "phaseDays")?.children ?? []).map(
      (e) => Number(e.textContent),
    );
    const phase = Number(child(crop, "currentPhase")?.textContent ?? NaN),
      day = Number(child(crop, "dayOfCurrentPhase")?.textContent ?? NaN);
    result.push({
      itemId,
      seedId: child(crop, "seedIndex")?.textContent ?? undefined,
      location: name,
      place,
      phases,
      phase,
      day,
      regrowing:
        (child(crop, "fullGrown") ?? child(crop, "fullyGrown"))?.textContent ===
        "true",
      dead: child(crop, "dead")?.textContent === "true",
      valid:
        phases.length > 1 &&
        phases.length < 30 &&
        phases.every((n) => Number.isInteger(n) && n >= 0 && n <= 99999) &&
        Number.isInteger(phase) &&
        phase >= 0 &&
        phase < phases.length &&
        Number.isInteger(day) &&
        day >= -1 &&
        day <= 99999,
    });
  }
  return result;
}
export function daysToHarvest(p: PlantedCrop): number | null {
  if (!p.valid || p.dead) return null;
  if (p.phase === p.phases.length - 1)
    return p.regrowing ? Math.max(0, p.day) : 0;
  if (p.regrowing) return null;
  // The final entry is the mature sprite, not another growth stage.
  return Math.max(
    0,
    p.phases.slice(p.phase, -1).reduce((a, b) => a + b, 0) - p.day,
  );
}

export function readSnapshotPlots(plots: unknown[]): PlantedCrop[] {
  return plots.flatMap((value: any) => {
    const c = value?.crop;
    if (!c || typeof c.harvestItemId !== "string") return [];
    const phases = Array.isArray(c.phaseDays) ? c.phaseDays : [],
      location = typeof value.locationId === "string" ? value.locationId : "";
    return [
      {
        itemId: c.harvestItemId.replace(/^\(O\)/, ""),
        location,
        place:
          location === "Greenhouse"
            ? "온실"
            : /^Island/.test(location)
              ? "진저섬"
              : location === "Farm"
                ? "노지"
                : "미확인",
        phases,
        phase: c.currentPhase,
        day: c.dayOfCurrentPhase,
        regrowing: c.fullyGrown === true,
        dead: c.dead === true,
        valid:
          phases.length > 1 &&
          phases.length < 30 &&
          phases.every(
            (n: unknown) =>
              typeof n === "number" &&
              Number.isInteger(n) &&
              n >= 0 &&
              n <= 99999,
          ) &&
          Number.isInteger(c.currentPhase) &&
          c.currentPhase >= 0 &&
          c.currentPhase < phases.length &&
          Number.isInteger(c.dayOfCurrentPhase) &&
          c.dayOfCurrentPhase >= -1 &&
          c.dayOfCurrentPhase <= 99999,
      },
    ];
  });
}
