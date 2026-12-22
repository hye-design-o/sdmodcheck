import type { Issue, Session } from "./model";
import { normalize } from "./model";

const header = /^\[([^\]]+?)\s+(TRACE|DEBUG|INFO|WARN|ERROR|ALERT)\s+([^\]]+)\]\s?(.*)$/;
export const mapWarning = /^SMAPI fixed maps loaded by this mod to prevent errors\.(?: See the log file for details\.)?$/;
const assetKey = (value: string) => value.replaceAll("\\", "/").toLowerCase();

/** Link only explicit map/loader matches in the same local timestamp window. */
export function diagnoseMapCorrections(session: Session) {
  const rows = session.lines.flatMap((line, index) => {
    const match = line.match(header);
    return match ? [{ line: index + 1, time: match[1], level: match[2], source: match[3], text: match[4].trim() }] : [];
  });
  const loads = rows.flatMap((row) => {
    if (row.level !== "TRACE" || row.source !== "SMAPI") return [];
    const match = row.text.match(/^(.+?) loaded asset '(.+)' \(for the '(.+)' content pack\)\.$/);
    return match ? [{ ...row, loader: match[1], target: match[2], pack: match[3] }] : [];
  });
  const fixes = rows.flatMap((row) => {
    if (row.source !== "SMAPI" || row.level !== "TRACE") return [];
    const match = row.text.match(/^Fixed broken map replacement: (.+?) loaded '(.+)' without a required tilesheet \(id: (.+?), source: (.+)\)\.$/);
    return match ? [{ ...row, loader: match[1], target: match[2], tileId: match[3], tileSource: match[4] }] : [];
  });
  const warnings = rows.filter((row) => row.level === "WARN" && mapWarning.test(row.text));
  const near = (a: typeof rows[number], b: typeof rows[number]) =>
    a.time === b.time && Math.abs(a.line - b.line) <= 40;
  const groups = new Map<string, Issue>();
  const consumed = new Set<number>();
  for (const fix of fixes) {
    const key = JSON.stringify([normalize(fix.loader), assetKey(fix.target)]);
    let issue = groups.get(key);
    if (!issue) {
      issue = {
        id: "map-correction:" + fix.line,
        source: fix.loader,
        severity: "자동 보정",
        title: "맵 자동 보정",
        detail: "",
        affected: [],
        lines: [],
        mapCorrection: { target: fix.target, loader: fix.loader, packs: [], tilesheets: [], count: 0 },
      };
      groups.set(key, issue);
    }
    const correction = issue.mapCorrection!;
    correction.count++;
    if (!correction.tilesheets.some((tile) => tile.id === fix.tileId && assetKey(tile.source) === assetKey(fix.tileSource)))
      correction.tilesheets.push({ id: fix.tileId, source: fix.tileSource });
    issue.lines.push(fix.line);
    consumed.add(fix.line);
    const candidates = loads.filter((load) => near(load, fix) && normalize(load.loader) === normalize(fix.loader) && assetKey(load.target) === assetKey(fix.target));
    const names = [...new Set(candidates.map((load) => load.pack))];
    // More than one pack could have loaded the same map: don't choose the nearest one.
    if (names.length === 1) {
      if (!correction.packs.includes(names[0])) correction.packs.push(names[0]);
      issue.lines.push(...candidates.map((load) => load.line));
      const mods = session.mods.filter((mod) => normalize(mod.name) === normalize(names[0]));
      if (mods.length === 1) issue.affected.push(mods[0].key);
    }
    for (const warning of warnings.filter((row) => near(row, fix) && normalize(row.source) === normalize(fix.loader))) {
      issue.lines.push(warning.line);
      consumed.add(warning.line);
    }
  }
  // Consume only linked evidence lines; retain any unrelated text in the same issue.
  session.issues = session.issues.flatMap((issue) => {
    if (!issue.lines.some((line) => consumed.has(line))) return [issue];
    const remaining = issue.lines.filter((line) => !consumed.has(line));
    if (!remaining.some((line) => session.lines[line - 1].trim())) return [];
    return [{ ...issue, lines: remaining, detail: remaining.map((line) => session.lines[line - 1].replace(header, "$4")).join("\n") }];
  });
  for (const warning of warnings.filter((row) => !consumed.has(row.line))) {
    const issue = session.issues.find((item) => item.lines.includes(warning.line));
    if (issue) {
      issue.severity = "자동 보정";
      issue.mapCorrection = { loader: warning.source, packs: [], tilesheets: [], count: 1 };
    }
  }
  for (const issue of groups.values()) {
    issue.lines = [...new Set(issue.lines)].sort((a, b) => a - b);
    issue.affected = [...new Set(issue.affected)];
    issue.detail = issue.lines.map((line) => session.lines[line - 1].replace(header, "$4")).join("\n");
    session.issues.push(issue);
  }
}
