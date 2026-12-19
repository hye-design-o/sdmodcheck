import { describe, it, expect } from "vitest";
import { File as NodeFile } from "node:buffer";
import { readFileSync, existsSync } from "node:fs";
import { extractUsage } from "../src/core/usage";
import { indexFiles } from "../src/core/folders";
const file = (path: string, text: string) => ({
  path,
  file: new NodeFile([text], path) as unknown as File,
});
const run = (
  entries: ReturnType<typeof file>[],
  manifest: Record<string, unknown> = {},
) => extractUsage(entries, manifest, new AbortController().signal);
describe("사용법 추출", () => {
  it("한국어 이름·설명을 우선하고 기본값과 실제 설정값을 구분한다", async () => {
    const info = await run([
      file("config.json", '{"Color":"pink","Enabled":false}'),
      file(
        "content.json",
        JSON.stringify({
          ConfigSchema: {
            Color: {
              Default: "blue",
              AllowValues: "pink,blue",
              Description: "English schema",
            },
            Size: { Default: 2, Description: "{{i18n:size.help}}" },
          },
        }),
      ),
      file(
        "i18n/default.json",
        '{"config.Color.name":"Color","config.Color.desc":"English"}',
      ),
      file(
        "i18n/ko.json",
        '{"config.color.name":"색상","config.color.desc":"리텍 색상을 골라요.","config.color.pink":"분홍","size.help":"크기 설정"}',
      ),
    ]);
    expect(info.settings.find((s) => s.key === "Color")).toMatchObject({
      label: "색상",
      description: "리텍 색상을 골라요.",
      value: "분홍",
      isDefault: false,
      choices: ["분홍", "blue"],
    });
    expect(info.settings.find((s) => s.key === "Size")).toMatchObject({
      value: "2",
      description: "크기 설정",
      isDefault: true,
    });
    expect(info.settings.find((s) => s.key === "Enabled")?.value).toBe("꺼짐");
  });
  it("중첩 단축키와 버튼 조합을 보기 쉽게 표시한다", async () => {
    const info = await run([
      file(
        "config.json",
        '{"Controls":{"Open":"LeftControl + F, LeftStick","Close":"None"},"Hotkey":{"Keybinds":[{"Buttons":["LeftAlt","B"]}]}}',
      ),
    ]);
    expect(info.settings.map((s) => s.value)).toEqual([
      "왼쪽 Ctrl + F 또는 패드 왼쪽 스틱 누르기",
      "미지정",
      "왼쪽 Alt + B",
    ]);
    expect(info.settings.every((s) => s.isShortcut)).toBe(true);
  });
  it("README와 한국어 설명서를 읽되 빈 설명서와 관련 없는 텍스트는 제외한다", async () => {
    const info = await run([
      file("README.md", "# Guide\nPress B."),
      file("설명서.txt", "B 키를 눌러요."),
      file("README.ko.md", "# 한국어 안내"),
      file("log.txt", "private log"),
      file("usage.txt", "  "),
    ]);
    expect(info.documents).toHaveLength(3);
    expect(info.documents[0].path).not.toBe("README.md");
    expect(info.documents.some((d) => d.path === "log.txt")).toBe(false);
  });
  it("깨진 JSON은 해당 파일에만 경고하고 설명서를 유지한다", async () => {
    const info = await run([
      file("config.json", "{oops"),
      file("README.txt", "사용 설명"),
      file("i18n/ko.json", "{broken"),
    ]);
    expect(info.warnings).toHaveLength(2);
    expect(info.documents[0].text).toBe("사용 설명");
    expect(info.settings).toEqual([]);
    expect(info.raw.find((r) => r.path === "config.json")?.text).toBe("{oops");
  });
  it("배포 링크는 유효한 manifest 값으로만 만들고 위험한 주소는 제외한다", async () => {
    const info = await run([], {
      UpdateKeys: [
        "Nexus:518",
        "Nexus:not-an-id",
        "GitHub:Pathoschild/StardewMods",
      ],
      Website: "javascript:alert(1)",
    });
    expect(info.links.map((l) => l.url)).toEqual([
      "https://www.nexusmods.com/stardewvalley/mods/518",
      "https://github.com/Pathoschild/StardewMods",
    ]);
  });
  it("중첩 모드의 README가 상위 모드에 섞이지 않는다", async () => {
    const index = await indexFiles(
      [
        file("m/manifest.json", '{"UniqueID":"parent"}'),
        file("m/README.md", "Parent"),
        file("m/nested/manifest.json", '{"UniqueID":"child"}'),
        file("m/nested/README.md", "Child"),
      ],
      new AbortController().signal,
    );
    expect(index.mods[0].usage?.documents.map((d) => d.text)).toEqual([
      "Parent",
    ]);
    expect(index.mods[1].usage?.documents.map((d) => d.text)).toEqual([
      "Child",
    ]);
  });
  it("취소된 작업은 결과를 반환하지 않는다", async () => {
    const c = new AbortController();
    c.abort();
    await expect(extractUsage([], {}, c.signal)).rejects.toThrow();
  });
  it.skipIf(!existsSync("reference/ChestsAnywhere/config.json"))(
    "실제 상자 모드의 한국어 단축키 이름과 설정값을 연결한다",
    async () => {
      const entries = ["config.json", "i18n/ko.json", "i18n/default.json"].map(
        (p) => file(p, readFileSync("reference/ChestsAnywhere/" + p, "utf8")),
      );
      const info = await run(entries, {
        UniqueID: "Pathoschild.ChestsAnywhere",
      });
      expect(
        info.settings.find((s) => s.key === "Controls.Toggle"),
      ).toMatchObject({
        label: "UI 전환",
        value: "B",
        description: "보관함 UI를 열고 닫는 키.",
      });
      expect(info.settings.find((s) => s.key === "Range")?.value).toBe(
        "모든 보관함",
      );
      expect(
        info.settings.find((s) => s.key === "Controls.PrevChest")?.label,
      ).toBe("탐색: 이전 보관함");
    },
  );
});

it("윈도우 메모장의 UTF-16 설명서를 읽는다", async () => {
  const bytes = Buffer.from("\uFEFF한글 사용법: B 키를 눌러요.", "utf16le");
  const info = await extractUsage(
    [
      {
        path: "설명서.txt",
        file: new NodeFile([bytes], "설명서.txt") as unknown as File,
      },
    ],
    {},
    new AbortController().signal,
  );
  expect(info.documents[0].text).toBe("한글 사용법: B 키를 눌러요.");
});
