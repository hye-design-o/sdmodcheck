import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

// Opt-in local check. Never copy the user's save or its contents into the repository.
const path = process.env.MOD_GARDEN_TEST_SAVE;
test("실제 세이브 연결·계산·오프라인", async ({ page, context }) => {
  test.skip(!path, "MOD_GARDEN_TEST_SAVE로 로컬 세이브 경로 지정");
  await page.goto("/");
  await page.getByRole("button", { name: "효율 계산기", exact: true }).click();
  const raw = readFileSync(path!, "utf8");
  const expected = await page.evaluate((xml) => {
    const root = new DOMParser().parseFromString(xml, "application/xml");
    const professions = Array.from(
      root.querySelectorAll("SaveGame > player > professions > int"),
    ).map((e) => Number(e.textContent));
    const objects = Array.from(
      root.querySelectorAll(
        "SaveGame > locations objects > item > value > Object",
      ),
    );
    return {
      ancientCount: Array.from(
        root.querySelectorAll("SaveGame > locations crop"),
      ).filter(
        (c) =>
          c.querySelector(":scope > indexOfHarvest")?.textContent === "454",
      ).length,
      artisan: professions.includes(4),
      kegs: objects.filter(
        (e) =>
          e.querySelector(":scope > bigCraftable")?.textContent === "true" &&
          e.querySelector(":scope > itemId")?.textContent === "12",
      ).length,
    };
  }, raw);
  await page.getByLabel("농장 세이브 파일", { exact: true }).setInputFiles({
    name: "Farm_123",
    mimeType: "text/xml",
    buffer: Buffer.from(raw),
  });
  const calculator = page.getByRole("main", {
    name: "효율 계산기",
    exact: true,
  });
  if (expected.ancientCount) {
    await expect(
      calculator.getByRole("combobox", { name: "재배 상태", exact: true }),
    ).toHaveValue("existing");
    await calculator.getByRole("searchbox").fill("고대 과일");
    const total = await calculator
      .locator("tbody tr")
      .evaluateAll((rows) =>
        rows.reduce(
          (sum, row) =>
            sum +
            Number(
              row
                .querySelector('[data-column="planted"]')
                ?.textContent?.replace(/[^0-9]/g, ""),
            ),
          0,
        ),
      );
    expect(total).toBe(expected.ancientCount);
    await expect(calculator.locator("tbody")).toContainText("온실");
    await page.screenshot({
      path: "/private/tmp/mod-garden-planted.png",
      fullPage: true,
    });
  }
  await calculator.getByRole("tab", { name: "가공", exact: true }).click();
  await expect(calculator).toContainText(`술통 ${expected.kegs}개`);
  if (expected.artisan) await expect(calculator).toContainText("장인");
  await context.setOffline(true);
  await calculator.getByRole("tab", { name: "숙성", exact: true }).click();

  await expect(
    calculator.getByRole("row").filter({ hasText: "스타프루트" }),
  ).toContainText(expected.artisan ? "6,300G" : "4,500G");
  await page.screenshot({
    path: "/private/tmp/mod-garden-calculator.png",
    fullPage: true,
  });
});
