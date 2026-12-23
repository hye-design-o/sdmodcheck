import { parseDataset, type Dataset } from "./efficiency";
import type { FarmSaveSummary } from "./farmSave";

const record = (value: unknown): Record<string, any> => {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("게임 데이터 파일 형식을 확인해 주세요.");
  return value as Record<string, any>;
};
export function gameDataDataset(
  objects: Record<string, any>,
  crops: Record<string, any>,
  machines: Record<string, any>,
  farm: FarmSaveSummary,
): Dataset {
  if (Object.keys(objects).length > 30000 || Object.keys(crops).length > 30000)
    throw new Error("게임 데이터 항목이 너무 많아요.");
  const items = Object.entries(objects).map(([id, raw]) => {
    const v = record(raw);
    return {
      itemId: id,
      name:
        typeof v.DisplayName === "string" &&
        !v.DisplayName.includes("[LocalizedText")
          ? v.DisplayName
          : v.Name,
      basePrice: typeof v.Price === "number" && v.Price >= 0 ? v.Price : null,
      category: v.Category,
      contextTags: [
        ...(Array.isArray(v.ContextTags) ? v.ContextTags : []),
        ...(v.Category === -79
          ? ["category_fruits"]
          : v.Category === -75
            ? ["category_vegetable"]
            : []),
      ],
    };
  });
  const plants = Object.entries(crops).map(([seed, raw]) => {
    const v = record(raw);
    return {
      seedItemId: seed,
      harvestItemId: v.HarvestItemId,
      seasons: v.Seasons,
      daysInPhase: v.DaysInPhase,
      regrowDays: v.RegrowDays,
      harvestMinStack: v.HarvestMinStack,
    };
  });
  const data = parseDataset(
    JSON.stringify({
      format: "mod-garden-farm",
      version: 1,
      farmId: farm.farmId ?? farm.key,
      exportedAt: new Date().toISOString(),
      items,
      crops: plants,
      machineData: machines,
    }),
  );
  const inventory = farm.inventory ? { ...farm.inventory } : undefined;
  if (inventory)
    for (const [id, stock] of Object.entries(farm.inventory!)) {
      if (data.items.some((item) => item.id === id)) continue;
      const match = id.match(/^(.*):(keg|jar)$/);
      if (!match) continue;
      const candidates = (
        match[2] === "keg" ? ["Wine", "Juice"] : ["Jelly", "Pickle"]
      )
        .map((kind) => `${match[1]}:${kind}`)
        .filter((key) => data.items.some((item) => item.id === key));
      if (candidates.length === 1) {
        delete inventory[id];
        inventory[candidates[0]] = (inventory[candidates[0]] ?? 0) + stock;
      }
    }
  return {
    ...data,
    exportedAt: undefined,
    inventory,
    machines: farm.machines
      ? {
          "(BC)12": farm.machines.keg,
          "(BC)15": farm.machines.jar,
          "(BC)163": farm.machines.cask,
        }
      : undefined,
    warnings: [
      ...data.warnings,
      "Content Patcher로 내보낸 게임 정보예요. 가방·농장 날짜는 연결한 세이브 기준이에요. 원본 모드 출처를 알 수 없는 품목은 ‘출처 미확인’에 표시해요.",
    ],
    source: "game-export",
  };
}
export async function readGameDataFiles(
  files: File[],
  farm: FarmSaveSummary,
): Promise<Dataset> {
  const known = new Map<string, Record<string, any>>();
  if (
    files.length > 4 ||
    files.reduce((n, f) => n + f.size, 0) > 64 * 1024 * 1024
  )
    throw new Error("게임 데이터 파일은 총 64MB 이내로 선택해 주세요.");
  for (const file of files) {
    const match = file.name.match(/^Data_(Objects|Crops|Machines)\.json$/i);
    if (!match)
      throw new Error(
        "Data_Objects.json과 Data_Machines.json을 함께 선택해 주세요. 작물 정보는 Data_Crops.json도 선택해 주세요.",
      );
    const key = match[1].toLowerCase();
    if (known.has(key))
      throw new Error(
        "같은 종류의 게임 데이터가 여러 개예요. 최신 파일 하나씩 선택해 주세요.",
      );
    try {
      known.set(key, record(JSON.parse(await file.text())));
    } catch {
      throw new Error(
        `${file.name}을 읽지 못했어요. Content Patcher로 내보낸 JSON인지 확인해 주세요.`,
      );
    }
  }
  if (!known.has("objects") || !known.has("machines"))
    throw new Error(
      "Data_Objects.json과 Data_Machines.json을 함께 선택해 주세요.",
    );
  return gameDataDataset(
    known.get("objects")!,
    known.get("crops") ?? {},
    known.get("machines")!,
    farm,
  );
}
