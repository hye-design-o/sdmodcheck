import type { Mod, Session, FolderMod, Metadata } from "./model";
export const categories = [
  "건물",
  "가구",
  "제작 기계",
  "캐릭터",
  "의상 · 헤어",
  "기타",
] as const;
export type Category = (typeof categories)[number];
export function categoriesFor(
  mod: Mod,
  session: Session,
  folder?: FolderMod,
): Category[] {
  const text = [
    ...session.events.filter((e) => e.modKey === mod.key).map((e) => e.target),
    ...(folder?.assets.map((a) => a.path + " " + (a.hint ?? "")) ?? []),
  ]
    .join(" ")
    .toLowerCase();
  const found: Category[] = [];
  if (
    /(?:buildings\/|data\/buildings|maps\/(?:farmhouse|greenhouse)|fence\d)/.test(
      text,
    )
  )
    found.push("건물");
  if (/furniture/.test(text)) found.push("가구");
  if (
    /craftable|lightning.?rod|keg|loom|tapper|preserves.?jar|mayonnaise/.test(
      text,
    )
  )
    found.push("제작 기계");
  if (/portraits\/|characters\/(?!farmer)/.test(text)) found.push("캐릭터");
  if (
    mod.framework === "FS" ||
    folder?.framework === "FS" ||
    /characters\/farmer|(?:shirts|pants|hats|hairstyles)\//.test(text)
  )
    found.push("의상 · 헤어");
  return found.length ? found : ["기타"];
}
export function coverFor(folder: FolderMod | undefined, meta?: Metadata) {
  return (
    folder?.assets.find(
      (a) => a.kind === "image" && a.path === meta?.coverRelativePath,
    ) ??
    folder?.preview ??
    folder?.assets.find((a) => a.kind === "image")
  );
}
export function displayName(name: string) {
  return name.replace(
    /^\[?(?:\((?:CP|AT|FS|JA)\)|\[(?:CP|AT|FS|JA)\])\s*/i,
    "",
  );
}
