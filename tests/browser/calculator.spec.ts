import { test, expect } from "@playwright/test";
const save = (day = 1) => ({
  name: "Demo_123",
  mimeType: "text/xml",
  buffer: Buffer.from(
    `<SaveGame><uniqueIDForThisGame>123</uniqueIDForThisGame><player><farmName>테스트 농장</farmName><money>10000</money><professions><int>1</int><int>4</int></professions><items><Item><itemId>268</itemId><stack>3</stack></Item><Item><itemId>486</itemId><stack>2</stack></Item></items></player><year>2</year><currentSeason>summer</currentSeason><dayOfMonth>${day}</dayOfMonth><locations><GameLocation><objects><item><value><Object><itemId>163</itemId><bigCraftable>true</bigCraftable></Object></value></item></objects></GameLocation></locations></SaveGame>`,
  ),
});
async function enter(page: any) {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "세이브파일 불러오기", exact: true }),
  ).toBeHidden();
  await page.getByRole("button", { name: "효율 계산기", exact: true }).click();
  const chooser = page.waitForEvent("filechooser");
  await page
    .getByRole("button", { name: "세이브파일 불러오기", exact: true })
    .click();
  await (await chooser).setFiles(save());
  await expect(
    page.getByRole("button", { name: "모드 포함 정보 업데이트", exact: true }),
  ).toBeEnabled();
  return page.getByRole("main", { name: "효율 계산기", exact: true });
}
test("계산기 전용 파일 연결·갱신·해제·다른 화면 보존", async ({ page }) => {
  const calc = await enter(page);
  await expect(calc.getByRole("region", { name: "농장 정보" })).toContainText(
    "2년 여름 1일",
  );
  await expect(
    page.getByRole("button", { name: "Saves 폴더 연결", exact: true }),
  ).toHaveCount(0);
  await expect(
    calc.getByRole("button", { name: "세이브 재연결" }),
  ).toBeHidden();
  const chooser = page.waitForEvent("filechooser");
  await calc.getByRole("button", { name: "농장 정보 갱신" }).click();
  await (await chooser).setFiles(save(2));
  await expect(calc).toContainText("2년 여름 2일");
  await page.getByLabel("농장 세이브 파일", { exact: true }).setInputFiles({
    name: "bad",
    mimeType: "text/xml",
    buffer: Buffer.from("<bad/>"),
  });
  await expect(calc).toContainText("농장 세이브 파일을 찾지 못했어요");
  await expect(calc).toContainText("2년 여름 2일");
  await page.getByRole("button", { name: "Mod Garden 초기 화면" }).click();
  await expect(
    page.getByRole("button", { name: "농장 정보 갱신" }),
  ).toBeHidden();
  await page
    .getByRole("complementary")
    .getByRole("button", { name: "효율 계산기", exact: true })
    .click();
  await expect(calc).toContainText("2년 여름 2일");
  await calc.getByLabel("농장 더보기").click();
  await calc.getByRole("button", { name: "연결 해제", exact: true }).click();
  await expect(
    calc.getByRole("button", { name: "세이브파일 불러오기", exact: true }),
  ).toBeVisible();
});
test("계산기 탭별 필터·정렬·품질·수량·아이콘·작은 화면", async ({
  page,
  context,
}) => {
  const calc = await enter(page);
  await calc
    .getByRole("searchbox", { name: "아이템명 검색" })
    .fill("스타프루트");
  await expect(calc.getByRole("row").nth(1)).toContainText("850G");
  await calc.getByLabel("보유 아이템만", { exact: false }).check();
  await expect(calc.getByRole("row")).toHaveCount(2);
  await calc.getByRole("tab", { name: "가공", exact: true }).click();
  await expect(calc.getByRole("searchbox")).toHaveValue("");
  await calc
    .getByRole("combobox", { name: "가공 기계", exact: true })
    .selectOption("(BC)12");
  await calc.getByRole("searchbox").fill("스타프루트");
  await expect(calc.getByRole("row").nth(1)).toContainText("3,150G");
  await calc.getByRole("tab", { name: "작물", exact: true }).click();
  await expect(calc.getByRole("searchbox")).toHaveValue("스타프루트");
  await expect(
    calc.getByLabel("보유 아이템만", { exact: false }),
  ).toBeChecked();
  await calc.getByRole("tab", { name: "숙성", exact: true }).click();
  await calc.getByRole("searchbox").fill("염소 치즈");
  await calc
    .getByRole("combobox", { name: "시작 품질", exact: true })
    .selectOption("2");
  await calc.getByLabel("사용할 숙성통").fill("10");
  await expect(calc.getByRole("row").nth(1)).toContainText("7일");
  await expect(calc.getByRole("row").nth(1)).toContainText("2,800G");
  await expect(calc.locator('tbody [data-column="quantity"]')).toHaveText(
    "10개",
  );
  await expect(calc.locator('tbody [data-column="sale"]')).toContainText(
    "11,200G",
  );
  await calc
    .getByRole("combobox", { name: "목표 품질", exact: true })
    .selectOption("1");
  await expect(
    calc.getByText("목표 품질을 시작 품질보다 높게 선택해 주세요."),
  ).toBeVisible();
  await calc.getByRole("button", { name: "필터 초기화" }).click();
  const header = calc
    .getByRole("columnheader")
    .filter({ hasText: "하루 수익" });
  await expect(header).toHaveAttribute("aria-sort", "descending");
  await header.getByRole("button").click();
  await expect(header).toHaveAttribute("aria-sort", "ascending");
  await expect
    .poll(() =>
      calc
        .locator("tbody img")
        .first()
        .evaluate(
          (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
        ),
    )
    .toBe(true);
  await context.setOffline(true);
  await calc.getByRole("tab", { name: "전체 비교", exact: true }).click();
  await expect(
    calc.getByRole("combobox", { name: "수익 기준", exact: true }),
  ).toHaveValue("지금 판매");
  await calc
    .getByRole("combobox", { name: "수익 기준", exact: true })
    .selectOption("추가 수익");
  await calc.getByRole("searchbox").fill("스타프루트");
  await expect(calc.getByRole("row")).toHaveCount(5);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
const snapshot = {
  format: "mod-garden-farm",
  version: 1,
  farmId: "123",
  exportedAt: "2026-12-22T00:00:00Z",
  items: [
    {
      itemId: "mod.berry",
      name: "달빛 열매",
      basePrice: 200,
      category: -79,
      sourceModId: "Demo.Mod",
    },
    {
      itemId: "mod.wine",
      name: "달빛 와인",
      basePrice: 900,
      category: -26,
      sourceModId: "Demo.Mod",
    },
  ],
  crops: [
    {
      seedItemId: "mod.seed",
      harvestItemId: "mod.berry",
      seasons: ["summer"],
      daysInPhase: [1, 2, 2],
      regrowDays: 3,
      harvestMinStack: 1,
      seedPrice: 50,
    },
  ],
  recipes: [
    {
      inputItemId: "mod.berry",
      outputItemId: "mod.wine",
      machineId: "mod.keg",
      machineName: "달빛 술통",
      inputCount: 2,
      outputCount: 1,
      minutes: 1600,
    },
  ],
  agingRules: [{ itemId: "mod.wine", daysByQuality: [0, 2, 4, 8] }],
  farmer: { inventory: [{ itemId: "mod.berry", stack: 5 }] },
  machines: [{ itemId: "mod.keg" }],
};
test("추출 JSON 모드 가격·제작법·숙성·실패 시 이전 정보 유지", async ({
  page,
}) => {
  const calc = await enter(page);
  const upload = async (value: unknown) =>
    page.getByLabel("모드 포함 추출 파일", { exact: true }).setInputFiles({
      name: "farm.modgarden-farm.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(value)),
    });
  await upload(snapshot);
  await expect(calc).toContainText("모드 포함 정보를 갱신했어요.");
  await calc
    .getByRole("combobox", { name: "출처", exact: true })
    .selectOption("mod");
  await expect(calc.getByRole("row").nth(1)).toContainText("달빛 열매");
  await calc.getByRole("tab", { name: "가공", exact: true }).click();
  await expect(calc.getByRole("row").nth(1)).toContainText("달빛 술통");
  await expect(calc.getByRole("row").nth(1)).toContainText("1,260G");
  await calc.getByRole("tab", { name: "숙성", exact: true }).click();
  await expect(calc.getByRole("row").nth(1)).toContainText("2,520G");
  await upload({ ...snapshot, farmId: "other" });
  await expect(calc).toContainText("다른 추출 파일");
  await expect(calc.getByRole("row").nth(1)).toContainText("달빛 와인");
  await upload({ ...snapshot, recipes: undefined, agingRules: undefined });
  await expect(calc).toContainText("숙성 규칙이 없어요");
  await expect(calc.getByRole("row").nth(1)).toContainText("계산 불가");
  await page
    .getByLabel("농장 세이브 파일", { exact: true })
    .setInputFiles(save(3));
  await expect(calc).not.toContainText("달빛 와인");
});

test("연결한 Mods에서 새 추출 파일을 발견하고 최신 내용을 다시 읽음", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate((doc) => {
    (window as any).exportDoc = doc;
    (window as any).includeExport = false;
    const dir = {
      name: "Mods",
      kind: "directory",
      async *values() {
        yield {
          name: "manifest.json",
          kind: "file",
          getFile: async () =>
            new File(
              [
                JSON.stringify({
                  Name: "Demo",
                  UniqueID: "Demo.Mod",
                  Version: "1.0.0",
                }),
              ],
              "manifest.json",
            ),
        };
        if ((window as any).includeExport)
          yield {
            name: "farm.modgarden-farm.json",
            kind: "file",
            getFile: async () =>
              new File(
                [JSON.stringify((window as any).exportDoc)],
                "farm.modgarden-farm.json",
              ),
          };
      },
    };
    Object.defineProperty(window, "showDirectoryPicker", {
      configurable: true,
      value: async () => dir,
    });
  }, snapshot);
  await page
    .getByRole("button", { name: "Mods 폴더 연결", exact: true })
    .click();
  await expect(page.locator(".mod-card")).toContainText("Demo");
  await page.getByRole("button", { name: "효율 계산기", exact: true }).click();
  await page
    .getByLabel("농장 세이브 파일", { exact: true })
    .setInputFiles(save());
  const calc = page.getByRole("main", { name: "효율 계산기", exact: true });
  await expect(
    calc.getByRole("button", { name: "모드 포함 정보 업데이트" }),
  ).toBeEnabled();
  await page.evaluate(() => {
    (window as any).includeExport = true;
  });
  await calc.getByRole("button", { name: "모드 포함 정보 업데이트" }).click();
  await expect(calc).toContainText("모드 포함 정보를 갱신했어요.");
  await calc.getByRole("tab", { name: "가공", exact: true }).click();
  await expect(calc.getByRole("row").nth(1)).toContainText("1,260G");
  await page.evaluate(() => {
    (window as any).exportDoc.items[1].basePrice = 1000;
  });
  await calc.getByRole("button", { name: "모드 포함 정보 업데이트" }).click();
  await expect(calc.getByRole("row").nth(1)).toContainText("1,400G");
});

test("정렬 화살표·고대 과일 판매가·기계 기본 정렬·지금 판매 비교", async ({
  page,
}) => {
  const calc = await enter(page);
  await expect(calc.locator("thead .sort-indicator")).toHaveCount(10);
  await expect(
    calc.getByRole("columnheader").filter({ hasText: "개당 판매가" }),
  ).toContainText("↕");
  await calc.getByRole("searchbox").fill("고대 과일");
  await expect(calc.getByRole("row").nth(1)).toContainText("605G");
  await expect(calc.getByRole("row").nth(1)).toContainText("기간 안에 수확");
  await calc.getByRole("tab", { name: "가공", exact: true }).click();
  await expect(
    calc.getByRole("columnheader").filter({ hasText: "가공 기계" }),
  ).toHaveAttribute("aria-sort", "ascending");
  await calc.getByRole("tab", { name: "숙성", exact: true }).click();
  expect(
    await calc
      .locator("tbody th")
      .first()
      .evaluate((el: Element) => el.getBoundingClientRect().width),
  ).toBeGreaterThanOrEqual(240);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    const name = calc.locator(".calculator-item-name").first();
    expect(
      await name.evaluate((el: Element) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getClientRects().length;
      }),
    ).toBe(1);
    expect(
      await calc
        .locator(".calculator-table")
        .evaluate((el: Element) => el.scrollWidth > el.clientWidth),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  const totalHeader = calc
    .getByRole("columnheader")
    .filter({ hasText: "전체 추가 수익" });
  await totalHeader.getByRole("button").click();
  await expect(totalHeader).toHaveAttribute("aria-sort", "descending");
  await calc.getByRole("tab", { name: "전체 비교", exact: true }).click();
  await calc.getByLabel("보유 아이템만", { exact: false }).check();
  await expect(calc.getByRole("row")).toHaveCount(2);
  await expect(calc.getByRole("row").nth(1)).toContainText("스타프루트");
  await expect(calc.getByRole("row").nth(1)).toContainText("2,475G");
  await expect(
    calc.getByRole("columnheader").filter({ hasText: "개당 판매가" }),
  ).toHaveAttribute("aria-sort", "descending");
});

test("이미 재배 중인 작물의 XML 성장 상태·수량·판매액과 새로 심기 전환", async ({
  page,
}) => {
  const calc = await enter(page);
  const crop = (phase: number, day: number, full = false) =>
    `<crop><indexOfHarvest>454</indexOfHarvest><seedIndex>499</seedIndex><phaseDays><int>1</int><int>5</int><int>5</int><int>6</int><int>4</int><int>99999</int></phaseDays><currentPhase>${phase}</currentPhase><dayOfCurrentPhase>${day}</dayOfCurrentPhase><fullGrown>${full}</fullGrown><dead>false</dead></crop>`;
  const file = save(12);
  const xml = file.buffer
    .toString()
    .replace(
      "<currentSeason>summer</currentSeason>",
      "<currentSeason>spring</currentSeason>",
    )
    .replace(
      "<locations>",
      "<locations><GameLocation><name>Greenhouse</name><isOutdoors>false</isOutdoors><terrainFeatures>" +
        [crop(2, 0), crop(2, 0), crop(5, 3, true)]
          .map(
            (c) =>
              `<item><value><TerrainFeature>${c}</TerrainFeature></value></item>`,
          )
          .join("") +
        "</terrainFeatures></GameLocation>",
    );
  await page
    .getByLabel("농장 세이브 파일", { exact: true })
    .setInputFiles({ ...file, buffer: Buffer.from(xml) });
  await expect(
    calc.getByRole("combobox", { name: "재배 상태", exact: true }),
  ).toHaveValue("existing");
  await expect(calc.locator(".calculator-result-count")).toContainText(
    "심어진 작물 3개",
  );
  await expect(calc.locator(".calculator-result-count")).toContainText(
    "2,420G",
  );
  const rows = calc.getByRole("row").filter({ hasText: "고대 과일" });
  await expect(rows).toHaveCount(1);
  await expect(rows.locator('[data-column="planted"]')).toHaveText("3개");
  await expect(rows.locator('[data-column="quantity"]')).toHaveText("4개");
  await expect(rows.locator('[data-column="sale"]')).toContainText("2,420G");
  await expect(rows.locator('[data-column="next"]')).toContainText("봄 15일");
  await rows.locator("summary").click();
  await expect(
    rows.locator("details p").filter({ hasText: "봄 27일" }),
  ).toContainText("2개");
  await expect(
    rows.locator("details p").filter({ hasText: "봄 15일" }),
  ).toContainText("남은 수확 2회");
  await calc
    .getByRole("combobox", { name: "재배 상태", exact: true })
    .selectOption("new");
  await calc.getByRole("searchbox").fill("고대 과일");
  await expect(calc.getByRole("row").nth(1)).toContainText("기간 안에 수확");
});

test("모든 탭은 수량·결과 수량·판매가·판매액 순서로 표시", async ({ page }) => {
  const calc = await enter(page);
  for (const [tab, keys] of [
    ["작물", ["name", "planted", "quantity", "unit", "sale"]],
    ["가공", ["name", "inputQuantity", "quantity", "unit", "sale"]],
    ["숙성", ["name", "inputQuantity", "quantity", "unit", "sale"]],
    ["전체 비교", ["name", "stock", "saleQuantity", "net", "stockSale"]],
  ] as const) {
    await calc.getByRole("tab", { name: tab, exact: true }).click();
    expect(
      await calc
        .locator("tbody tr")
        .first()
        .locator("[data-column]")
        .evaluateAll((els: Element[]) =>
          els.slice(0, 5).map((el) => el.getAttribute("data-column")),
        ),
    ).toEqual(keys);
  }
});

test("전체 비교 상단에 종합 판매 팁만 표시하고 검색 결과를 반영", async ({
  page,
}) => {
  const calc = await enter(page);
  await calc.getByRole("tab", { name: "전체 비교", exact: true }).click();
  await calc.getByLabel("보유 아이템만", { exact: false }).check();
  const tips = calc.getByRole("complementary", { name: "판매 팁" });
  await expect(tips).toHaveCount(1);
  await expect(tips).toContainText("가공해서 판매");
  await expect(tips).toContainText("절임통");
  await expect(tips).toContainText("스타프루트");
  await expect(tips).toContainText(
    "숙성 수익을 확인할 수 있는 완제품이 없어요",
  );
  await calc.getByLabel("보유 아이템만", { exact: false }).uncheck();
  await expect(tips.locator("ol li").nth(0)).toContainText("스타프루트 와인");
  await expect(tips.locator("ol li").nth(1)).toContainText("고대 과일 와인");
  await expect(tips.locator("ol li").nth(2)).toContainText("염소 치즈");
  await expect(tips).toContainText("숙성통이 부족하면 판매 후보");
  await tips
    .getByText("고대 과일이 좋다는데, 왜 숙성 순위는 다를까요?", {
      exact: true,
    })
    .click();
  await expect(tips).toContainText("7일마다 다시 수확");
  await expect(calc.locator("tbody details")).toHaveCount(0);
  await calc.getByRole("searchbox").fill("없는 품목");
  await expect(tips).toHaveCount(0);
  await calc.getByRole("searchbox").fill("");
  await expect(tips).toHaveCount(1);
  await calc.getByRole("tab", { name: "작물", exact: true }).click();
  await expect(tips).toHaveCount(0);
});

test("모드 숙성 우선순위와 보유량별 숙성통 배분을 각각 비교", async ({
  page,
}) => {
  const calc = await enter(page);
  await page.getByLabel("모드 포함 추출 파일", { exact: true }).setInputFiles({
    name: "farm.modgarden-farm.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        ...snapshot,
        items: [
          ...snapshot.items,
          {
            itemId: "mod.slow",
            name: "느린 고가 와인",
            basePrice: 5000,
            category: -26,
            sourceModId: "Demo.Mod",
          },
        ],
        agingRules: [
          ...snapshot.agingRules,
          { itemId: "mod.slow", daysByQuality: [0, 50, 100, 200] },
        ],
        farmer: {
          inventory: [
            { itemId: "mod.wine", stack: 2 },
            { itemId: "mod.slow", stack: 5 },
          ],
        },
      }),
    ),
  });
  await calc.getByRole("tab", { name: "전체 비교", exact: true }).click();
  await calc
    .getByRole("button", { name: "숙성 우선순위", exact: true })
    .click();
  const planner = calc.locator(".cask-planner");
  await expect(planner.getByRole("row").nth(1)).toContainText("달빛 와인");
  await planner.getByLabel("숙성 정렬 기준").selectOption("after");
  await expect(planner.getByRole("row").nth(1)).toContainText("느린 고가 와인");
  await calc
    .getByRole("button", { name: "보유량별 배분", exact: true })
    .click();
  await planner.getByLabel("이번에 채울 숙성통").fill("3");
  await expect(planner).toContainText("달빛 와인 2개, 느린 고가 와인 1개");
  await expect(planner).toContainText("총 9,520G 추가 수익");
  await expect(planner).toContainText("상자 재고는 포함하지 않아요");
  await planner.getByLabel("이번에 채울 숙성통").fill("0");
  await expect(planner).toContainText("0개 배분");
  await planner.getByLabel("이번에 채울 숙성통").fill("3");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await planner
      .getByRole("region", { name: "숙성 계획표" })
      .evaluate((el: Element) => el.scrollWidth > el.clientWidth),
  ).toBe(true);
  await page.screenshot({
    path: "/private/tmp/mod-garden-cask-allocation.png",
    fullPage: true,
  });
});

test("Mods 연결만으로 계산기 모드 품목 표시 및 Content Patcher 파일 갱신", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    const objects = {
      "Example.Wine": {
        Name: "별빛 와인",
        DisplayName: "별빛 와인",
        Price: 1000,
        Category: -26,
      },
    };
    const machine = {
      "(BC)163": {
        OutputRules: [
          {
            Triggers: [{ RequiredItemId: "Example.Wine" }],
            OutputItem: [
              {
                OutputMethod:
                  "StardewValley.Objects.Cask, Stardew Valley: OutputCask",
                CustomData: { AgingMultiplier: 2 },
              },
            ],
          },
        ],
      },
    };
    const docs = {
      "manifest.json": {
        Name: "테스트 와인",
        UniqueID: "Example.WinePack",
        Version: "1",
        ContentPackFor: { UniqueID: "Pathoschild.ContentPatcher" },
      },
      "content.json": {
        Changes: [
          { Action: "EditData", Target: "Data/Objects", Entries: objects },
          { Action: "EditData", Target: "Data/Machines", Entries: machine },
        ],
      },
    };
    Object.defineProperty(window, "showDirectoryPicker", {
      configurable: true,
      value: async () => ({
        name: "Mods",
        kind: "directory",
        async *values() {
          for (const [name, doc] of Object.entries(docs))
            yield {
              name,
              kind: "file",
              getFile: async () => new File([JSON.stringify(doc)], name),
            };
        },
      }),
    });
  });
  await page
    .getByRole("button", { name: "Mods 폴더 연결", exact: true })
    .click();
  await expect(page.locator(".mod-card")).toContainText("테스트 와인");
  await page.getByRole("button", { name: "효율 계산기", exact: true }).click();
  await page
    .getByLabel("농장 세이브 파일", { exact: true })
    .setInputFiles(save());
  const calc = page.getByRole("main", { name: "효율 계산기", exact: true });
  await calc.getByRole("tab", { name: "숙성", exact: true }).click();
  await calc
    .getByRole("combobox", { name: "출처", exact: true })
    .selectOption("mod");
  await expect(calc.getByRole("row").nth(1)).toContainText("별빛 와인");
  await expect(calc.getByRole("row").nth(1)).toContainText("2,800G");
  await expect(calc).toContainText("모드 폴더의 설정 미리보기");
  await calc
    .getByRole("button", { name: "모드 포함 정보 업데이트", exact: true })
    .click();
  const help = calc.getByRole("region", { name: "게임 정보 연결" });
  await expect(help).toContainText("patch export Data/Objects");
  const chooser = page.waitForEvent("filechooser");
  await help.getByRole("button", { name: "게임 정보 파일 선택" }).click();
  const objectData = {
    "Example.Wine": { Name: "별빛 와인", Price: 1200, Category: -26 },
  };
  const machines = {
    "(BC)163": {
      OutputRules: [
        {
          Triggers: [{ RequiredItemId: "Example.Wine" }],
          OutputItem: [
            {
              OutputMethod:
                "StardewValley.Objects.Cask, Stardew Valley: OutputCask",
              CustomData: { AgingMultiplier: 2 },
            },
          ],
        },
      ],
    },
  };
  await (
    await chooser
  ).setFiles([
    {
      name: "Data_Objects.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(objectData)),
    },
    {
      name: "Data_Machines.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(machines)),
    },
  ]);
  await expect(help).toBeHidden();
  await expect(
    calc.getByRole("combobox", { name: "출처", exact: true }),
  ).toHaveValue("mod");
  await expect(calc.getByRole("row").nth(1)).toContainText("3,360G");
  await page.getByLabel("모드 포함 추출 파일", { exact: true }).setInputFiles({
    name: "Data_Objects.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(objectData)),
  });
  await expect(calc).toContainText("함께 선택해 주세요");
  await expect(calc.getByRole("row").nth(1)).toContainText("3,360G");
});
