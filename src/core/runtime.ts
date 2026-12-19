import { type Session, type Issue, type Mod, normalize } from "./model";
interface LogEvent {
  time: string;
  level: string;
  source: string;
  text: string;
  lines: number[];
}
/** Each timestamp starts a new event, independently of stack depth or blank lines. */
function events(lines: string[]): LogEvent[] {
  const result: LogEvent[] = [];
  let current: LogEvent | undefined;
  lines.forEach((line, index) => {
    if (/^\[\d{2}:\d{2}:\d{2}\b/.test(line)) {
      const h = line.match(
        /^\[(\d{2}:\d{2}:\d{2})\s+(\w+)\s+([^\]]+)\]\s?(.*)$/,
      );
      current = h
        ? {
            time: h[1],
            level: h[2],
            source: h[3].trim(),
            text: h[4],
            lines: [index + 1],
          }
        : undefined;
      if (current) result.push(current);
    } else if (current && (line !== "" || index < lines.length - 1)) {
      current.text += "\n" + line;
      current.lines.push(index + 1);
    }
  });
  return result;
}
function matchedMod(key: string, mods: Mod[]): Mod | undefined {
  const candidates = mods
    .filter((m) => m.id && normalize(key).startsWith(normalize(m.id) + "."))
    .sort((a, b) => b.id!.length - a.id!.length);
  if (!candidates.length) return;
  const longest = candidates.filter(
    (m) => m.id!.length === candidates[0].id!.length,
  );
  return longest.length === 1 ? longest[0] : undefined;
}
export function settingLabel(key: string, packId?: string) {
  if (!packId) return "확인하지 못한 설정";
  const suffix = key.slice(packId.length + 1).replace(/^Building_/, "");
  const words: Record<string, string> = {
    "Mini-Obelisk": "미니 오벨리스크",
    Mailbox: "우편함",
    Spring: "봄",
    Summer: "여름",
    Fall: "가을",
    Winter: "겨울",
  };
  return suffix
    .split("_")
    .map((part) => words[part] ?? part)
    .join(" · ");
}
export function diagnoseRuntime(s: Session) {
  const all = events(s.lines),
    groups = new Map<string, Issue>(),
    consumed = new Set<number>();
  all.forEach((event, index) => {
    if (
      event.level !== "ERROR" ||
      !event.text.includes("KeyNotFoundException") ||
      !/GenericModConfigMenu\.Framework\.SpecificModConfigMenu\.\.?ctor\(/.test(
        event.text,
      ) ||
      !/GenericModConfigMenu\.Mod\.OpenModMenuNew\(/.test(event.text) ||
      !/StardewValley\.Menus\.TitleMenu\.update\(/.test(event.text)
    )
      return;
    const missing = event.text.match(
      /given key '([^']+)' was not present/,
    )?.[1];
    if (!missing) return;
    const mod = matchedMod(missing, s.mods);
    const groupKey =
      "gmcm-title:KeyNotFoundException:" + normalize(mod?.id ?? "unknown");
    let issue = groups.get(groupKey);
    if (!issue) {
      issue = {
        id: groupKey,
        severity: "게임 중 오류",
        title: "모드 설정을 열지 못했어요",
        detail: "타이틀 화면에서 일부 모드 설정을 찾지 못했어요.",
        lines: [],
        affected: mod ? [mod.key] : [],
        runtime: {
          location: "모드 설정",
          exception: "KeyNotFoundException",
          packId: mod?.id,
          modKey: mod?.key,
          count: 0,
          items: [],
          relatedLines: [],
          errorLines: [],
        },
      };
      groups.set(groupKey, issue);
    }
    const diagnosis = issue.runtime!;
    diagnosis.count++;
    let item = diagnosis.items.find((x) => x.key === missing);
    if (!item) {
      item = {
        key: missing,
        label: settingLabel(missing, mod?.id),
        times: [],
        count: 0,
      };
      diagnosis.items.push(item);
    }
    item.count++;
    if (!item.times.includes(event.time)) item.times.push(event.time);
    diagnosis.errorLines.push(...event.lines);
    event.lines.forEach((n) => consumed.add(n));
    const next = all[index + 1];
    if (
      next?.level === "WARN" &&
      next.source === event.source &&
      next.time === event.time &&
      /^WARNING: Mismatched UI Mode Push\/Pop counts\. Correcting\./.test(
        next.text,
      )
    ) {
      diagnosis.relatedLines.push(...next.lines);
      next.lines.forEach((n) => consumed.add(n));
    }
  });
  // Leave unrelated warning lines intact even when the original parser grouped them.
  s.issues = s.issues.flatMap((issue) => {
    if (!issue.lines.some((n) => consumed.has(n))) return [issue];
    const remaining = issue.lines.filter((n) => !consumed.has(n));
    return remaining.length
      ? [
          {
            ...issue,
            lines: remaining,
            detail: remaining.map((n) => s.lines[n - 1]).join("\n"),
          },
        ]
      : [];
  });
  for (const issue of groups.values()) {
    const r = issue.runtime!,
      mod = s.mods.find((m) => m.key === r.modKey);
    issue.title = `${mod?.name ?? "확인되지 않은 모드"}의 설정 ${r.items.length}개를 열지 못했어요`;
    issue.detail =
      `타이틀 화면에서 ${r.items.map((x) => x.label).join(", ")} 설정을 찾지 못했어요.` +
      (mod?.status === "로드 성공" ? " 모드는 정상적으로 불러왔어요." : "");
    issue.lines = [...new Set([...r.errorLines, ...r.relatedLines])].sort(
      (a, b) => a - b,
    );
    s.issues.push(issue);
  }
}
