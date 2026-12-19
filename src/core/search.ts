import { normalize, type Mod, type Session, type Metadata } from "./model";
export const dictionary: Record<string, string[]> = {
  울타리: ["fence"],
  "나무 울타리": ["loosesprites/fence1"],
  "단단한 나무 울타리": ["loosesprites/fence5"],
  단단한나무: ["loosesprites/fence5"],
  피뢰침: ["lightning rod", "lightningrod"],
  초상화: ["portraits/"],
  "제작 기계": ["tilesheets/craftables", "data/bigcraftables"],
};
export function matches(text: string, query: string) {
  const q = normalize(query);
  if (!q) return true;
  const n = normalize(text);
  return n.includes(q) || (dictionary[q] ?? []).some((x) => n.includes(x));
}
export function modMatches(m: Mod, q: string, s: Session, meta?: Metadata) {
  return matches(
    [
      m.name,
      m.id,
      m.author,
      m.path,
      meta?.memo,
      meta?.usageMemo,
      ...s.events.filter((e) => e.modKey === m.key).map((e) => e.target),
    ].join(" "),
    q,
  );
}
export function targetLabel(target: string) {
  return (
    (
      {
        "LooseSprites/Fence1": "나무 울타리",
        "LooseSprites/Fence5": "단단한 나무 울타리",
      } as Record<string, string>
    )[target] ??
    (/(?:Data\/Furniture|TileSheets\/furniture)/i.test(target)
      ? "가구"
      : /BigCraftables|Craftables/i.test(target)
        ? "제작 기계"
        : /Buildings/i.test(target)
          ? "건물"
          : /Portraits\//i.test(target)
            ? "초상화"
            : /Characters\/Farmer|hairstyles|shirts|pants|hats/i.test(target)
              ? "의상 · 헤어"
              : /Characters\//i.test(target)
                ? "캐릭터"
                : /^Maps\//i.test(target)
                  ? "지도"
                  : /Objects|ObjectInformation/i.test(target)
                    ? "아이템"
                    : "기타 리텍")
  );
}
