import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parseLog } from "../src/core/parser";
const fixture = readFileSync("tests/fixtures/gmcm-settings.txt", "utf8");
const id = "Wally32.CreamCraftables.AT";
describe("GMCM 설정 화면 QA 회귀", () => {
  it("12개 예외를 카드 하나와 2개 설정으로 묶고 로드 실패와 분리한다", () => {
    const s = parseLog(fixture),
      issues = s.issues.filter((i) => i.runtime);
    expect(issues).toHaveLength(1);
    const i = issues[0];
    expect(i.severity).toBe("게임 중 오류");
    expect(i.runtime).toMatchObject({
      packId: id,
      count: 12,
      location: "모드 설정",
      exception: "KeyNotFoundException",
    });
    expect(i.runtime?.items.map((x) => [x.label, x.count, x.times])).toEqual([
      ["미니 오벨리스크 · 봄", 6, ["19:30:45"]],
      ["우편함 · 겨울", 6, ["19:31:52"]],
    ]);
    expect(i.runtime?.relatedLines).toHaveLength(12);
    expect(i.runtime?.errorLines).toHaveLength(156);
    expect(i.lines).toHaveLength(168);
    expect(new Set(i.lines).size).toBe(168);
    expect(s.issues).toHaveLength(1);
    expect(s.mods.filter((m) => m.status === "로드 실패")).toHaveLength(0);
  });
  it("부분 발췌 INFO도 발견 정보에 연결하되 전체 수를 만들지 않는다", () => {
    const s = parseLog(fixture);
    expect(s.mods.find((m) => m.id === id)).toMatchObject({
      status: "로드 성공",
      framework: "AT",
      version: "1.0.1",
    });
    expect(s.declaredMods).toBeUndefined();
    expect(s.declaredPacks).toBeUndefined();
    expect(s.parsedMods).toBe(2);
    expect(s.parsedPacks).toBe(2);
    expect(s.partial).toBe(true);
    expect(s.issues[0].detail).toContain("정상적으로 불러왔어요");
  });
  it("이름이 비슷한 CP 팩과 기록 주체 game은 관련 팩으로 잡지 않는다", () => {
    const s = parseLog(fixture);
    const issue = s.issues[0];
    expect(issue.affected).toEqual([id.toLowerCase()]);
    expect(
      s.mods.find((m) => m.name.includes("Cream Lightning Rod"))?.key,
    ).not.toBe(issue.affected[0]);
    expect(issue.runtime?.packId).not.toBe("game");
  });
  it("점 경계가 있는 가장 긴 등록 ID를 선택한다", () => {
    const extra = `[19:27:07 TRACE SMAPI] Short (from Mods\\short, ID: Wally32.CreamCraftables) [content pack]...\n[19:27:07 TRACE SMAPI] False prefix (from Mods\\false, ID: Wally32.CreamCraftables.AT.Build) [content pack]...\n`;
    const s = parseLog(extra + fixture);
    expect(s.issues.find((i) => i.runtime)?.runtime?.packId).toBe(id);
  });
  it("고유 ID와 소스 경로가 바뀌어도 같은 방식으로 분류한다", () => {
    const s = parseLog(
      fixture
        .replaceAll(id, "Author.NewPack")
        .replaceAll("source.cs", "other/path/File.cs"),
    );
    expect(s.issues[0].runtime?.packId).toBe("Author.NewPack");
    expect(s.issues[0].runtime?.count).toBe(12);
  });
  it.each([
    "SpecificModConfigMenu..ctor",
    "OpenModMenuNew",
    "TitleMenu.update",
    "KeyNotFoundException",
  ])("필수 근거 %s가 없으면 일반 예외로 남긴다", (token) => {
    const s = parseLog(fixture.replaceAll(token, "OtherCall"));
    expect(s.issues.some((i) => i.runtime)).toBe(false);
    expect(s.issues.filter((i) => i.severity === "게임 중 오류")).toHaveLength(
      12,
    );
    expect(s.mods.some((m) => m.status === "로드 실패")).toBe(false);
  });
  it("매칭되지 않은 키는 원문에 보존하고 관련 모드를 확정하지 않는다", () => {
    const s = parseLog(
      fixture.replaceAll("given key '" + id, "given key 'Unknown.Pack"),
    );
    const i = s.issues.find((i) => i.runtime)!;
    expect(i.affected).toEqual([]);
    expect(i.runtime?.packId).toBeUndefined();
    expect(i.runtime?.items[0].key).toContain("Unknown.Pack");
    expect(i.title).toContain("확인되지 않은 모드");
    expect(i.detail).not.toContain("정상적으로");
  });
  it("무관한 시점이나 다른 주체의 UI 경고는 유지한다", () => {
    const s = parseLog(
      fixture +
        "[20:00:00 WARN  game] WARNING: Mismatched UI Mode Push/Pop counts. Correcting.\n",
    );
    expect(s.issues.filter((i) => !i.runtime)).toHaveLength(1);
    expect(s.issues.find((i) => i.runtime)?.runtime?.relatedLines).toHaveLength(
      12,
    );
    const other = parseLog(
      fixture.replaceAll("WARN  game", "WARN  AnotherMod"),
    );
    expect(
      other.issues.find((i) => i.runtime)?.runtime?.relatedLines,
    ).toHaveLength(0);
    expect(other.issues.filter((i) => !i.runtime)).toHaveLength(1);
    expect(other.issues.find((i) => !i.runtime)?.lines).toHaveLength(12);
  });
  it("각 ERROR 헤더는 연속해서 나와도 별개의 이벤트다", () => {
    const s = parseLog(fixture.replace(/^.*WARN.*\n/gm, ""));
    expect(s.issues.find((i) => i.runtime)?.runtime?.count).toBe(12);
    expect(s.issues.find((i) => i.runtime)?.runtime?.relatedLines).toHaveLength(
      0,
    );
  });
  it("일반 KeyNotFoundException에는 설정 메뉴 처방을 적용하지 않는다", () => {
    const s = parseLog(
      "[19:27:08 INFO SMAPI] Ready\n[19:30:45 ERROR game] System.Collections.Generic.KeyNotFoundException: unknown key\n   at OtherMod.Update()\n",
    );
    expect(s.issues[0].runtime).toBeUndefined();
    expect(s.issues[0].severity).toBe("게임 중 오류");
    expect(s.issues[0].lines).toEqual([2, 3]);
  });
});
