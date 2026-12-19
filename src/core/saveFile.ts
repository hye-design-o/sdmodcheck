import type { Metadata, Mod, Session } from "./model";
import { normalize } from "./model";
import { safeUrl } from "./storage";

export const MAX_SAVE_BYTES = 10 * 1024 * 1024;
export interface SavedMod {
  key: string;
  id?: string;
  name: string;
  version?: string;
  author?: string;
  type: Mod["type"];
  framework: Mod["framework"];
  status: Mod["status"];
}
export interface SavedList {
  checkedAt: string;
  mods: SavedMod[];
}
export interface SavedNote {
  modId: string;
  value: Metadata;
}
export interface GardenSave {
  format: "mod-garden";
  version: 1;
  exportedAt: string;
  lastViewed: SavedList | null;
  notes: SavedNote[];
}
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const invalid = () =>
  new Error(
    "저장파일 내용이 올바르지 않아요. Mod Garden에서 내보낸 파일을 선택해 주세요.",
  );
function text(v: unknown, max = 1000, fallback?: string): string {
  if (v === undefined && fallback !== undefined) return fallback;
  if (typeof v !== "string" || v.length > max) throw invalid();
  return v;
}
function date(v: unknown): string {
  const value = text(v, 50);
  if (!Number.isFinite(Date.parse(value))) throw invalid();
  return value;
}
function oneOf<T extends string>(v: unknown, values: readonly T[]): T {
  if (!values.includes(v as T)) throw invalid();
  return v as T;
}
export function snapshot(session: Session): SavedList {
  return {
    checkedAt: session.importedAt,
    mods: session.mods.map((m) => ({
      key: m.key,
      ...(m.id ? { id: m.id } : {}),
      name: m.name,
      ...(m.version ? { version: m.version } : {}),
      ...(m.author ? { author: m.author } : {}),
      type: m.type,
      framework: m.framework,
      status: m.status,
    })),
  };
}
export function restoreList(list: SavedList): Session {
  return {
    id: crypto.randomUUID(),
    fingerprint: "saved-list",
    name: "저장한 모드 목록",
    raw: "",
    lines: [],
    importedAt: list.checkedAt,
    snapshot: true,
    mods: list.mods.map((m) => ({ ...m, lines: [] })),
    dependencies: [],
    events: [],
    issues: [],
    parsedMods: list.mods.filter(
      (m) => m.type === "DLL" && m.status === "로드 성공",
    ).length,
    parsedPacks: list.mods.filter(
      (m) => m.type === "팩" && m.status === "로드 성공",
    ).length,
    partial: true,
    hasTrace: false,
  };
}
export function parseSaveFile(raw: string): GardenSave {
  if (new Blob([raw]).size > MAX_SAVE_BYTES)
    throw new Error("저장파일이 너무 커요. 10MB 이하의 파일을 선택해 주세요.");
  let data: unknown;
  try {
    data = JSON.parse(raw.replace(/^\uFEFF/, ""));
  } catch {
    throw invalid();
  }
  if (!record(data) || data.format !== "mod-garden") throw invalid();
  if (data.version !== 1)
    throw new Error(
      "이 저장파일 버전은 아직 읽을 수 없어요. Mod Garden을 업데이트한 뒤 다시 시도해 주세요.",
    );
  if (!Array.isArray(data.notes) || data.notes.length > 10000) throw invalid();
  const ids = new Set<string>();
  const notes = data.notes.map((entry) => {
    if (!record(entry) || !record(entry.value)) throw invalid();
    const modId = text(entry.modId, 500).trim();
    const key = normalize(modId);
    if (!key || ids.has(key)) throw invalid();
    ids.add(key);
    const v = entry.value;
    const sourceUrl = text(v.sourceUrl, 4000, "");
    if (sourceUrl && !safeUrl(sourceUrl))
      throw new Error(
        "저장파일에 사용할 수 없는 출처 링크가 있어요. 기존 내용은 바뀌지 않았어요.",
      );
    const coverRelativePath = text(v.coverRelativePath, 2000, "").replaceAll(
      "\\",
      "/",
    );
    if (
      coverRelativePath.startsWith("/") ||
      coverRelativePath.includes(":") ||
      coverRelativePath.split("/").includes("..")
    )
      throw invalid();
    if (v.favorite !== undefined && typeof v.favorite !== "boolean")
      throw invalid();
    const value: Metadata = {
      memo: text(v.memo, 100000, ""),
      usageMemo: text(v.usageMemo, 100000, ""),
      sourceUrl,
      coverRelativePath,
      favorite: v.favorite === true,
      customCategory: text(v.customCategory, 80, "").trim(),
      ...(v.updatedAt ? { updatedAt: date(v.updatedAt) } : {}),
    };
    return { modId, value };
  });
  let lastViewed: SavedList | null = null;
  if (data.lastViewed !== null) {
    if (
      !record(data.lastViewed) ||
      !Array.isArray(data.lastViewed.mods) ||
      data.lastViewed.mods.length > 10000
    )
      throw invalid();
    const keys = new Set<string>();
    lastViewed = {
      checkedAt: date(data.lastViewed.checkedAt),
      mods: data.lastViewed.mods.map((m) => {
        if (!record(m)) throw invalid();
        const key = text(m.key, 1000);
        if (!key || keys.has(key)) throw invalid();
        keys.add(key);
        const mod: SavedMod = {
          key,
          name: text(m.name, 1000),
          type: oneOf(m.type, ["DLL", "팩", "미확인"]),
          framework: oneOf(m.framework, [
            "CP",
            "AT",
            "FS",
            "JA",
            "기타",
            "미확인",
          ]),
          status: oneOf(m.status, [
            "로드 성공",
            "로드 실패",
            "발견",
            "확인 불가",
          ]),
        };
        if (m.id !== undefined) mod.id = text(m.id, 500);
        if (m.version !== undefined) mod.version = text(m.version, 200);
        if (m.author !== undefined) mod.author = text(m.author, 1000);
        return mod;
      }),
    };
  }
  return {
    format: "mod-garden",
    version: 1,
    exportedAt: date(data.exportedAt),
    notes,
    lastViewed,
  };
}
export function createSaveFile(
  notes: SavedNote[],
  lastViewed: SavedList | null,
): GardenSave {
  // Validate our output too; only supported, portable fields are serialized.
  return parseSaveFile(
    JSON.stringify({
      format: "mod-garden",
      version: 1,
      exportedAt: new Date().toISOString(),
      notes,
      lastViewed,
    }),
  );
}
export function downloadSaveFile(save: GardenSave) {
  const blob = new Blob([JSON.stringify(save, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `mod-garden-${save.exportedAt.replace(/[:.]/g, "-")}.modgarden.json`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
