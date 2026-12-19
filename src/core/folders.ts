import { extractUsage } from "./usage";
import JSON5 from "json5";
import {
  type FolderIndex,
  type FolderMod,
  type LocalAsset,
  normalize,
  framework,
} from "./model";
export interface FileEntry {
  path: string;
  file: File;
}
const aborted = (signal: AbortSignal) => {
  if (signal.aborted) throw new DOMException("연결 해제됨", "AbortError");
};
export async function indexFiles(
  entries: FileEntry[],
  signal: AbortSignal,
): Promise<FolderIndex> {
  const result: FolderIndex = {
    mods: [],
    errors: [],
    count: entries.length,
    mode: "fallback",
  };
  const map = new Map(entries.map((e) => [e.path, e.file]));
  const manifests = entries.filter(
    (e) => e.path.split("/").at(-1)?.toLowerCase() === "manifest.json",
  );
  const roots = manifests.map((e) => e.path.slice(0, -"manifest.json".length));
  for (const entry of manifests) {
    aborted(signal);
    const root = entry.path.slice(0, -"manifest.json".length);
    try {
      const manifest = JSON5.parse(await entry.file.text());
      aborted(signal);
      if (typeof manifest.UniqueID !== "string")
        throw new Error("모드 ID를 찾지 못했어요.");
      const id = manifest.UniqueID;
      const m: FolderMod = {
        id,
        name: manifest.Name ?? id,
        version: String(manifest.Version ?? ""),
        root,
        framework: manifest.ContentPackFor
          ? framework(manifest.ContentPackFor.UniqueID)
          : "미확인",
        dependencies: [],
        assets: [],
        notes: [],
      };
      const add = (d: any, required: boolean) => {
        if (typeof d?.UniqueID === "string")
          m.dependencies.push({
            from: normalize(id),
            to: d.UniqueID,
            kind: required ? "필수" : "선택",
            minimum:
              typeof d.MinimumVersion === "string"
                ? d.MinimumVersion
                : undefined,
            source: "폴더",
            lines: [],
          });
      };
      if (manifest.ContentPackFor) add(manifest.ContentPackFor, true);
      if (Array.isArray(manifest.Dependencies))
        for (const d of manifest.Dependencies) add(d, d.IsRequired !== false);
      const own = entries.filter(
        (e) =>
          e.path.startsWith(root) &&
          !roots.some(
            (r) => r !== root && r.startsWith(root) && e.path.startsWith(r),
          ),
      );
      for (const e of own)
        if (/\.(png|webp|jpe?g|xnb)$/i.test(e.path))
          m.assets.push({
            path: e.path.slice(root.length),
            file: e.file,
            kind: /\.xnb$/i.test(e.path) ? "xnb" : "image",
          });
      let config: Record<string, unknown> = {};
      if (map.has(root + "config.json"))
        try {
          config = JSON5.parse(await map.get(root + "config.json")!.text());
        } catch {
          m.notes.push("설정 파일(config.json)을 읽지 못했어요.");
        }
      const visited = new Set<string>();
      async function readCP(path: string) {
        if (visited.has(path)) return;
        visited.add(path);
        aborted(signal);
        const file = map.get(root + path);
        if (!file) {
          m.notes.push(path + " 파일을 찾지 못했어요.");
          return;
        }
        try {
          const content = JSON5.parse(await file.text());
          for (const patch of content.Changes ?? []) {
            if (
              patch.Action === "Include" &&
              typeof patch.FromFile === "string" &&
              !patch.When &&
              !patch.FromFile.includes("{{")
            ) {
              const safe = patch.FromFile.replaceAll("\\", "/");
              if (!safe.split("/").includes("..")) await readCP(safe);
              continue;
            }
            if (typeof patch.FromFile !== "string") continue;
            const source = patch.FromFile.replace(
              /\{\{([^}]+)\}\}/g,
              (_: string, key: string) =>
                typeof config[key] === "string"
                  ? String(config[key])
                  : "{{" + key + "}}",
            );
            const unresolved = source.includes("{{") || !!patch.When;
            const hint = `${patch.Action ?? "패치"} · ${patch.Target ?? "대상 미확인"}${patch.ToArea ? " · 영역 " + JSON.stringify(patch.ToArea) : ""}${unresolved ? " · 조건 확인 필요 " + JSON.stringify(patch.When ?? {}) : " · 파일 후보 (실제 적용 미확인)"}`;
            const asset = m.assets.find(
              (a) => a.path === source.replaceAll("\\", "/"),
            );
            if (asset) asset.hint = hint;
            else m.notes.push(hint + " · " + source);
          }
        } catch {
          m.notes.push(path + " 파일을 읽지 못했어요.");
        }
      }
      if (map.has(root + "content.json")) await readCP("content.json");
      for (const e of own.filter((e) => e.path.endsWith("/texture.json")))
        try {
          const t = JSON5.parse(await e.file.text());
          const dir = e.path.slice(root.length, -"texture.json".length);
          for (const a of m.assets.filter((a) => a.path.startsWith(dir)))
            a.hint = `선택형 팩 · ${t.ItemName ?? "대상 미확인"} · ${(t.ManualVariations ?? []).map((v: any) => v.Name ?? v.Id).join(", ")} · 게임 내 선택 미확인`;
        } catch {
          m.notes.push(e.path.slice(root.length) + " 파일을 읽지 못했어요.");
        }
      m.usage = await extractUsage(
        own.map((e) => ({ ...e, path: e.path.slice(root.length) })),
        manifest,
        signal,
      );
      result.mods.push(m);
    } catch (e) {
      result.errors.push(
        entry.path +
          ": " +
          (e instanceof Error && e.message === "모드 ID를 찾지 못했어요."
            ? e.message
            : "파일을 읽지 못했어요. 원본 모드 폴더를 다시 연결해 주세요."),
      );
    }
    await new Promise((r) => setTimeout(r, 0));
  }
  aborted(signal);
  return result;
}
export async function walkDirectory(
  handle: any,
  signal: AbortSignal,
  prefix = "",
): Promise<FileEntry[]> {
  const out: FileEntry[] = [];
  for await (const child of handle.values()) {
    aborted(signal);
    const path = prefix + child.name;
    if (child.kind === "directory")
      out.push(...(await walkDirectory(child, signal, path + "/")));
    else out.push({ path, file: await child.getFile() });
  }
  return out;
}
