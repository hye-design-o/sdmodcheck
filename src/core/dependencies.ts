import {
  type Session,
  type Dependency,
  type FolderIndex,
  normalize,
} from "./model";
export function compareVersions(a: string, b: string): number | null {
  const pattern = /^\d+(?:\.\d+){0,3}$/;
  if (!pattern.test(a) || !pattern.test(b)) return null;
  const x = a.split(".").map(Number),
    y = b.split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return Math.sign(d);
  }
  return 0;
}
export function mergeDependencies(s: Session, f?: FolderIndex): Dependency[] {
  const map = new Map<string, Dependency>();
  for (const d of [
    ...s.dependencies,
    ...(f?.mods
      .filter(
        (m) =>
          f.mods.filter((x) => normalize(x.id) === normalize(m.id)).length ===
          1,
      )
      .flatMap((m) => m.dependencies) ?? []),
  ]) {
    const key = normalize(d.from) + ">" + normalize(d.to);
    const old = map.get(key);
    if (old) {
      old.lines = [...new Set([...old.lines, ...d.lines])];
      if (d.kind === "필수") old.kind = "필수";
      if (
        d.minimum &&
        (!old.minimum || compareVersions(d.minimum, old.minimum) === 1)
      )
        old.minimum = d.minimum;
    } else map.set(key, { ...d, lines: [...d.lines] });
  }
  return [...map.values()];
}
export function impact(id: string, deps: Dependency[]) {
  const direct = [
    ...new Set(
      deps
        .filter((d) => normalize(d.to) === normalize(id) && d.kind === "필수")
        .map((d) => d.from),
    ),
  ];
  const visited = new Set<string>([normalize(id)]),
    all: string[] = [];
  const queue = [...direct];
  while (queue.length) {
    const key = queue.shift()!;
    if (visited.has(normalize(key))) continue;
    visited.add(normalize(key));
    all.push(key);
    queue.push(
      ...deps
        .filter((d) => normalize(d.to) === normalize(key) && d.kind === "필수")
        .map((d) => d.from),
    );
  }
  return {
    direct,
    indirect: all.filter((k) => !direct.includes(k)),
    optional: [
      ...new Set(
        deps
          .filter((d) => normalize(d.to) === normalize(id) && d.kind === "선택")
          .map((d) => d.from),
      ),
    ],
  };
}
export function prerequisiteState(
  id: string,
  s: Session,
  f: FolderIndex | undefined,
  deps: Dependency[],
) {
  const m = s.mods.find((m) => normalize(m.id ?? "") === normalize(id)),
    local = f?.mods.filter((m) => normalize(m.id) === normalize(id)) ?? [];
  if (local.length > 1) return "확인 필요 · 중복 ID";
  if (m?.status === "로드 실패") return "로드 실패 · 첫 실패 원인 확인";
  if (s.issues.some((i) => normalize(i.missingId ?? "") === normalize(id)))
    return local.length
      ? "로그 당시 누락 · 현재 폴더 발견"
      : "로그에서 누락 확인";
  if (local[0]) {
    const req = deps.filter(
      (d) => normalize(d.to) === normalize(id) && d.minimum,
    );
    for (const d of req) {
      const c = compareVersions(local[0].version, d.minimum!);
      if (c === null) return "확인 필요 · 버전 비교 불가";
      if (c < 0) return `확인 필요 · ${local[0].version}, 최소 ${d.minimum}`;
    }
    if (m?.version && m.version !== local[0].version)
      return "확인 필요 · 로그와 폴더 버전 다름";
    return "폴더에서 확인";
  }
  if (m?.status === "로드 성공")
    return f ? "로그 로드 성공 · 연결 범위에서 미확인" : "로그 로드 성공";
  return f ? "연결 범위에서 미확인" : "확인 불가";
}
export function groupFor(
  id: string,
  s: Session,
  f: FolderIndex | undefined,
  deps: Dependency[],
) {
  const state = prerequisiteState(id, s, f, deps),
    i = impact(id, deps);
  if (state.includes("누락") || state.includes("로드 실패"))
    return "누락·로드 실패";
  if (
    state.includes("확인 필요") ||
    state === "확인 불가" ||
    state === "연결 범위에서 미확인"
  )
    return "확인 필요";
  return i.direct.length >= 2
    ? "공통 선행"
    : i.direct.length === 1
      ? "개별 선행"
      : "선택 연동";
}
export const catalog: Record<
  string,
  { name: string; author: string; url: string; verification: string }
> = {
  "cf.farmhousefixes": {
    name: "Farmhouse Fixes",
    author: "CyanFire",
    url: "https://www.nexusmods.com/stardewvalley/mods/16507",
    verification: "후보 · 배포 파일 ID 미검증 · 2026-12-18",
  },
};
