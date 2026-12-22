import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { File as NodeFile } from "node:buffer";
import {
  createSaveFile,
  parseSaveFile,
  snapshot,
  restoreList,
} from "../src/core/saveFile";
import { explainIssue } from "../src/core/issueAdvice";
import type { Issue } from "../src/core/model";
import { parseLog } from "../src/core/parser";
import {
  impact,
  compareVersions,
  mergeDependencies,
  groupFor,
} from "../src/core/dependencies";
import { indexFiles, walkDirectory } from "../src/core/folders";
import { matches } from "../src/core/search";
import { safeUrl } from "../src/core/storage";
const spec = readFileSync("plan/Stardew-Mod-Library-Spec.md", "utf8");
const sample = spec.match(/```text\n([\s\S]+?)\n```/)![1];
describe("로그 분석", () => {
  it("부분 로그의 실제 로드 수와 선언 수를 구분하고 CP / DLL 실패를 연결한다", () => {
    const s = parseLog(sample);
    expect(s.declaredMods).toBe(44);
    expect(s.parsedMods).toBe(1);
    expect(s.parsedPacks).toBe(1);
    expect(s.partial).toBe(true);
    expect(s.mods.filter((m) => m.status === "로드 실패")).toHaveLength(2);
    expect(s.issues.filter((i) => i.missingId)).toHaveLength(1);
    const i = impact("CF.FarmhouseFixes", s.dependencies);
    expect(i.direct).toEqual(["dustbeauty.seasonalgardernfarmhouse.v2"]);
    expect(i.indirect).toEqual(["cf.seasonalgardenfarmhousev2.smapi"]);
  });
  it("울타리의 대상과 작업 순서, 원문 줄 번호를 보존한다", () => {
    const s = parseLog("\uFEFF" + sample.replaceAll("\n", "\r\n"));
    expect(s.events.map((e) => e.action)).toEqual(["로드", "수정", "로드"]);
    expect(s.events[0].target).toBe("LooseSprites/Fence1");
    expect(s.events[2].target).toBe("LooseSprites/Fence5");
    expect(s.lines[s.events[0].line - 1]).toContain("loaded asset");
    expect(matches(s.events[2].target, "단단한나무")).toBe(true);
    expect(matches(s.events[0].target, "단단한나무")).toBe(false);
  });
  it("빈 파일과 잘못된 파일을 거부한다", () => {
    expect(() => parseLog("")).toThrow("빈 파일");
    expect(() => parseLog("{}")).toThrow("SMAPI");
  });
  it("다중 행 예외와 잘린 마지막 줄을 보존한다", () => {
    const s = parseLog(
      "[12:00:00 ERROR SMAPI] Exception\n at Sample.method()\n unfinished",
    );
    expect(s.issues[0].lines).toEqual([1, 2, 3]);
    expect(s.partial).toBe(true);
  });
  it("TRACE가 없어도 INFO 로드 목록은 제공한다", () => {
    const s = parseLog(
      "[12:00:00 INFO SMAPI] Loaded 1 mods:\n[12:00:00 INFO SMAPI]    Example 1.0.0 by Tester | example",
    );
    expect(s.parsedMods).toBe(1);
    expect(s.mods[0].id).toBeUndefined();
    expect(s.partial).toBe(true);
  });
  it.skipIf(!existsSync("reference/SMAPI-latest.txt"))(
    "개인 로컬 로그의 46개 일반 모드와 115개 팩을 중복 없이 읽는다",
    () => {
      const s = parseLog(readFileSync("reference/SMAPI-latest.txt", "utf8"));
      expect(s.parsedMods).toBe(46);
      expect(s.parsedPacks).toBe(115);
      expect(s.mods.filter((m) => m.status === "로드 실패")).toHaveLength(0);
      expect(s.issues.filter((i) => i.severity === "업데이트")).toHaveLength(2);
      expect(
        s.mods.find((m) => m.id === "Pathoschild.ChestsAnywhere")?.type,
      ).toBe("DLL");
      expect(
        s.mods.find((m) => m.id === "DustBeauty.SeasonalGardernFarmhouse.v2")
          ?.status,
      ).toBe("로드 성공");
    },
  );
});
describe("선행 관계", () => {
  it("순환과 중복 관계에서 종료한다", () => {
    const deps = ["a>b", "b>a", "c>b", "a>b"].map((s) => {
      const [from, to] = s.split(">");
      return {
        from,
        to,
        kind: "필수" as const,
        source: "로그" as const,
        lines: [],
      };
    });
    expect(impact("b", deps).direct.sort()).toEqual(["a", "c"]);
    expect(impact("b", deps).indirect).toEqual([]);
  });
  it("숫자 버전을 비교하고 모호한 버전은 보류한다", () => {
    expect(compareVersions("1.10", "1.9.0")).toBe(1);
    expect(compareVersions("1.0", "1.0.0")).toBe(0);
    expect(compareVersions("1.0-beta", "1.0")).toBeNull();
  });
  it("공통 선행과 개별 선행, 선택 관계를 구분한다", () => {
    const s = parseLog(sample);
    const a = {
      from: "a",
      to: "Pathoschild.ContentPatcher",
      kind: "필수" as const,
      source: "폴더" as const,
      lines: [],
    };
    expect(groupFor(a.to, s, undefined, [a, { ...a, from: "b" }])).toBe(
      "공통 선행",
    );
    expect(groupFor(a.to, s, undefined, [a])).toBe("개별 선행");
    expect(groupFor(a.to, s, undefined, [{ ...a, kind: "선택" }])).toBe(
      "선택 연동",
    );
  });
});
const file = (path: string, text: string) => ({
  path,
  file: new NodeFile([text], path.split("/").at(-1)!) as unknown as File,
});
describe("폴더 색인", () => {
  it("읽지 못한 모드를 포함해 실제 처리한 수를 보고한다", async () => {
    const updates: { stage: string; completed: number; total: number }[] = [];
    const result = await indexFiles(
      [
        file("good/manifest.json", '{"UniqueID":"good"}'),
        file("bad/manifest.json", "{broken"),
      ],
      new AbortController().signal,
      (progress) => updates.push(progress),
    );
    expect(updates).toEqual([
      { stage: "mods", completed: 0, total: 2 },
      { stage: "mods", completed: 1, total: 2 },
      { stage: "mods", completed: 2, total: 2 },
      { stage: "images", completed: 0, total: 1 },
      { stage: "images", completed: 1, total: 1 },
    ]);
    expect(result.mods).toHaveLength(1);
    expect(result.errors).toHaveLength(1);
  });
  it("중첩 폴더의 파일 수를 누적하고 취소하면 탐색을 멈춘다", async () => {
    const directory = {
      async *values() {
        yield {
          kind: "directory",
          name: "nested",
          async *values() {
            yield {
              kind: "file",
              name: "one.txt",
              getFile: async () => file("one.txt", "one").file,
            };
            yield {
              kind: "file",
              name: "two.txt",
              getFile: async () => file("two.txt", "two").file,
            };
          },
        };
      },
    };
    const counts: number[] = [];
    const entries = await walkDirectory(
      directory,
      new AbortController().signal,
      "Mods/",
      (count) => counts.push(count),
    );
    expect(counts).toEqual([0, 1, 2]);
    expect(entries.map((entry) => entry.path)).toEqual([
      "Mods/nested/one.txt",
      "Mods/nested/two.txt",
    ]);
    const controller = new AbortController();
    const cancelled: number[] = [];
    await expect(
      walkDirectory(directory, controller.signal, "", (count) => {
        cancelled.push(count);
        if (count === 1) controller.abort();
      }),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(cancelled).toEqual([0, 1]);
  });
  it("JSON 주석과 후행 쉼표, 중첩 모드 경계, 선택 의존성을 읽는다", async () => {
    const entries = [
      file(
        "Mods/한글/manifest.json",
        `{UniqueID:'one',Name:'한글',Version:'1.0',ContentPackFor:{UniqueID:'Pathoschild.ContentPatcher'},Dependencies:[{UniqueID:'optional',IsRequired:false}],}`,
      ),
      file("Mods/한글/assets/a.png", "image"),
      file("Mods/한글/nested/manifest.json", '{"UniqueID":"two"}'),
      file("Mods/한글/nested/b.png", "image"),
      file("Mods/bad/manifest.json", "{broken"),
    ];
    const f = await indexFiles(entries, new AbortController().signal);
    expect(f.mods).toHaveLength(2);
    expect(f.errors).toHaveLength(1);
    expect(f.mods[0].assets).toHaveLength(1);
    expect(f.mods[0].dependencies[1].kind).toBe("선택");
    expect(f.mods[0].assets[0].path).toBe("assets/a.png");
    expect(f.mods[0].preview).toBe(f.mods[0].assets[0]);
  });
  it("Include 참조와 AT 피뢰침 변형을 읽고 디코딩하지 않는다", async () => {
    const f = await indexFiles(
      [
        file("m/manifest.json", '{"UniqueID":"test"}'),
        file(
          "m/content.json",
          '{"Changes":[{"Action":"Include","FromFile":"Data/a.json"}]}',
        ),
        file(
          "m/Data/a.json",
          '{"Changes":[{"Action":"Load","Target":"Tilesheets/Test","FromFile":"a.png"}]}',
        ),
        file("m/a.png", "not decoded"),
        file(
          "m/Textures/Lightning Rod/texture.json",
          '{"ItemName":"Lightning Rod","ManualVariations":[{"Id":0,"Name":"Pink"}]}',
        ),
        file("m/Textures/Lightning Rod/a.png", "not decoded"),
      ],
      new AbortController().signal,
    );
    expect(f.mods[0].assets[0].hint).toContain("Tilesheets/Test");
    expect(f.mods[0].assets[1].hint).toContain("Pink");
  });
  it("연결 해제 시 취소한다", async () => {
    const a = new AbortController();
    a.abort();
    await expect(
      indexFiles([file("m/manifest.json", "{}")], a.signal),
    ).rejects.toThrow();
  });
});
it("사용자 URL에서 스크립트를 허용하지 않는다", () => {
  expect(safeUrl("javascript:alert(1)")).toBeNull();
  expect(safeUrl("https://example.com")).toBe("https://example.com/");
});

describe("오류 해석과 중요도", () => {
  const issue = (
    detail: string,
    severity: Issue["severity"] = "게임 중 오류",
    source = "Example",
  ): Issue => ({
    id: "test",
    title: source + " 오류",
    detail,
    severity,
    source,
    lines: [1],
    affected: [],
  });
  it.each([
    [
      "you have multiple copies of the mod installed",
      "실행 실패",
      "SMAPI",
      "duplicate-install",
      "해결 필요",
    ],
    [
      "it's no longer compatible",
      "실행 실패",
      "SMAPI",
      "incompatible-version",
      "해결 필요",
    ],
    [
      "needs the 'Core' mod, which couldn't be loaded",
      "실행 실패",
      "SMAPI",
      "dependency-failed",
      "해결 필요",
    ],
    [
      "Could not apply patch example",
      "게임 중 오류",
      "Content Patcher",
      "patch-failed",
      "확인 필요",
    ],
    [
      "Failed to read config.json: invalid value",
      "게임 중 오류",
      "Example",
      "invalid-config",
      "확인 필요",
    ],
    [
      "JsonReaderException: Unexpected token",
      "게임 중 오류",
      "Example",
      "invalid-json",
      "확인 필요",
    ],
    [
      "FileNotFoundException: missing.png",
      "게임 중 오류",
      "Example",
      "missing-file",
      "확인 필요",
    ],
    [
      "Some files are modified or corrupted",
      "주의",
      "SMAPI",
      "original-files",
      "참고사항",
    ],
    [
      "These mods change the save serializer",
      "주의",
      "SMAPI",
      "save-format",
      "참고사항",
    ],
    [
      "WARNING: Mismatched UI Mode Push/Pop counts. Correcting.",
      "주의",
      "game",
      "automatic-correction",
      "자동 보정 완료",
    ],
  ])("%s", (text, severity, source, rule, priority) => {
    const input = issue(text, severity as Issue["severity"], source);
    const original = JSON.stringify(input);
    expect(explainIssue(input)).toMatchObject({ rule, priority });
    expect(explainIssue(input).action).not.toBe("");
    expect(JSON.stringify(input)).toBe(original);
  });
  it("저장 실패를 해결 필요로 분류한다", () => {
    expect(explainIssue(issue("Error while saving the game"))).toMatchObject({
      rule: "save-failed",
      priority: "해결 필요",
    });
  });
  it("알 수 없는 오류를 자동 보정 완료이나 단순 참고로 낮추지 않는다", () => {
    expect(
      explainIssue(issue("Unknown error after fixed map lookup")),
    ).toMatchObject({ rule: "unknown", priority: "확인 필요" });
    expect(
      explainIssue(issue("Failed to read config.json", "실행 실패")),
    ).toMatchObject({ priority: "해결 필요" });
    expect(
      explainIssue(issue("save serializer failed", "게임 중 오류")),
    ).not.toMatchObject({ priority: "참고사항" });
  });
  it("각 경고를 분리해 중요도가 다른 내용을 섞지 않는다", () => {
    const s = parseLog(
      "[10:00:00 WARN SMAPI] Some files are modified or corrupted\n[10:00:01 WARN SMAPI] another warning",
    );
    expect(s.issues).toHaveLength(2);
    expect(s.issues.map((i) => explainIssue(i).priority)).toEqual([
      "참고사항",
      "확인 필요",
    ]);
  });
});

it("Json Assets 팩을 JA로 분류한다", async () => {
  const s = parseLog(
    "[10:00:00 INFO SMAPI] Loaded 1 content packs:\n[10:00:00 INFO SMAPI] (JA) Example 1.0 by Author | for Json Assets | Items",
  );
  expect(s.mods[0].framework).toBe("JA");
  const f = await indexFiles(
    [
      file(
        "JA/manifest.json",
        JSON.stringify({
          UniqueID: "example.ja",
          ContentPackFor: { UniqueID: "spacechase0.JsonAssets" },
        }),
      ),
    ],
    new AbortController().signal,
  );
  expect(f.mods[0].framework).toBe("JA");
});

describe("Mod Garden 저장파일", () => {
  const notes = [
    {
      modId: "Demo.Mod",
      value: {
        favorite: true,
        memo: "메모",
        usageMemo: "단축키 B",
        sourceUrl: "https://example.com/mod",
        coverRelativePath: "assets/cover.png",
        customCategory: "농장 꾸미기",
      },
    },
  ];
  it("요청한 기록과 마지막 목록을 보존하고 원본·절대 경로는 제외한다", () => {
    const session = parseLog(sample);
    session.mods[0].path = "/private/user/Mods/Example";
    const save = createSaveFile(notes, snapshot(session));
    const parsed = parseSaveFile(JSON.stringify(save));
    expect(parsed.notes[0].value).toMatchObject(notes[0].value);
    expect(parsed.lastViewed?.mods).toHaveLength(session.mods.length);
    expect(JSON.stringify(save)).not.toContain("/private/user");
    expect(JSON.stringify(save)).not.toContain('"raw"');
    const restored = restoreList(parsed.lastViewed!);
    expect(restored.snapshot).toBe(true);
    expect(restored.raw).toBe("");
    expect(restored.issues).toEqual([]);
    expect(restored.mods[0].path).toBeUndefined();
  });
  it("다른 파일·미지원 버전·위험 URL·상대 경로 이탈·중복 기록을 거부한다", () => {
    const save = createSaveFile(notes, null);
    for (const data of [
      {},
      { ...save, version: 2 },
      {
        ...save,
        notes: [
          {
            ...notes[0],
            value: { ...notes[0].value, sourceUrl: "javascript:alert(1)" },
          },
        ],
      },
      {
        ...save,
        notes: [
          {
            ...notes[0],
            value: { ...notes[0].value, coverRelativePath: "../secret.png" },
          },
        ],
      },
      { ...save, notes: [notes[0], { ...notes[0], modId: "demo.mod" }] },
      {
        ...save,
        notes: [{ ...notes[0], value: { ...notes[0].value, favorite: "yes" } }],
      },
    ])
      expect(() => parseSaveFile(JSON.stringify(data))).toThrow();
    expect(() => parseSaveFile("broken")).toThrow();
  });
  it("추가 필드를 가져오지 않고 기존 형식의 빈 선택 항목을 허용한다", () => {
    const save = createSaveFile(notes, null);
    const parsed = parseSaveFile(
      JSON.stringify({
        ...save,
        notes: [
          { modId: "Demo.Mod", value: { memo: "이전 기록", raw: "private" } },
        ],
      }),
    );
    expect(parsed.notes[0].value.memo).toBe("이전 기록");
    expect(parsed.notes[0].value.customCategory).toBe("");
    expect(JSON.stringify(parsed)).not.toContain("private");
  });
});

describe("여러 줄 경고 묶기", () => {
  it("제목·구분선·설명·모드 목록과 반복 경고를 묶고 모든 원본 줄을 보존한다", () => {
    const s = parseLog(readFileSync("tests/fixtures/grouped-warnings.txt", "utf8"));
    expect(s.issues).toHaveLength(2);
    const warning = s.issues[0];
    expect(warning.lines).toEqual([2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15]);
    expect(explainIssue(warning)).toMatchObject({
      title: "SpaceCore — 세이브 파일 관련 주의",
      priority: "참고사항",
      action: "현재 조치할 필요가 없어요.",
    });
    expect(warning.detail).toContain("you uninstall these mods.");
    expect(warning.detail).toContain("- SpaceCore");
    expect(s.lines[warning.lines[1] - 1]).toContain("----");
    expect(s.issues[1].lines).toEqual([16, 17]);
    expect(explainIssue(s.issues[1]).priority).toBe("자동 보정 완료");
  });
  it("일반 경고도 들여쓴 설명·목록을 묶되 다른 제목·주체·심각도를 분리한다", () => {
    const s = parseLog([
      "[10:00:00 WARN SMAPI]    First warning",
      "[10:00:00 WARN SMAPI]    ======",
      "[10:00:00 WARN SMAPI]       Explanation",
      "[10:00:00 WARN SMAPI]       - Demo",
      "[10:00:00 WARN SMAPI]    Second warning",
      "[10:00:00 WARN Other]       Separate warning",
      "[10:00:00 ERROR SMAPI]       Failed to save the game",
    ].join("\n"));
    expect(s.issues.map((i) => i.lines)).toEqual([[1, 2, 3, 4], [5], [6], [7]]);
    expect(explainIssue(s.issues[3]).priority).toBe("해결 필요");
  });
  it("독립 구분선과 빈 메시지를 경고로 만들지 않는다", () => {
    const s = parseLog("[10:00:00 WARN SMAPI] ======\n[10:00:00 WARN SMAPI]    \n[10:00:00 WARN SMAPI] ----");
    expect(s.issues).toHaveLength(0);
  });
  it("같은 경고라도 기록 주체나 대상이 다르면 합치지 않는다", () => {
    const s = parseLog([
      "[10:00:00 WARN SMAPI] Missing asset A",
      "[10:00:01 WARN SMAPI] Missing asset A",
      "[10:00:02 WARN Other] Missing asset A",
      "[10:00:03 WARN SMAPI] Missing asset B",
      "[10:00:04 ERROR SMAPI] Missing asset A",
    ].join("\n"));
    expect(s.issues.map((i) => i.lines)).toEqual([[1, 2], [3], [4], [5]]);
  });
  it("보정 실패나 저장 오류는 자동 보정 완료·참고사항으로 낮추지 않는다", () => {
    const s = parseLog([
      "[10:00:00 WARN SMAPI] Could not fix broken map replacement: Maps/Test",
      "[10:00:01 ERROR SMAPI] save serializer failed",
      "[10:00:02 WARN SMAPI] save serializer failed",
    ].join("\n"));
    expect(s.issues.every((i) => explainIssue(i).priority === "확인 필요")).toBe(true);
  });
});

describe("TRACE 맵 자동 보정 근거 연결", () => {
  const raw = readFileSync("tests/fixtures/map-corrections.txt", "utf8");
  it("앞뒤 로드 기록·경고·타일시트를 같은 맵으로 묶고 모든 원문 줄을 보존한다", () => {
    const s = parseLog(raw);
    expect(s.issues).toHaveLength(1);
    const issue = s.issues[0];
    expect(issue.lines).toEqual([3, 4, 5, 6, 7, 8, 9]);
    expect(issue.mapCorrection).toMatchObject({ target: "Maps/Farm_Combat", packs: ["Demo Farm"], count: 3 });
    expect(issue.mapCorrection?.tilesheets.map((t) => t.id)).toEqual(["extra", "v16_Outdoors2"]);
    expect(issue.mapCorrection?.tilesheets[0].source).toBe("Maps\\spring_outdoorTileSheet_extra");
    expect(issue.affected).toEqual([s.mods[0].key]);
    expect(explainIssue(issue)).toMatchObject({ rule: "map-correction", priority: "자동 보정 완료", title: "Demo Farm — 맵 자동 보정" });
  });
  it("관련 TRACE가 없으면 대상 맵·팩·누락 원인을 추측하지 않는다", () => {
    const s = parseLog("[10:00:00 INFO SMAPI] Ready\n[10:00:01 WARN Content Patcher] SMAPI fixed maps loaded by this mod to prevent errors. See the log file for details.");
    expect(s.issues).toHaveLength(1);
    expect(s.issues[0].mapCorrection).toMatchObject({ packs: [], tilesheets: [] });
    expect(s.issues[0].mapCorrection?.target).toBeUndefined();
    expect(explainIssue(s.issues[0]).summary).not.toContain("타일시트가 빠져");
    expect(explainIssue(s.issues[0]).title).not.toContain("Content Patcher");
  });
  it.each([
    ["대상이 다른 로드", "Maps/Farm_Combat", "Maps/Town"],
    ["기록 주체가 다른 로드", "TRACE SMAPI] Content Patcher loaded asset", "TRACE Other] Content Patcher loaded asset"],
    ["로더가 다른 로드", "Content Patcher loaded asset", "Other Loader loaded asset"],
  ])("%s를 관련 팩으로 연결하지 않는다", (_, before, after) => {
    const modified = raw.split("\n").map((line) => line.includes("loaded asset") ? line.replace(before, after) : line).join("\n");
    const issue = parseLog(modified).issues[0];
    expect(issue.mapCorrection?.packs).toEqual([]);
    expect(issue.affected).toEqual([]);
  });
  it("같은 맵이라도 시점이 다르거나 여러 팩 후보가 있으면 이름을 확정하지 않는다", () => {
    const stale = raw.split("\n").map((line) => line.includes("loaded asset") ? line.replace(/10:00:0[12]/, "10:05:00") : line).join("\n");
    expect(parseLog(stale).issues[0].mapCorrection?.packs).toEqual([]);
    const ambiguous = raw.replaceAll("(for the 'Demo Farm' content pack).", "(for the 'Demo Farm' content pack).\n[10:00:01 TRACE SMAPI] Content Patcher loaded asset 'Maps/Farm_Combat' (for the 'Other Farm' content pack).\n[10:00:02 TRACE SMAPI] Content Patcher loaded asset 'Maps/Farm_Combat' (for the 'Other Farm' content pack).");
    expect(parseLog(ambiguous).issues[0].mapCorrection?.packs).toEqual([]);
  });
  it("보정 TRACE만 있어도 해석하며 다른 맵과 실제 오류는 분리한다", () => {
    const only = raw.split("\n").filter((line) => !line.includes("WARN")).join("\n");
    const s = parseLog(only + "\n[10:00:03 TRACE SMAPI] Fixed broken map replacement: Content Patcher loaded 'Maps/Town' without a required tilesheet (id: extra, source: Maps/town).\n[10:00:03 ERROR Content Patcher] Could not apply patch: Maps/Town");
    expect(s.issues.filter((i) => i.mapCorrection)).toHaveLength(2);
    expect(s.issues.filter((i) => explainIssue(i).priority === "확인 필요")).toHaveLength(1);
  });
});
