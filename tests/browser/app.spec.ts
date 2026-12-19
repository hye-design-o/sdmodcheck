import { test, expect } from "@playwright/test";
import { readFileSync, existsSync } from "node:fs";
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
    page.getByRole("heading", { name: "스타듀 모드 라이브러리" }),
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
    .getByRole("button", { name: "저장 · 변경 있음", exact: true })
    .click();
  await page
    .getByRole("button", { name: "대표 이미지 지정", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("저장했어요");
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
    await page.getByRole("button", { name: "사용법 저장 · 변경 있음" }).click();
    await expect(page.getByRole("status")).toContainText("저장했어요");
    await page.getByRole("tab", { name: "메모", exact: true }).click();
    await page
      .getByRole("textbox", { name: "메모", exact: true })
      .fill("기존 메모 유지");
    await page
      .getByRole("button", { name: "저장 · 변경 있음", exact: true })
      .click();
    await expect(page.getByRole("status")).toContainText("저장했어요");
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
  await expect(
    card.getByText("게임 중 오류 › 모드 설정", { exact: true }),
  ).toBeVisible();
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
  await expect(page.locator(".mod-grid")).toBeVisible();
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
