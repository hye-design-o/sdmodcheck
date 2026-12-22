import { test, expect } from "@playwright/test";
import { readFileSync, existsSync } from "node:fs";
test.beforeEach(async ({ page }) => {
  page.on("dialog", (dialog) =>
    dialog.type() === "beforeunload" ? dialog.accept() : dialog.dismiss(),
  );
});
const spec = readFileSync("plan/Stardew-Mod-Library-Spec.md", "utf8");
const sample = spec.match(/```text\n([\s\S]+?)\n```/)![1];
async function upload(page: any, raw = sample) {
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "sample.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(raw),
    });
  await expect(
    page.getByText("로그를 불러왔어요.", { exact: false }),
  ).toBeVisible();
}
test("로그 검색·직접/연쇄 진단·불량 로그 복구·오프라인", async ({
  page,
  context,
}) => {
  const sent: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET" || !r.url().startsWith("http://127.0.0.1:4173"))
      sent.push(r.url());
  });
  await page.goto("/");
  await upload(page);
  await page.getByRole("button", { name: "오류 및 경고", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Farmhouse Fixes 선행 모드 누락" }),
  ).toBeVisible();
  await expect(
    page.getByText("이 선행 모드가 필요한 모드:", { exact: false }),
  ).toContainText("Seasonal Garden");
  await expect(
    page.getByText("함께 영향을 받는 모드:", { exact: false }),
  ).toContainText("Seasonal Garden");
  await page.getByRole("button", { name: "리텍 기록", exact: true }).click();
  await page.getByLabel("통합 검색").fill("울타리");
  await expect(
    page.getByText("나무 울타리", { exact: false }).first(),
  ).toBeVisible();
  expect(await page.locator("img").count()).toBe(0);
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "bad.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("not a log"),
    });
  await expect(page.getByRole("status")).toContainText("이전 로그는 그대로");
  await expect(page.locator(".session strong")).toHaveText("sample.txt");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.locator(".notice").filter({ hasText: "저장한 모드 목록이에요" }),
  ).toBeVisible();
  const fonts = await page.evaluate(async () => {
    const weights = [100, 200, 300, 400, 500, 600, 700, 800, 900];
    const loaded = await Promise.all(
      weights.map((weight) =>
        document.fonts.load(`${weight} 16px Paperozi`, "내 모드 ABC"),
      ),
    );
    return loaded.map((faces) => faces.map((face) => face.status));
  });
  expect(fonts).toEqual(Array.from({ length: 9 }, () => ["loaded"]));
  await expect(page.locator("h1")).toHaveCSS("font-family", /Paperozi/);
  await expect(page.locator(".side-nav button").first()).toHaveCSS(
    "font-weight",
    "700",
  );
  await upload(page);
  expect(sent).toEqual([]);
});
test("실제 폴더·중복 없는 연결·이미지 확대·메모 복원·연결 해제", async ({
  page,
  context,
}) => {
  test.skip(
    !existsSync("reference/SMAPI-latest.txt"),
    "개인 레퍼런스가 있는 환경에서 실행",
  );
  await page.goto("/");
  await upload(page, readFileSync("reference/SMAPI-latest.txt", "utf8"));
  expect(await page.locator("img").count()).toBe(0);
  await page.locator("input[type=file]").nth(1).setInputFiles("reference");
  await expect(page.getByRole("status")).toContainText(
    "모드 폴더 6개를 연결했어요.",
  );
  await page.getByLabel("통합 검색").fill("OB7.FurniCatalogue");
  await page
    .getByRole("button", {
      name: "(CP) Orangeblossom's Furniture Catalogue",
      exact: true,
    })
    .click();
  await expect(page.getByLabel("모드 상세", { exact: true })).toBeVisible();
  await expect(page.locator(".detail img")).toBeVisible();
  await page.getByRole("tab", { name: "메모", exact: true }).click();
  await page
    .getByRole("textbox", { name: "메모", exact: true })
    .fill("테스트 메모: 가구");
  await page
    .getByRole("button", {
      name: "저장하고 파일 내보내기 · 변경 있음",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "대표 이미지 지정", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("저장했어요");
  const coverDownload = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "저장파일 내보내기", exact: true })
    .click();
  const coverFile = JSON.parse(
    readFileSync((await (await coverDownload).path())!, "utf8"),
  );
  expect(
    coverFile.notes.find((note: any) => note.modId === "ob7.furnicatalogue")
      .value.coverRelativePath,
  ).not.toBe("");
  await page.locator(".detail .image-button").first().click();
  await expect(page.locator("dialog[open]")).toBeVisible();
  await page.getByRole("button", { name: "4배", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.getByRole("button", { name: "연결 해제", exact: true }).click();
  await expect(page.locator(".detail img")).toHaveCount(0);
  await page.getByRole("tab", { name: "메모", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "메모", exact: true }),
  ).toHaveValue("테스트 메모: 가구");
  await page.reload();
  await upload(page, readFileSync("reference/SMAPI-latest.txt", "utf8"));
  await page.getByLabel("통합 검색").fill("OB7.FurniCatalogue");
  await page
    .getByRole("button", {
      name: "(CP) Orangeblossom's Furniture Catalogue",
      exact: true,
    })
    .click();
  await page.getByRole("tab", { name: "메모", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "메모", exact: true }),
  ).toHaveValue("테스트 메모: 가구");
  await expect(
    page.getByText("대표 이미지: assets/OB7Furni_Catalogue.png", {
      exact: true,
    }),
  ).toBeVisible();
  await context.setOffline(true);
  await page.locator("input[type=file]").nth(1).setInputFiles("reference");
  await expect(page.locator(".detail img")).toBeVisible();
  await page.screenshot({ path: "test-results/library.png", fullPage: true });
});

test("사용법 탭: 설명서·한국어 설정·단축키·원본·내 사용법·오프라인", async ({
  page,
  context,
}) => {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } =
    await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const temp = mkdtempSync(join(tmpdir(), "sdmodcheck-usage-"));
  const mod = join(temp, "UsageDemo");
  mkdirSync(join(mod, "i18n"), { recursive: true });
  writeFileSync(
    join(mod, "manifest.json"),
    JSON.stringify({
      UniqueID: "Test.Usage",
      Name: "Usage Demo",
      Version: "1.0.0",
      UpdateKeys: ["Nexus:518"],
    }),
  );
  writeFileSync(
    join(mod, "config.json"),
    JSON.stringify({ Controls: { Toggle: "LeftControl + B" }, Color: "pink" }),
  );
  writeFileSync(
    join(mod, "content.json"),
    JSON.stringify({
      ConfigSchema: {
        Color: { Description: "Choose a color", AllowValues: "pink,blue" },
      },
    }),
  );
  writeFileSync(
    join(mod, "i18n", "ko.json"),
    JSON.stringify({
      "config.Toggle.name": "상자 열기",
      "config.Toggle.desc": "상자 메뉴를 열어요.",
      "config.Color.name": "상자 색상",
      "config.Color.desc": "원하는 색상을 골라요.",
      "config.Color.pink": "분홍",
    }),
  );
  writeFileSync(
    join(mod, "README.md"),
    "# 사용 안내\nB 키로 열어요.\n![외부 그림](https://example.com/tracker.png)\n<script>window.__unsafe=true</script>\n[위험한 링크](javascript:alert)",
  );
  const raw =
    "[12:00:00 TRACE SMAPI] Usage Demo (from Mods\\UsageDemo\\Usage.dll, ID: Test.Usage, assembly version: 1.0.0)...\n[12:00:00 INFO SMAPI] Loaded 1 mods:\n[12:00:00 INFO SMAPI] Usage Demo 1.0.0 by Tester | example\n[12:00:00 INFO SMAPI] Loaded 0 content packs:";
  try {
    const outgoing: string[] = [];
    page.on("request", (r) => {
      if (
        !r.url().startsWith("http://127.0.0.1:4173") &&
        !r.url().startsWith("blob:")
      )
        outgoing.push(r.url());
    });
    await page.goto("/");
    await upload(page, raw);
    await page.locator("input[type=file]").nth(1).setInputFiles(temp);
    await page.getByRole("button", { name: "Usage Demo", exact: true }).click();
    await page.getByRole("tab", { name: "사용법", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "사용 안내", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("왼쪽 Ctrl + B", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("상자 색상", { exact: true })).toBeVisible();
    await expect(page.getByText("분홍", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "넥서스 모드" }),
    ).toHaveAttribute(
      "href",
      "https://www.nexusmods.com/stardewvalley/mods/518",
    );
    expect(await page.locator(".usage img").count()).toBe(0);
    expect(await page.evaluate(() => "__unsafe" in window)).toBe(false);
    expect(await page.locator('.usage a[href^="javascript:"]').count()).toBe(0);
    await expect(page.locator(".usage-raw")).not.toHaveAttribute("open", "");
    await page.getByLabel("기억할 사용법").fill("내 팁: 상자 정리는 B");
    await page
      .getByRole("button", {
        name: "사용법 저장하고 파일 내보내기 · 변경 있음",
      })
      .click();
    await expect(page.getByRole("status")).toContainText("내보냈어요");
    await page.getByRole("tab", { name: "메모", exact: true }).click();
    await page
      .getByRole("textbox", { name: "메모", exact: true })
      .fill("기존 메모 유지");
    await page
      .getByRole("button", {
        name: "저장하고 파일 내보내기 · 변경 있음",
        exact: true,
      })
      .click();
    await expect(page.getByRole("status")).toContainText("내보냈어요");
    await page.getByRole("tab", { name: "사용법", exact: true }).click();
    await expect(page.getByLabel("기억할 사용법")).toHaveValue(
      "내 팁: 상자 정리는 B",
    );
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await upload(page, raw);
    await page.getByRole("button", { name: "Usage Demo", exact: true }).click();
    await page.getByRole("tab", { name: "메모", exact: true }).click();
    await expect(
      page.getByRole("textbox", { name: "메모", exact: true }),
    ).toHaveValue("기존 메모 유지");
    await page.getByRole("tab", { name: "사용법", exact: true }).click();
    await expect(page.getByLabel("기억할 사용법")).toHaveValue(
      "내 팁: 상자 정리는 B",
    );
    await page.locator("input[type=file]").nth(1).setInputFiles(temp);
    await expect(
      page.getByText("상자 메뉴를 열어요.", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "연결 해제", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "단축키", exact: true }),
    ).toHaveCount(0);
    await expect(page.getByLabel("기억할 사용법")).toHaveValue(
      "내 팁: 상자 정리는 B",
    );
    expect(outgoing).toEqual([]);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

test("QA 설정 오류: 단일 카드·항목별 횟수·원문 접기·관련 AT 모드 연결", async ({
  page,
}) => {
  await page.goto("/");
  await upload(page, readFileSync("tests/fixtures/gmcm-settings.txt", "utf8"));
  await page.getByRole("button", { name: "오류 및 경고", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "실행 실패", exact: true }),
  ).toHaveCount(0);
  const card = page.locator(".runtime-issue");
  await expect(card).toHaveCount(1);
  await expect(card.getByText("확인 필요", { exact: true })).toBeVisible();
  await expect(
    card.getByText("설정 2개 · 오류 12회", { exact: true }),
  ).toBeVisible();
  await expect(card.getByRole("listitem")).toHaveText([
    "미니 오벨리스크 · 봄 — 19:30:45, 6회",
    "우편함 · 겨울 — 19:31:52, 6회",
  ]);
  await expect(card).toContainText("모드는 정상적으로 불러왔어요.");
  await expect(card).toContainText("테스트 중에는 농장을 저장하지 마세요.");
  await expect(card.locator("pre")).toBeHidden();
  await expect(
    card.getByText("관련 기록 · 화면 자동 수정", { exact: true }),
  ).toBeVisible();
  await card.getByText("로그 원문 보기 (168줄)", { exact: true }).click();
  await expect(card.locator("pre")).toBeVisible();
  expect((await card.locator("pre").innerText()).split("\n")).toHaveLength(168);
  expect(await card.locator("pre").count()).toBe(1);
  await card.getByRole("button", { name: "관련 모드 보기" }).click();
  await expect(
    page
      .getByRole("complementary", { name: "모드 상세" })
      .getByRole("heading", { level: 2 }),
  ).toHaveText("4가지 크림색 제작 기계 (1.6 Only)");
  await expect(
    page.getByRole("complementary", { name: "모드 상세" }),
  ).toContainText("정상 로드");
  await page
    .getByRole("complementary", { name: "모드 상세" })
    .getByRole("button", { name: "닫기", exact: true })
    .click();
  await card.getByText("로그 원문 보기 (168줄)", { exact: true }).click();
  await page.screenshot({
    path: "test-results/qa-settings.png",
    fullPage: true,
  });
});

test("Mod Garden: 카드·목록·즐겨찾기·검색 단축키·반응형 상세", async ({
  page,
}) => {
  test.skip(
    !existsSync("reference/SMAPI-latest.txt"),
    "개인 레퍼런스가 있는 환경에서 실행",
  );
  await page.setViewportSize({ width: 1540, height: 1000 });
  await page.goto("/");
  await upload(page, readFileSync("reference/SMAPI-latest.txt", "utf8"));
  await expect(page.locator(".mod-list")).toBeVisible();
  expect(await page.locator("img").count()).toBe(0);
  await page.locator("input[type=file]").nth(1).setInputFiles("reference");
  await expect(page.getByRole("status")).toContainText(
    "모드 폴더 6개를 연결했어요.",
  );
  await page.keyboard.press("Control+k");
  await expect(page.getByLabel("통합 검색")).toBeFocused();
  await page.getByLabel("통합 검색").fill("OB7.FurniCatalogue");
  await page
    .getByRole("button", {
      name: "(CP) Orangeblossom's Furniture Catalogue",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "즐겨찾기 추가", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "즐겨찾기 해제", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "목록 보기", exact: true }).click();
  await expect(page.locator(".mod-list")).toBeVisible();
  await page.getByRole("button", { name: "카드 보기", exact: true }).click();
  await page.getByRole("button", { name: "검색 지우기", exact: true }).click();
  await page.getByRole("button", { name: "즐겨찾기", exact: true }).click();
  await expect(page.locator(".mod-card")).toHaveCount(1);
  await page.getByRole("button", { name: "모드 목록", exact: true }).click();
  await page.getByRole("tab", { name: "정보", exact: true }).click();
  await page.screenshot({
    path: "test-results/mod-garden-desktop.png",
    fullPage: false,
  });
  await page.setViewportSize({ width: 1000, height: 850 });
  await expect(page.locator(".detail-backdrop")).toBeVisible();
  await page.getByRole("button", { name: "닫기", exact: true }).click();
  await expect(page.locator(".detail")).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/mod-garden-mobile.png",
    fullPage: false,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.reload();
  await upload(page, readFileSync("reference/SMAPI-latest.txt", "utf8"));
  await page.getByRole("button", { name: "즐겨찾기", exact: true }).click();
  await expect(page.locator(".mod-card")).toHaveCount(1);
});

test("모드 120개 불러오기: 파일 탐색·진행률·취소·기존 연결 유지", async ({
  page,
}) => {
  await page.goto("/");
  await upload(page);
  await page.evaluate(() => {
    let attempts = 0;
    Object.defineProperty(window, "showDirectoryPicker", {
      configurable: true,
      value: async () => {
        const count = attempts++ === 0 ? 1 : 120;
        const pause = (ms: number) =>
          new Promise((resolve) => setTimeout(resolve, ms));
        return {
          name: "Mods",
          async *values() {
            for (let i = 0; i < count; i++) {
              const raw = JSON.stringify({
                UniqueID: `test.mod${i}`,
                Name: `테스트 모드 ${i}`,
                Version: "1.0",
              });
              yield {
                kind: "directory",
                name: `Mod${i}`,
                async *values() {
                  yield {
                    kind: "file",
                    name: "manifest.json",
                    getFile: async () => {
                      await pause(4);
                      const file = new File([raw], "manifest.json", {
                        type: "application/json",
                      });
                      Object.defineProperty(file, "text", {
                        value: async () => {
                          await pause(8);
                          return raw;
                        },
                      });
                      return file;
                    },
                  };
                },
              };
            }
          },
        };
      },
    });
  });
  await page.locator(".folder-connect").click();
  await expect(page.getByRole("status")).toContainText(
    "모드 폴더 1개를 연결했어요.",
  );
  await page.locator(".folder-connect").click();
  const panel = page.getByRole("dialog", { name: "모드 불러오기" });
  await expect(panel).toBeVisible();
  expect(await panel.evaluate((el) => el.matches(":modal"))).toBe(true);
  const bounds = await panel.boundingBox();
  const viewport = page.viewportSize()!;
  expect(Math.abs(bounds!.x + bounds!.width / 2 - viewport.width / 2)).toBeLessThan(2);
  expect(Math.abs(bounds!.y + bounds!.height / 2 - viewport.height / 2)).toBeLessThan(2);
  await expect(panel.getByRole("button", { name: "불러오기 취소" })).toBeFocused();
  await expect(
    panel.getByRole("progressbar", { name: "폴더 확인" }),
  ).not.toHaveAttribute("value");
  const progress = panel.getByRole("progressbar", { name: "모드 정보 확인" });
  await expect(progress).toHaveAttribute("max", "120");
  await expect
    .poll(async () => Number(await progress.getAttribute("value")))
    .toBeGreaterThan(0);
  await page.screenshot({
    path: "test-results/folder-progress.png",
    fullPage: false,
  });
  await page
    .getByRole("button", { name: "불러오기 취소", exact: true })
    .click();
  await expect(panel).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText(
    "기존 연결은 그대로예요",
  );
  await expect(page.locator(".connection-actions")).toContainText(
    "1개 폴더 연결",
  );
  await page.locator(".folder-connect").click();
  await expect(page.getByRole("status")).toContainText(
    "모드 폴더 120개를 연결했어요.",
  );
  await expect(panel).toHaveCount(0);
  await expect(page.locator(".connection-actions")).toContainText(
    "120개 폴더 연결",
  );
});

test("첫 화면 중앙 버튼·기본 목록·JA·오류 해석과 중요도", async ({ page }) => {
  await page.goto("/");
  const uploadButton = page
    .locator("main.empty")
    .getByRole("button", { name: "SMAPI 로그 불러오기" });
  await expect(uploadButton).toBeVisible();
  await expect(page.locator("header .log-button")).toHaveCount(0);
  const appVersion = JSON.parse(readFileSync("package.json", "utf8")).version;
  await expect(page.getByLabel("앱 버전")).toContainText(`Mod Garden v${appVersion}`);
  const buildTime = await page.locator("footer time").getAttribute("datetime");
  expect(Number.isFinite(Date.parse(buildTime!))).toBe(true);
  await expect(page.locator("footer time")).not.toHaveText("");
  await expect(page.locator("body")).toHaveCSS("font-size", "16px");
  await expect(page.locator("main.empty small")).toHaveCSS("font-size", "14px");
  await page.screenshot({ path: "test-results/welcome.png" });
  const raw = [
    "[10:00:00 TRACE SMAPI] (JA) Fruit Pack (from Mods/Fruit, ID: Demo.Fruit) [content pack]...",
    "[10:00:00 INFO SMAPI] Loaded 1 content packs:",
    "[10:00:00 INFO SMAPI] (JA) Fruit Pack 1.0 by Demo | for Json Assets | Fruit",
    "[10:00:01 ERROR SMAPI] - Duplicate 1.0 because you have multiple copies of the mod installed.",
    "[10:00:02 ERROR Content Patcher] Could not apply patch Demo/EditImage: invalid patch.",
    "[10:00:03 WARN SMAPI] Some game files are modified or corrupted.",
    "[10:00:04 WARN game] WARNING: Mismatched UI Mode Push/Pop counts. Correcting.",
  ].join("\n");
  await upload(page, raw);
  await expect(page.locator(".mod-list")).toBeVisible();
  await expect(page.locator(".mod-list .mod-art")).toHaveCount(0);
  await page.getByRole("button", { name: "JA", exact: true }).click();
  await expect(page.locator(".mod-card")).toHaveCount(1);
  await expect(page.locator(".framework-badge.ja")).toHaveText("JA");
  await page
    .getByRole("button", { name: "(JA) Fruit Pack", exact: true })
    .click();
  const detail = page.getByRole("complementary", { name: "모드 상세" });
  await expect(detail).toContainText("Json Assets");
  await expect(detail.getByText("Demo.Fruit", { exact: true })).toBeHidden();
  await expect(detail.locator(".mod-facts > div").first()).toHaveCSS(
    "font-size",
    "16px",
  );
  await detail.getByRole("button", { name: "닫기", exact: true }).click();
  await page.getByRole("button", { name: "오류 및 경고", exact: true }).click();
  await expect(page.locator(".issue-group-title")).toHaveText([
    "해결 필요 1",
    "확인 필요 1",
    "참고사항 1",
    "자동 보정 완료 1",
  ]);
  await expect(
    page.getByRole("heading", { name: "같은 모드가 여러 번 설치됐어요" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "일부 리텍을 적용하지 못했어요" }),
  ).toBeVisible();
  await expect(page.locator(".issue-group-collapsed[open]")).toHaveCount(0);
  await page.locator(".issue-group-collapsed > summary").filter({ hasText: "참고사항" }).click();
  await expect(
    page.getByText("직접 변경한 리텍이라면 그대로 사용해도 돼요.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(page.locator(".issue-card pre").first()).toBeHidden();
  await page.screenshot({
    path: "test-results/issues-priority.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("저장파일: 기존 기록 유지·내보내기·다른 브라우저 복원·오프라인·잘못된 파일", async ({
  page,
  browser,
}) => {
  // A v1 database must survive migration to the new workspace store.
  await page.goto("/fonts/README.md");
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open("stardew-mod-library", 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore("metadata");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction("metadata", "readwrite");
        tx.objectStore("metadata").put(
          { memo: "이전 메모", sourceUrl: "", coverRelativePath: "" },
          "내 PC:demo.mod",
        );
        tx.objectStore("metadata").put(
          { memo: "목록 밖 기록", sourceUrl: "", coverRelativePath: "" },
          "내 PC:other.mod",
        );
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
      };
    });
  });
  await page.goto("/");
  await upload(
    page,
    "[10:00:00 TRACE SMAPI] Demo Mod (from Mods/Demo, ID: Demo.Mod) [content pack]...\n[10:00:00 INFO SMAPI] Loaded 1 content packs:\n[10:00:00 INFO SMAPI] Demo Mod 1.0 by Author | for Content Patcher | Demo",
  );
  await page.getByRole("button", { name: "Demo Mod", exact: true }).click();
  await page.getByRole("tab", { name: "메모", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "메모", exact: true }),
  ).toHaveValue("이전 메모");
  await page
    .getByRole("button", { name: "즐겨찾기 추가", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "메모", exact: true })
    .fill("나의 농장 메모");
  await page
    .getByLabel("출처 링크", { exact: true })
    .fill("https://example.com/mod");
  await page
    .getByLabel("사용자 지정 카테고리", { exact: true })
    .fill("농장 꾸미기");
  await page.getByRole("tab", { name: "사용법", exact: true }).click();
  await page.getByLabel("기억할 사용법").fill("상자는 B로 열기");
  expect(
    await page.evaluate(() => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    }),
  ).toBe(true);
  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", {
      name: "사용법 저장하고 파일 내보내기 · 변경 있음",
      exact: true,
    })
    .click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toMatch(/\.modgarden\.json$/);
  const file = JSON.parse(readFileSync((await download.path())!, "utf8"));
  expect(file.notes).toHaveLength(2);
  expect(
    file.notes.find((n: any) => n.modId === "demo.mod").value,
  ).toMatchObject({
    favorite: true,
    memo: "나의 농장 메모",
    usageMemo: "상자는 B로 열기",
    customCategory: "농장 꾸미기",
    sourceUrl: "https://example.com/mod",
  });
  expect(JSON.stringify(file)).not.toContain("Mods/Demo");
  await expect(page.getByRole("status")).toContainText("내보냈어요");
  expect(
    await page.evaluate(() => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    }),
  ).toBe(false);
  await expect(
    page.locator(".category-nav").getByRole("button", { name: "농장 꾸미기" }),
  ).toBeVisible();

  const otherContext = await browser.newContext();
  try {
    const other = await otherContext.newPage();
    other.on("dialog", (d) => d.accept());
    await other.goto("http://127.0.0.1:4173/");
    await other.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await other.waitForFunction(() => !!navigator.serviceWorker.controller);
    await otherContext.setOffline(true);
    await other
      .locator("input[type=file]")
      .nth(2)
      .setInputFiles({
        name: "my.modgarden.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(file)),
      });
    const dialog = other.getByRole("dialog", { name: "저장파일 불러오기" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "불러오기", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(
      other.locator(".notice").filter({ hasText: "저장한 모드 목록이에요" }),
    ).toBeVisible();
    await other.getByRole("button", { name: "즐겨찾기", exact: true }).click();
    await expect(other.locator(".mod-card")).toHaveCount(1);
    await other.getByRole("button", { name: "Demo Mod", exact: true }).click();
    await other.getByRole("tab", { name: "메모", exact: true }).click();
    await expect(
      other.getByRole("textbox", { name: "메모", exact: true }),
    ).toHaveValue("나의 농장 메모");
    await expect(
      other.getByLabel("사용자 지정 카테고리", { exact: true }),
    ).toHaveValue("농장 꾸미기");
    await other.getByRole("tab", { name: "사용법", exact: true }).click();
    await expect(other.getByLabel("기억할 사용법")).toHaveValue(
      "상자는 B로 열기",
    );
    await other
      .locator("input[type=file]")
      .nth(2)
      .setInputFiles({
        name: "bad.json",
        mimeType: "application/json",
        buffer: Buffer.from('{"format":"another-app"}'),
      });
    await expect(other.getByRole("status")).toContainText(
      "저장파일 내용이 올바르지 않아요",
    );
    await expect(other.getByLabel("기억할 사용법")).toHaveValue(
      "상자는 B로 열기",
    );
    // A failed write must roll back all imported records, including the first one.
    const changed = JSON.parse(JSON.stringify(file));
    changed.notes[0].value.memo = "덮어쓴 메모";
    await other
      .locator("input[type=file]")
      .nth(2)
      .setInputFiles({
        name: "changed.modgarden.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(changed)),
      });
    const retryDialog = other.getByRole("dialog", {
      name: "저장파일 불러오기",
    });
    await expect(retryDialog).toContainText("이미 기록이 있는 모드 2개");
    await other.evaluate(() => {
      const original = IDBObjectStore.prototype.put;
      (window as any).restorePut = () => {
        IDBObjectStore.prototype.put = original;
      };
      let writes = 0;
      IDBObjectStore.prototype.put = function (value, key) {
        if (this.name === "metadata" && ++writes === 2)
          throw new DOMException("Simulated quota error", "QuotaExceededError");
        return original.call(this, value, key!);
      };
    });
    await retryDialog
      .getByRole("button", { name: "불러오기", exact: true })
      .click();
    await expect(other.locator('[role="status"]')).toContainText(
      "기존 기록은 그대로예요",
    );
    await other.evaluate(() => (window as any).restorePut());
    await retryDialog
      .getByRole("button", { name: "취소", exact: true })
      .click();
    const storedMemo = await other.evaluate(
      async () =>
        new Promise((resolve) => {
          const request = indexedDB.open("stardew-mod-library", 2);
          request.onsuccess = () => {
            const db = request.result;
            const tx = db.transaction("metadata");
            const read = tx.objectStore("metadata").get("내 PC:demo.mod");
            tx.oncomplete = () => {
              db.close();
              resolve(read.result.memo);
            };
          };
        }),
    );
    expect(storedMemo).toBe("나의 농장 메모");
    await other.reload();
    await expect(other.locator(".mod-card")).toHaveCount(1);
    await expect(
      other.locator(".notice").filter({ hasText: "저장한 모드 목록이에요" }),
    ).toBeVisible();
  } finally {
    await otherContext.close();
  }
});

test("저장 방식 경고를 한 카드로 안내하고 자동 보정을 분리한다", async ({ page }) => {
  await page.goto("/");
  await upload(page, readFileSync("tests/fixtures/grouped-warnings.txt", "utf8"));
  await page.getByRole("button", { name: "오류 및 경고", exact: true }).click();
  const card = page.locator(".issue-card").filter({ hasText: "SpaceCore — 세이브 파일 관련 주의" });
  await expect(card).toHaveCount(1);
  await expect(card).toBeHidden();
  const summary = page.locator(".issue-group-collapsed > summary").filter({ hasText: "참고사항" });
  await expect(summary).toContainText("필요할 때 확인해도 돼요.");
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(card.getByText("참고사항", { exact: true })).toBeVisible();
  await expect(card.getByText("현재 조치할 필요가 없어요.", { exact: true })).toBeVisible();
  await expect(card.getByText("이렇게 해보세요", { exact: true })).toHaveCount(0);
  await expect(page.locator(".issue-card")).toHaveCount(2);
  await expect(page.locator(".issue-card").filter({ hasText: "자동 보정 완료" })).toHaveCount(1);
  await card.getByText("로그 원문 보기 (13줄)", { exact: true }).click();
  await expect(card.locator("pre")).toContainText("2: [10:00:01 WARN  SMAPI]    Changed save serializer");
  await expect(card.locator("pre")).toContainText("15: [10:00:03 WARN  SMAPI]       - SpaceCore");
  await summary.click();
  await expect(card).toBeHidden();
  const autoCard = page.locator(".issue-card").filter({ hasText: "자동 보정 완료" });
  await expect(autoCard).toBeHidden();
  await page.locator(".issue-group-collapsed > summary").filter({ hasText: "자동 보정 완료" }).click();
  await expect(autoCard).toBeVisible();
});

test("첫 화면 연결 버튼·세이브 갱신·잘못된 세이브 보존·폴더만으로 시작", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("complementary", { name: "탐색 메뉴" })).toHaveCount(0);
  for (const name of ["SMAPI 로그 불러오기", "Mods 폴더 연결", "Saves 폴더 연결", "저장파일 불러오기"])
    await expect(page.getByRole("button", { name, exact: true })).toBeEnabled();
  await page.evaluate(() => {
    (window as any).farmDay = 8;
    (window as any).badFarm = false;
    Object.defineProperty(window, "showDirectoryPicker", { configurable: true, value: async (options: any) => {
      if (options.id === "mod-garden-saves") return {
        name: "Saves", kind: "directory",
        async *values() {
          for (const [name, label] of [["Demo_123", "테스트 농장"], ["Other_456", "다른 농장"]]) yield {
            name, kind: "directory",
            async *values() {
              yield { name, kind: "file", getFile: async () => new File([
                (window as any).badFarm ? "<SaveGame>broken" :
                  `<SaveGame><player><farmName>${label}</farmName><money>12345</money></player><year>2</year><currentSeason>summer</currentSeason><dayOfMonth>${(window as any).farmDay}</dayOfMonth></SaveGame>`
              ], name, { lastModified: 1000 }) };
              yield { name: "SaveGameInfo", kind: "file", getFile: () => { throw new Error("Should not read save summary"); } };
              yield { name: name + "_old", kind: "file", getFile: () => { throw new Error("Should not read backup"); } };
            }
          };
        }
      };
      return {
        name: "Mods", kind: "directory",
        async *values() {
          yield { name: "Demo", kind: "directory", async *values() {
            yield { name: "manifest.json", kind: "file", getFile: async () => new File([
              JSON.stringify({ Name: "테스트 모드", UniqueID: "Demo.Mod", Version: "1.0", ContentPackFor: { UniqueID: "Pathoschild.ContentPatcher" } })
            ], "manifest.json") };
          }};
        }
      };
    }});
  });
  await page.getByRole("button", { name: "Saves 폴더 연결", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "농장 선택" })).toHaveCount(1);
  await expect(page.locator(".farm-summary")).toContainText("2년 여름 8일 · 12,345G · 마지막 저장 기준");
  await expect(page.locator(".farm-summary")).toContainText("효율 계산은 준비 중이에요.");
  await page.getByRole("combobox", { name: "농장 선택" }).selectOption("Other_456/Other_456");
  await page.evaluate(() => { (window as any).farmDay = 9; });
  await page.getByRole("button", { name: "농장 정보 갱신" }).click();
  await expect(page.locator(".farm-summary")).toContainText("다른 농장");
  await expect(page.locator(".farm-summary")).toContainText("2년 여름 9일");
  await page.evaluate(() => { (window as any).badFarm = true; });
  await page.getByRole("button", { name: "농장 정보 갱신" }).click();
  await expect(page.getByText("농장 세이브를 읽지 못했어요.", { exact: false })).toBeVisible();
  await expect(page.locator(".farm-summary")).toContainText("2년 여름 9일");
  await page.getByRole("button", { name: "Mods 폴더 연결", exact: true }).click();
  await expect(page.getByRole("complementary", { name: "탐색 메뉴" })).toBeVisible();
  await expect(page.locator(".mod-card")).toContainText("테스트 모드");
  await page.getByRole("button", { name: "효율 계산기", exact: true }).click();
  await expect(page.getByRole("heading", { name: "효율 계산기", exact: true })).toBeVisible();
  await expect(page.getByRole("main", { name: "효율 계산기 안내" })).toContainText("계산 준비 중");
  await page.getByRole("button", { name: "Mod Garden 초기 화면" }).click();
  await expect(page.locator("main.empty")).toBeVisible();
  await expect(page.locator("main.empty").getByRole("button", { name: "SMAPI 로그 불러오기" })).toBeVisible();
  await expect(page.locator(".mod-card")).toHaveCount(0);
  await expect(page.locator(".farm-summary")).toContainText("2년 여름 9일");
  await page.getByRole("button", { name: "모드 목록", exact: true }).click();
  await expect(page.locator(".mod-card")).toContainText("테스트 모드");
  const logo = page.getByRole("button", { name: "Mod Garden 초기 화면" });
  await logo.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("main.empty")).toBeVisible();
  await page.getByRole("button", { name: "효율 계산기", exact: true }).click();
  await page.screenshot({ path: "test-results/calculator-menu.png", fullPage: true });
  await expect(page.locator(".mod-card")).toHaveCount(0);
  await expect(page.locator(".farm-summary")).toContainText("2년 여름 9일");
  await page.getByRole("button", { name: "오류 및 경고", exact: true }).click();
  await expect(page.getByText("실행 오류는 SMAPI 로그를 불러오면 확인할 수 있어요.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "세이브 연결 해제" }).click();
  await expect(page.locator(".farm-summary")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "효율 계산기", exact: true })).toHaveCount(0);
});

test("보호 폴더 접근 실패 시 개별 세이브 파일 선택과 갱신", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    Object.defineProperty(window, "showDirectoryPicker", { configurable: true, value: async () => {
      throw new DOMException("The directory contains system files", "AbortError");
    }});
  });
  await page.getByRole("button", { name: "Saves 폴더 연결", exact: true }).click();
  const choose = page.getByRole("button", { name: "세이브 파일 직접 선택" });
  await expect(choose).toBeVisible();
  const save = (day: number, name = "Demo_123") => ({
    name, mimeType: "application/octet-stream",
    buffer: Buffer.from(`<SaveGame><player><farmName>테스트 농장</farmName><money>100</money></player><year>1</year><currentSeason>spring</currentSeason><dayOfMonth>${day}</dayOfMonth></SaveGame>`),
  });
  const firstPicker = page.waitForEvent("filechooser");
  await choose.click();
  await (await firstPicker).setFiles(save(5));
  await expect(page.locator(".farm-summary")).toContainText("1년 봄 5일");
  await page.getByRole("button", { name: "효율 계산기", exact: true }).click();
  await expect(page.getByRole("heading", { name: "효율 계산기", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "모드 목록", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "건물", exact: true })).toHaveCount(0);
  await expect(page.locator(".farm-summary")).toContainText("최신 세이브 파일을 다시 선택");
  const refreshPicker = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "농장 정보 갱신" }).click();
  await (await refreshPicker).setFiles(save(6));
  await expect(page.locator(".farm-summary")).toContainText("1년 봄 6일");
  const wrongPicker = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "농장 정보 갱신" }).click();
  await (await wrongPicker).setFiles(save(7, "SaveGameInfo"));
  await expect(page.getByText("농장 세이브를 읽지 못했어요.", { exact: false })).toBeVisible();
  await expect(page.locator(".farm-summary")).toContainText("1년 봄 6일");
  await page.getByRole("button", { name: "Saves 폴더 다시 연결" }).click();
  await expect(choose).toBeVisible();
  await expect(page.locator(".farm-summary")).toContainText("1년 봄 6일");
  await page.getByRole("button", { name: "세이브 연결 해제" }).click();
  await expect(page.getByRole("button", { name: "효율 계산기", exact: true })).toHaveCount(0);
  await expect(page.locator("main.empty")).toBeVisible();
});

test("맵 자동 보정: 실제 팩·대상 맵·타일시트와 근거 로그", async ({ page }) => {
  await page.goto("/");
  await upload(page, readFileSync("tests/fixtures/map-corrections.txt", "utf8"));
  await page.getByRole("button", { name: "오류 및 경고", exact: true }).click();
  await expect(page.locator(".issue-group-title")).toHaveText(["자동 보정 완료 1"]);
  await page.locator(".issue-group-collapsed > summary").click();
  const card = page.locator(".issue-card");
  await expect(card).toHaveCount(1);
  await expect(card.getByRole("heading", { name: "Demo Farm — 맵 자동 보정" })).toBeVisible();
  await expect(card).toContainText("현재 조치할 필요가 없어요.");
  await card.getByText("보정 내용 보기 (2개)", { exact: true }).click();
  await expect(card).toContainText("Maps/Farm_Combat");
  await expect(card).toContainText("v16_Outdoors2");
  await card.getByText("로그 원문 보기 (7줄)", { exact: true }).click();
  await expect(card.locator("pre")).toContainText("3: [10:00:01 WARN Content Patcher]");
  await expect(card.locator("pre")).toContainText("9: [10:00:02 WARN Content Patcher]");
});
