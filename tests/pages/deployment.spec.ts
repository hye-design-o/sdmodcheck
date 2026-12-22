import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const spec = readFileSync("plan/Stardew-Mod-Library-Spec.md", "utf8");
const sample = spec.match(/```text\n([\s\S]+?)\n```/)![1];

test("Pages 경로에서 리소스·로그 분석·오프라인 글꼴 로드", async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  const unexpected: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400)
      errors.push(`${response.status()} ${response.url()}`);
  });
  page.on("request", (request) => {
    if (
      request.method() !== "GET" ||
      !request.url().startsWith("http://127.0.0.1:4174/sdmodcheck/")
    ) {
      unexpected.push(request.url());
    }
  });
  await page.goto("/sdmodcheck/");
  await expect(
    page.getByRole("heading", { name: "스타듀 모드 라이브러리" }),
  ).toBeVisible();
  const scope = await page.evaluate(
    async () => (await navigator.serviceWorker.ready).scope,
  );
  expect(scope).toBe("http://127.0.0.1:4174/sdmodcheck/");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "스타듀 모드 라이브러리" }),
  ).toBeVisible();
  const loaded = await page.evaluate(async () => {
    const fonts = await Promise.all(
      [400, 700].map((weight) =>
        document.fonts.load(`${weight} 16px Paperozi`, "내 모드 ABC"),
      ),
    );
    return fonts.map((faces) => faces.map((face) => face.status));
  });
  expect(loaded).toEqual([["loaded"], ["loaded"]]);
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "sample.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(sample),
    });
  await expect(
    page.getByText("로그를 불러왔어요.", { exact: false }),
  ).toBeVisible();
  await expect(page.locator(".mod-card").first()).toBeVisible();
  await page.getByRole("button", { name: "효율 계산기", exact: true }).click();
  await page.getByLabel("농장 세이브 파일", { exact: true }).setInputFiles({
    name: "Farm_123", mimeType: "text/xml",
    buffer: Buffer.from("<SaveGame><player><farmName>테스트</farmName><money>100</money></player><year>1</year><currentSeason>summer</currentSeason><dayOfMonth>1</dayOfMonth></SaveGame>"),
  });
  const calculator=page.getByRole("main", { name: "효율 계산기", exact: true });
  await expect(calculator.getByRole("tab", { name: "작물", exact: true })).toBeVisible();
  await expect.poll(() => calculator.locator("tbody img").first().evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    const cache = await caches.open(
      names.find((name) => name.startsWith("stardew-shell-"))!,
    );
    return (await cache.keys()).map((request) => request.url);
  });
  expect(cached.length).toBeGreaterThan(10);
  expect(cached.every((url) => url.startsWith(scope))).toBe(true);
  expect(cached.some((url) => /parse\.worker-/.test(url))).toBe(true);
  expect(errors).toEqual([]);
  expect(unexpected).toEqual([]);
});
