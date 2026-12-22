import { readPlanted, type PlantedCrop } from "./planted";
export interface FarmSaveSummary {
  key: string;
  farmId?: string;
  planted?: PlantedCrop[];
  inventory?: Record<string, number>;
  name: string;
  year: number;
  season: string;
  day: number;
  money: number;
  modifiedAt: number;
  professions: number[];
  margin: number;
  machines: { keg: number; jar: number; cask: number } | null;
}
export const MAX_FARM_SAVE_BYTES = 20 * 1024 * 1024;
export async function readFarmSave(
  file: File,
  key: string,
): Promise<FarmSaveSummary> {
  if (file.size > MAX_FARM_SAVE_BYTES)
    throw new Error("세이브 파일이 너무 커서 읽지 못했어요.");
  const raw = await file.text();
  if (/<!DOCTYPE|<!ENTITY/i.test(raw))
    throw new Error("지원하지 않는 세이브 형식이에요.");
  const document = new DOMParser().parseFromString(raw, "application/xml");
  const root = document.documentElement;
  if (root.tagName !== "SaveGame" || document.querySelector("parsererror"))
    throw new Error(
      "농장 세이브 파일을 찾지 못했어요. SaveGameInfo 대신 확장자 없는 농장 파일을 선택해 주세요.",
    );
  const child = (parent: Element, name: string) =>
    Array.from(parent.children).find((el) => el.tagName === name);
  const number = (
    parent: Element,
    name: string,
    minimum: number,
    maximum: number,
  ) => {
    const text = child(parent, name)?.textContent ?? "";
    const value = Number(text);
    if (
      !text.trim() ||
      !Number.isInteger(value) ||
      value < minimum ||
      value > maximum
    )
      throw new Error(
        "세이브 내용을 확인하지 못했어요. 게임 저장이 끝난 뒤 다시 연결해 주세요.",
      );
    return value;
  };
  const player = child(root, "player");
  const season = child(root, "currentSeason")?.textContent ?? "";
  const seasons: Record<string, string> = {
    spring: "봄",
    summer: "여름",
    fall: "가을",
    winter: "겨울",
  };
  if (!player || !seasons[season])
    throw new Error("지원하지 않는 세이브 형식이에요.");
  const professions = Array.from(child(player, "professions")?.children ?? [])
    .map((entry) => Number(entry.textContent))
    .filter(Number.isInteger);
  const marginText =
    child(player, "difficultyModifier")?.textContent ??
    child(root, "difficultyModifier")?.textContent;
  const parsedMargin = marginText == null ? 1 : Number(marginText);
  if (![0.25, 0.5, 0.75, 1].includes(parsedMargin))
    throw new Error("이 농장의 수익 배율은 아직 지원하지 않아요.");
  const locations = child(root, "locations");
  const machines = locations ? { keg: 0, jar: 0, cask: 0 } : null;
  if (locations && machines) {
    for (const container of Array.from(locations.querySelectorAll("objects"))) {
      for (const entry of Array.from(container.children)) {
        const value = child(entry, "value");
        const object = value && Array.from(value.children)[0];
        if (!object || child(object, "bigCraftable")?.textContent !== "true")
          continue;
        const id = (
          child(object, "itemId")?.textContent ??
          child(object, "parentSheetIndex")?.textContent ??
          ""
        ).replace(/^\(BC\)/, "");
        if (id === "12") machines.keg++;
        if (id === "15") machines.jar++;
        if (id === "163") machines.cask++;
      }
    }
  }
  const inventory: Record<string, number> = {};
  const inventoryNode = child(player, "items");
  if (inventoryNode)
    for (const entry of Array.from(inventoryNode.children)) {
      if (child(entry, "bigCraftable")?.textContent === "true") continue;
      const id = (
        child(entry, "itemId")?.textContent ??
        child(entry, "parentSheetIndex")?.textContent ??
        ""
      ).replace(/^\(O\)/, "");
      const count = Number(child(entry, "stack")?.textContent ?? 1);
      const parent = child(entry, "preservedParentSheetIndex")?.textContent;
      const compound =
        parent && parent !== "-1" && ["348", "350", "342", "344"].includes(id)
          ? parent + (["348", "350"].includes(id) ? ":keg" : ":jar")
          : id === "346"
            ? "262:keg"
            : id === "303"
              ? "304:keg"
              : id;
      if (compound && Number.isInteger(count) && count > 0)
        inventory[compound] = (inventory[compound] ?? 0) + count;
    }
  return {
    planted: locations ? readPlanted(locations) : undefined,
    farmId: child(root, "uniqueIDForThisGame")?.textContent ?? undefined,
    inventory: inventoryNode ? inventory : undefined,
    professions,
    margin: parsedMargin,
    machines,
    key,
    name: (child(player, "farmName")?.textContent || "내 농장").slice(0, 100),
    year: number(root, "year", 1, 10000),
    season: seasons[season],
    day: number(root, "dayOfMonth", 1, 28),
    money: number(player, "money", 0, 2147483647),
    modifiedAt: file.lastModified,
  };
}
