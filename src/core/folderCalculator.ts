import JSON5 from "json5";
import { baseDataset, type Dataset } from "./efficiency";
import { gameDataDataset } from "./gameDataImport";
import type { FileEntry } from "./folders";
import type { FolderMod } from "./model";

export async function readFolderCalculator(
  entries: FileEntry[],
  mods: FolderMod[],
  signal: AbortSignal,
): Promise<Dataset> {
  const files = new Map(entries.map((e) => [e.path, e.file]));
  const objects: Record<string, any> = Object.create(null),
    crops: Record<string, any> = Object.create(null),
    machines: Record<string, any> = Object.create(null);
  const notes = new Set<string>();
  let bytes = 0;
  const check = () => {
    if (signal.aborted) throw new DOMException("연결 해제됨", "AbortError");
  };
  const read = async (path: string) => {
    check();
    const f = files.get(path);
    if (!f) return undefined;
    bytes += f.size;
    if (f.size > 8 * 1024 * 1024 || bytes > 32 * 1024 * 1024)
      throw new Error("가격 정보 파일이 커서 게임 정보 내보내기가 필요해요.");
    const result = JSON5.parse(await f.text());
    check();
    return result;
  };
  for (const mod of mods) {
    try {
      const i18n = {
        ...(await read(mod.root + "i18n/default.json")),
        ...(await read(mod.root + "i18n/ko.json")),
      };
      const resolve = (value: any): any => {
        if (typeof value === "string")
          return value
            .replace(/\{\{ModId\}\}/g, mod.id)
            .replace(/\{\{i18n:([^}]+)\}\}/g, (all, key) =>
              typeof i18n[key] === "string" ? i18n[key] : all,
            );
        if (Array.isArray(value)) return value.map(resolve);
        if (value && typeof value === "object")
          return Object.fromEntries(
            Object.entries(value).map(([k, v]) => [resolve(k), resolve(v)]),
          );
        return value;
      };
      if (mod.framework === "CP") {
        const visited = new Set<string>();
        const visit = async (path: string): Promise<void> => {
          path = path.replaceAll("\\", "/");
          if (
            path.startsWith("/") ||
            path.split("/").includes("..") ||
            path.includes("{{") ||
            visited.has(path)
          )
            return;
          if (visited.size >= 100)
            throw new Error("포함 파일이 많아 게임 정보 내보내기가 필요해요.");
          visited.add(path);
          const doc = await read(mod.root + path);
          for (const original of doc?.Changes ?? []) {
            check();
            const patch = resolve(original);
            if (patch.When || patch.Target?.includes("{{")) {
              notes.add(
                "조건에 따라 달라지는 모드 정보는 게임에서 내보내야 해요.",
              );
              continue;
            }
            if (
              patch.Action === "Include" &&
              typeof patch.FromFile === "string"
            ) {
              await visit(patch.FromFile);
              continue;
            }
            const target =
              patch.Target === "Data/Objects"
                ? objects
                : patch.Target === "Data/Crops"
                  ? crops
                  : patch.Target === "Data/Machines"
                    ? machines
                    : undefined;
            if (!target) continue;
            if (
              patch.Action !== "EditData" ||
              !patch.Entries ||
              patch.Fields ||
              patch.MoveEntries
            ) {
              notes.add("부분 수정·교체된 게임 정보는 게임에서 내보내야 해요.");
              continue;
            }
            for (const [id, value] of Object.entries(patch.Entries)) {
              if (
                id.includes("{{") ||
                !value ||
                typeof value !== "object" ||
                JSON.stringify(value).includes("{{")
              ) {
                notes.add("해석할 수 없는 모드 설정은 제외했어요.");
                continue;
              }
              if (target[id]) {
                notes.add(
                  "여러 모드가 같은 항목을 수정해 게임 정보 확인이 필요해요.",
                );
                if (target === objects) target[id].Price = null;
                else if (target === crops) target[id].DaysInPhase = [];
                else
                  for (const rule of target[id].OutputRules ?? [])
                    for (const trigger of rule.Triggers ?? [])
                      trigger.Condition = "폴더 적용 순서 미확인";
                continue;
              }
              target[id] = value;
            }
          }
        };
        await visit("content.json");
      }
      if (mod.framework === "JA") {
        for (const e of entries.filter(
          (e) => e.path.startsWith(mod.root) && /\/object\.json$/i.test(e.path),
        )) {
          const value = await read(e.path);
          if (typeof value?.Name === "string")
            objects[`folder:${mod.id}:${e.path.slice(mod.root.length)}`] = {
              Name:
                (value.TranslationKey &&
                  i18n[`${value.TranslationKey}.name`]) ||
                value.Name,
              Price: value.Price,
              Category: value.Category,
            };
        }
        notes.add(
          "JA 아이템은 폴더 가격 미리보기예요. 게임의 품목·숙성 규칙과 연결하려면 게임 정보를 내보내 주세요.",
        );
      }
    } catch (error) {
      check();
      notes.add(
        `${mod.name}: ${error instanceof Error ? error.message : "가격 정보를 읽지 못했어요."}`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  const base = baseDataset();
  const dummy = {
    key: "folder",
    name: "",
    year: 1,
    season: "봄",
    day: 1,
    money: 0,
    modifiedAt: 0,
    professions: [],
    margin: 1,
    machines: null,
  };
  // Partial entries cannot be treated as complete object definitions.
  for (const [id, value] of Object.entries(objects)) {
    if (
      typeof value.Name !== "string" &&
      typeof value.DisplayName !== "string"
    ) {
      value.Name =
        base.items.find((i) => i.id === id)?.name ??
        "모드 아이템 · 이름 미확인";
    }
  }
  for (const [seed, value] of Object.entries(crops)) {
    if (
      typeof value.HarvestItemId !== "string" ||
      !Array.isArray(value.Seasons) ||
      !Array.isArray(value.DaysInPhase)
    ) {
      delete crops[seed];
      notes.add("일부 작물의 성장 정보가 불완전해 제외했어요.");
    }
  }
  if (!Object.keys(objects).length)
    notes.add(
      "연결한 폴더에서 읽을 수 있는 아이템 가격 정보가 없어요. 게임 정보를 내보내면 더 많은 품목을 확인할 수 있어요.",
    );
  let imported: Dataset;
  try {
    imported = gameDataDataset(objects, crops, machines, dummy);
  } catch (error) {
    check();
    return {
      ...base,
      source: "folder",
      warnings: [
        "모드 폴더는 연결됐지만 가격 정보를 계산기에 읽지 못했어요. 게임 정보 내보내기를 사용해 주세요.",
      ],
    };
  }
  const ids = new Set(imported.items.map((i) => i.id));
  const replaced = (id: string) =>
    ids.has(id) || [...ids].some((key) => id.startsWith(key + ":"));
  return {
    ...base,
    source: "folder",
    items: [
      ...base.items.filter((i) => !replaced(i.id)),
      ...imported.items.map((i) => ({ ...i, origin: "mod" as const })),
    ],
    plants: [...base.plants.filter((p) => !ids.has(p.id)), ...imported.plants],
    recipes: [
      ...base.recipes.filter(
        (r) =>
          !replaced(r.input) &&
          !replaced(r.output) &&
          !Object.hasOwn(machines, r.machine),
      ),
      ...imported.recipes,
    ],
    aging: [
      ...base.aging.filter(
        (a) => !replaced(a.item) && !Object.hasOwn(machines, "(BC)163"),
      ),
      ...imported.aging,
    ],
    warnings: [
      "연결한 모드 폴더의 설정 미리보기예요. 게임에서 실제 적용된 가격·숙성 규칙은 게임 정보 내보내기로 확인해 주세요.",
      ...notes,
    ],
  };
}
