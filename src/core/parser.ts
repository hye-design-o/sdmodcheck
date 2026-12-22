import { diagnoseMapCorrections } from "./mapCorrections";
import { diagnoseRuntime } from "./runtime";
import {
  type Session,
  type Mod,
  type Dependency,
  type Issue,
  normalize,
  framework,
} from "./model";
const header =
  /^\[([^\]]+?)\s+(TRACE|DEBUG|INFO|WARN|ERROR|ALERT)\s+([^\]]+)\]\s?(.*)$/;
const ids = (s: string) =>
  s
    .split(/,\s*/)
    .map((x) => x.trim())
    .filter(Boolean);
export function parseLog(raw: string, name = "SMAPI 로그"): Session {
  if (!raw.trim())
    throw new Error("빈 파일이에요. SMAPI 로그를 다시 선택해 주세요.");
  const lines = raw.replace(/^\uFEFF/, "").split(/\r?\n/);
  if (!lines.some((l) => /\bSMAPI\]/.test(l)))
    throw new Error(
      "SMAPI 로그가 아니에요. SMAPI-latest.txt 파일을 선택해 주세요.",
    );
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++)
    hash = Math.imul(hash ^ raw.charCodeAt(i), 16777619);
  const s: Session = {
    id: crypto.randomUUID(),
    fingerprint: String(hash >>> 0) + ":" + raw.length,
    name,
    raw,
    lines,
    importedAt: new Date().toISOString(),
    mods: [],
    dependencies: [],
    events: [],
    issues: [],
    parsedMods: 0,
    parsedPacks: 0,
    partial: false,
    hasTrace: false,
  };
  let current: Mod | undefined,
    section: "DLL" | "팩" | undefined,
    lastIssue: Issue | undefined;
  let noticeIndent = 0, noticeLevel = "";
  const byName = (n: string) =>
    s.mods.filter((m) => normalize(m.name) === normalize(n));
  function dep(from: string, to: string, line: number) {
    const prev = s.dependencies.find(
      (d) => d.from === from && normalize(d.to) === normalize(to),
    );
    if (prev) prev.lines.push(line);
    else
      s.dependencies.push({
        from,
        to,
        kind: "필수",
        source: "로그",
        lines: [line],
      });
  }
  const pending: { mod: Mod; name: string; line: number }[] = [];
  function failure(mod: Mod, reason: string, line: number) {
    mod.status = "로드 실패";
    if (!mod.lines.includes(line)) mod.lines.push(line);
    const missing = reason.match(
      /requires mods which aren't installed \(([^)]+)\)/,
    );
    const needed = reason.match(
      /needs the '(.+)' mod, which couldn't be loaded/,
    );
    if (missing)
      for (const id of ids(missing[1])) {
        dep(mod.key, id, line);
        const old = s.issues.find(
          (x) => normalize(x.missingId ?? "") === normalize(id),
        );
        if (old) {
          if (!old.affected.includes(mod.key)) old.affected.push(mod.key);
          old.lines.push(line);
        } else
          s.issues.push({
            id: "missing:" + normalize(id),
            severity: "실행 실패",
            title: `필수 선행 ${id} 누락`,
            detail: reason,
            lines: [line],
            affected: [mod.key],
            missingId: id,
          });
      }
    else {
      if (needed) pending.push({ mod, name: needed[1], line });
      const old = s.issues.find(
        (x) => x.affected.includes(mod.key) && x.detail === reason,
      );
      if (old) old.lines.push(line);
      else
        s.issues.push({
          id: "failed:" + mod.key + ":" + line,
          severity: "실행 실패",
          title: mod.name + " 로드 실패",
          detail: reason,
          lines: [line],
          affected: [mod.key],
        });
    }
  }
  lines.forEach((line, i) => {
    const n = i + 1,
      h = line.match(header);
    if (!h) {
      if (/^\[\d{2}:\d{2}:\d{2}\b/.test(line)) lastIssue = undefined;
      if (lastIssue && (line !== "" || i < lines.length - 1)) {
        lastIssue.detail += "\n" + line;
        lastIssue.lines.push(n);
      }
      return;
    }
    const [, time, level, source, body] = h;
    const text = body.trim();
    const indent = body.length - body.trimStart().length;
    const separator = /^[-=─━_]{3,}$/.test(text);
    // SMAPI adds a timestamp to every line of a structured warning.
    // Keep deeper-indented explanations and lists with their heading, but
    // never absorb a new source, severity, or same-level warning heading.
    if (
      lastIssue && level === "WARN" && noticeLevel === level &&
      lastIssue.source === source &&
      (separator || !text || indent > noticeIndent ||
        (/^Changed save serializer\b/i.test(lastIssue.detail) &&
          /^(?:These mods change the save serializer\b|you uninstall these mods\.|-\s+)/i.test(text)))
    ) {
      lastIssue.detail += "\n" + text;
      lastIssue.lines.push(n);
      return;
    }
    lastIssue = undefined;
    if (level === "TRACE") s.hasTrace = true;
    const v = text.match(/SMAPI (\S+) with Stardew Valley (.+?) on (.+)/);
    if (v) {
      s.smapiVersion = v[1];
      s.gameVersion = v[2];
      s.os = v[3];
    }
    if (text.startsWith("Mods go here:")) s.modsPath = text.slice(13).trim();
    if (text.startsWith("Log started at ")) s.loggedAt = text.slice(15);
    const discovered = text.match(
      /^(.+?) \(from (.+), ID: ([^,)]+)(?:, assembly version: ([^)]+))?\)(.*)$/,
    );
    if (level === "TRACE" && source === "SMAPI" && discovered) {
      const [, modName, path, id, version, tail] = discovered;
      const key = normalize(id);
      let m = s.mods.find((x) => x.key === key && x.path === path);
      if (!m) {
        m = {
          key: s.mods.some((x) => x.key === key) ? key + "@" + n : key,
          id,
          name: modName,
          path,
          version,
          type: tail.includes("[content pack]") ? "팩" : "DLL",
          framework: "미확인",
          status: "발견",
          lines: [],
        };
        s.mods.push(m);
      }
      m.lines.push(n);
      current = m;
      return;
    }
    if (level === "TRACE" && text.startsWith("Failed:") && current) {
      failure(current, text.slice(7).trim(), n);
      return;
    }
    const loaded = text.match(/^Loaded (\d+) (mods|content packs):$/);
    if (loaded) {
      section = loaded[2] === "mods" ? "DLL" : "팩";
      if (section === "DLL") s.declaredMods = +loaded[1];
      else s.declaredPacks = +loaded[1];
      return;
    }
    const entry = text.match(/^(.+?) (\S+) by (.+?)(?: \| (.*))?$/);
    if (
      level === "INFO" &&
      source === "SMAPI" &&
      entry &&
      (section || entry[4] !== undefined)
    ) {
      const [, modName, version, author, description = ""] = entry;
      const entryType = /^for /.test(description) ? "팩" : (section ?? "DLL");
      let candidates = byName(modName).filter((m) => m.type === entryType);
      if (candidates.length > 1)
        candidates = candidates.filter(
          (m) => !m.version || m.version === version,
        );
      let m = candidates.length === 1 ? candidates[0] : undefined;
      if (!m) {
        const existing = s.mods.find(
          (m) =>
            m.name === modName &&
            m.version === version &&
            m.author === author &&
            m.type === entryType &&
            m.status === "로드 성공",
        );
        if (existing) return;
        m = {
          key: "log:" + n,
          name: modName,
          type: entryType,
          version,
          author,
          framework: "미확인",
          status: "확인 불가",
          lines: [],
        };
        s.mods.push(m);
      }
      m.version = version;
      m.author = author;
      m.status = "로드 성공";
      m.lines.push(n);
      const target = description.match(/^for (.+?)(?: \||$)/);
      if (target) m.targetName = target[1];
      return;
    }
    if (
      level !== "INFO" ||
      source !== "SMAPI" ||
      (text && !/^[- ]+$/.test(text))
    )
      section = undefined;
    const skip = text.match(/^- (.+?) (\S+) because (.+)$/);
    if (level === "ERROR" && skip) {
      const [, modName, version, reason] = skip;
      let candidates = byName(modName).filter((m) => m.status === "로드 실패");
      const missing = reason.match(/\(([^)]+)\)/)?.[1];
      if (missing) {
        const matched = candidates.filter((m) =>
          s.dependencies.some(
            (d) => d.from === m.key && normalize(d.to) === normalize(missing),
          ),
        );
        if (matched.length) candidates = matched;
      } else if (reason.includes("couldn't be loaded")) {
        const matched = candidates.filter((m) =>
          pending.some((p) => p.mod.key === m.key),
        );
        if (matched.length) candidates = matched;
      }
      let m = candidates.length === 1 ? candidates[0] : undefined;
      if (!m) {
        m = {
          key: "failed:" + n,
          name: modName,
          version,
          type: "미확인",
          framework: "미확인",
          status: "로드 실패",
          lines: [],
        };
        s.mods.push(m);
      }
      m.version ??= version;
      failure(m, reason, n);
      return;
    }
    const event = text.match(
      /^Content Patcher (?:loaded asset '(.+?)'|edited (.+?)) \(for the '(.+)' content pack\)\./,
    );
    if (event)
      s.events.push({
        target: event[1] ?? event[2],
        action: event[1] ? "로드" : "수정",
        name: event[3],
        time,
        line: n,
      });
    const update = text.match(
      /^(.+?) (\S+): (https?:\/\/\S+) \(you have (.+)\)/,
    );
    if (level === "ALERT" && update) {
      s.issues.push({
        id: "update:" + n,
        severity: "업데이트",
        title: update[1],
        detail: `${update[4]} → ${update[2]} · 게임 실행 당시 버전`,
        url: update[3],
        lines: [n],
        affected: byName(update[1]).map((m) => m.key),
      });
      return;
    }
    const corrected = text.startsWith("Fixed broken map replacement:") ||
      /^WARNING: Mismatched UI Mode Push\/Pop counts\. Correcting\.?$/i.test(text);
    if (
      (level === "WARN" || level === "ERROR" || corrected) &&
      !!text && !separator && text !== "Skipped mods"
    ) {
      noticeIndent = indent;
      noticeLevel = level;
      lastIssue = {
        id: "notice:" + n,
        source,
        severity: corrected
          ? "자동 보정"
          : level === "ERROR"
            ? "게임 중 오류"
            : "주의",
        title: corrected
          ? "지도 자동 보정"
          : text.includes("modified or corrupted")
            ? "원본 변경 감지"
            : text.includes("save serializer")
              ? "저장 형식 변경"
              : source + " " + (level === "ERROR" ? "오류" : "경고"),
        detail: text,
        lines: [n],
        affected: [],
      };
      s.issues.push(lastIssue);
    }
  });
  for (const m of s.mods)
    if (m.targetName) {
      const targets = byName(m.targetName).filter((x) => x.id);
      if (targets.length === 1) {
        dep(m.key, targets[0].id!, m.lines.at(-1)!);
        m.framework = framework(targets[0].id!);
      } else
        m.framework = framework(
          (
            {
              "Content Patcher": "Pathoschild.ContentPatcher",
              "Alternative Textures": "PeacefulEnd.AlternativeTextures",
              "Fashion Sense": "PeacefulEnd.FashionSense",
              "Json Assets": "spacechase0.JsonAssets",
            } as Record<string, string>
          )[m.targetName] ?? "",
        );
    }
  for (const p of pending) {
    const targets = byName(p.name).filter((x) => x.key !== p.mod.key);
    if (targets.length === 1 && targets[0].id)
      dep(p.mod.key, targets[0].id, p.line);
  }
  for (const e of s.events) {
    const candidates = byName(e.name);
    if (candidates.length === 1) e.modKey = candidates[0].key;
  }
  s.parsedMods = s.mods.filter(
    (m) => m.type === "DLL" && m.status === "로드 성공",
  ).length;
  s.parsedPacks = s.mods.filter(
    (m) => m.type === "팩" && m.status === "로드 성공",
  ).length;
  s.partial =
    !s.hasTrace ||
    s.declaredMods === undefined ||
    s.declaredPacks === undefined ||
    s.declaredMods !== s.parsedMods ||
    s.declaredPacks !== s.parsedPacks;
  diagnoseRuntime(s);
  diagnoseMapCorrections(s);
  const warnings = new Map<string, Issue>();
  s.issues = s.issues.filter((issue) => {
    if (issue.runtime || issue.mapCorrection?.target || !["주의", "자동 보정"].includes(issue.severity)) return true;
    const content = issue.detail.split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !/^[-=─━_]{3,}$/.test(line))
      .join(" ").replace(/\s+/g, " ");
    const key = JSON.stringify([issue.source, issue.severity, content]);
    const previous = warnings.get(key);
    if (!previous) {
      warnings.set(key, issue);
      return true;
    }
    previous.lines = [...new Set([...previous.lines, ...issue.lines])].sort((a, b) => a - b);
    previous.affected = [...new Set([...previous.affected, ...issue.affected])];
    return false;
  });
  return s;
}
