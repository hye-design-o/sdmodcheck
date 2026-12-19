import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { File as NodeFile } from "node:buffer";
import { parseLog } from "../src/core/parser";
import {
  impact,
  compareVersions,
  mergeDependencies,
  groupFor,
} from "../src/core/dependencies";
import { indexFiles } from "../src/core/folders";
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
