import { describe, expect, it } from "vitest";
import { crops, harvest, process, rawPrice } from "../src/core/calculator";
import type { FarmSaveSummary } from "../src/core/farmSave";
const farm: FarmSaveSummary = {
  key: "demo",
  name: "테스트",
  year: 2,
  season: "여름",
  day: 1,
  money: 10000,
  modifiedAt: 0,
  professions: [],
  margin: 1,
  machines: null,
};
const find = (name: string) => crops.find((c) => c.name === name)!;
describe("농장 효율 계산", () => {
  it("밭 한 칸 반복 재배의 날짜와 씨앗 비용", () => {
    expect(harvest(find("스타프루트"), farm)).toEqual({
      dates: [14, 27],
      quantity: 2,
      seedCost: 800,
      revenue: 1500,
      net: 700,
    });
    expect(harvest(find("스타프루트"), { ...farm, day: 15 }).dates).toEqual([
      28,
    ]);
    expect(harvest(find("스타프루트"), { ...farm, day: 16 }).quantity).toBe(0);
  });
  it("재수확은 최초 씨앗만 사고 최소 수확량 사용", () => {
    expect(harvest(find("블루베리"), farm)).toEqual({
      dates: [14, 18, 22, 26],
      quantity: 12,
      seedCost: 80,
      revenue: 600,
      net: 520,
    });
    expect(harvest(find("고대 과일"), farm).net).toBeNull();
    expect(harvest(find("호박"), farm).quantity).toBe(0);
  });
  it("직업 적용과 최초 성장 단축은 재수확 주기에 영향 없음", () => {
    expect(rawPrice(find("스타프루트"), { ...farm, professions: [1, 4] })).toBe(
      825,
    );
    expect(
      harvest(find("블루베리"), { ...farm, professions: [1, 5] }).dates,
    ).toEqual([12, 16, 20, 24, 28]);
  });
  it("가공 수익에서 원물 가치를 빼고 장인·숙성 반영", () => {
    const artisan = { ...farm, professions: [1, 4] };
    expect(process(find("스타프루트"), artisan, "keg")).toMatchObject({
      price: 3150,
      extra: 2325,
      minutes: 10000,
      agingDays: 56,
      agedPrice: 6300,
      agingPerDay: 56.25,
    });
    expect(process(find("스타프루트"), artisan, "jar")).toMatchObject({
      price: 2170,
      extra: 1345,
      perDay: 538,
      agingDays: 0,
    });
    expect(process(find("호박"), farm, "keg")).toMatchObject({
      price: 720,
      agingDays: 0,
    });
  });
  it("장인 가격의 소수점 오차로 1G가 줄어들지 않음", () => {
    expect(
      process(find("딸기"), { ...farm, professions: [4] }, "keg"),
    ).toMatchObject({ price: 504, agedPrice: 1008 });
    expect(
      process(find("파우더멜론"), { ...farm, professions: [4] }, "keg"),
    ).toMatchObject({ price: 252, agedPrice: 504 });
  });
  it("밀과 홉의 전용 가공 및 숙성 시간", () => {
    expect(process(find("밀"), farm, "keg")).toMatchObject({
      name: "맥주",
      price: 200,
      minutes: 1750,
      agingDays: 28,
    });
    expect(process(find("홉"), farm, "keg")).toMatchObject({
      name: "페일 에일",
      price: 300,
      minutes: 2250,
      agingDays: 34,
    });
  });
  it("수익 배율을 판매가와 씨앗 비용에 반영", () => {
    expect(harvest(find("스타프루트"), { ...farm, margin: 0.5 })).toMatchObject(
      { seedCost: 400, revenue: 750, net: 350 },
    );
    expect(
      process(find("스타프루트"), { ...farm, margin: 0.5 }, "keg").price,
    ).toBe(1125);
  });
});

import {
  baseDataset,
  defaultFilters,
  parseDataset,
  results,
  sell,
} from "../src/core/efficiency";
const source = () => ({
  format: "mod-garden-farm",
  version: 1,
  farmId: "123",
  exportedAt: "2026-12-22T00:00:00Z",
  items: [
    {
      itemId: "(O)268",
      name: "스타프루트",
      basePrice: 1000,
      category: -79,
      contextTags: ["fruit"],
    },
    {
      itemId: "Mod.Wine",
      name: "모드 와인",
      basePrice: 4000,
      category: -26,
      sourceModId: "Demo",
    },
  ],
  crops: [
    {
      seedItemId: "486",
      harvestItemId: "268",
      seasons: ["summer"],
      daysInPhase: [2, 3, 3, 2, 3],
      regrowDays: -1,
      harvestMinStack: 1,
      seedPrice: 400,
    },
  ],
  recipes: [
    {
      inputItemId: "268",
      outputItemId: "Mod.Wine",
      machineId: "(BC)12",
      machineName: "술통",
      inputCount: 2,
      outputCount: 1,
      minutes: 1600,
    },
  ],
  agingRules: [{ itemId: "Mod.Wine", daysByQuality: [0, 2, 4, 8] }],
});
describe("효율 비교 탭과 추출 데이터", () => {
  it("숙성 시작 품질 차이와 치즈 장인 내림 순서", () => {
    const data = baseDataset(),
      f = { ...defaultFilters(), start: "2", target: "3", query: "염소 치즈" };
    expect(results(data, farm, "aging", f)[0].cells).toMatchObject({
      before: 600,
      after: 800,
      days: 7,
      extra: 200,
    });
    expect(
      sell(
        data.items.find((i) => i.id === "424")!,
        { ...farm, professions: [4] },
        1,
      ),
    ).toBe(401);
    expect(
      results(data, farm, "aging", { ...f, start: "3", target: "1" }),
    ).toEqual([]);
  });
  it("계절·재배 장소·재수확·비료 필터", () => {
    const data = baseDataset();
    expect(
      results(data, farm, "crop", { ...defaultFilters(), query: "호박" }).map(
        (r) => r.item.name,
      ),
    ).not.toContain("호박");
    const greenhouse = results(data, farm, "crop", {
      ...defaultFilters(),
      query: "호박",
      place: "온실",
    });
    expect(greenhouse.some((r) => r.item.name === "호박")).toBe(true);
    const sped = results(data, farm, "crop", {
      ...defaultFilters(),
      query: "스타프루트",
      fertilizer: ".25",
    });
    expect(sped[0].cells.days).toBe(9);
  });
  it("추출 가격과 제작 수량·기간 적용, 기존 게임 값으로 대체하지 않음", () => {
    const data = parseDataset(JSON.stringify(source()));
    expect(results(data, farm, "crop", defaultFilters())[0].cells.net).toBe(
      1200,
    );
    expect(
      results(data, farm, "process", defaultFilters())[0].cells,
    ).toMatchObject({ input: 2000, sale: 4000, extra: 2000, daily: 2000 });
    expect(
      results(data, farm, "aging", defaultFilters())[0].cells,
    ).toMatchObject({ days: 8, extra: 4000 });
  });
  it("구버전 추출 파일의 부족한 제작법은 계산 불가로 남김", () => {
    const doc: any = source();
    delete doc.recipes;
    delete doc.agingRules;
    delete doc.crops[0].seedPrice;
    const data = parseDataset(JSON.stringify(doc));
    expect(results(data, farm, "crop", defaultFilters())[0].perDay).toBeNull();
    expect(
      results(data, farm, "process", defaultFilters())[0].reason,
    ).toContain("제작법");
    expect(results(data, farm, "aging", defaultFilters())[0].reason).toContain(
      "숙성",
    );
  });
  it("품목 출처·소지품 필터와 불완전 가격", () => {
    const doc: any = source();
    doc.farmer = { inventory: [{ itemId: "268", stack: 2 }] };
    doc.items[1].basePrice = null;
    const data = parseDataset(JSON.stringify(doc));
    expect(
      results(data, farm, "process", { ...defaultFilters(), owned: true }),
    ).toHaveLength(1);
    expect(
      results(data, farm, "aging", { ...defaultFilters(), origin: "mod" })[0]
        .perDay,
    ).toBeNull();
    expect(
      results(data, farm, "aging", { ...defaultFilters(), origin: "base" }),
    ).toHaveLength(0);
  });
  it("전체 비교에는 원물과 가공·숙성의 총 기간 및 기회비용 반영", () => {
    const data = parseDataset(JSON.stringify(source()));
    const rows = results(data, farm, "all", defaultFilters());
    expect(
      rows.find((r) => r.cells.method === "술통 → 숙성")?.cells,
    ).toMatchObject({ days: 9, net: 6000 });
    expect(
      rows.find((r) => r.cells.method === "그대로 판매")?.perDay,
    ).toBeNull();
    expect(
      results(data, farm, "all", {
        ...defaultFilters(),
        metric: "판매 금액",
      }).find((r) => r.cells.method === "술통")?.cells.net,
    ).toBe(4000);
  });
  it("잘못된 형식·중복 아이템·원격 아이콘 거부", () => {
    expect(() => parseDataset("{}")).toThrow();
    const doc: any = source();
    doc.items.push(doc.items[0]);
    expect(() => parseDataset(JSON.stringify(doc))).toThrow("중복");
    doc.items.pop();
    doc.items[1].icon = "https://tracking.invalid/a.png";
    expect(parseDataset(JSON.stringify(doc)).items[1].icon).toBeUndefined();
  });
  it("정적 기계 규칙만 읽고 조건과 전용 메서드는 계산하지 않음", () => {
    const doc: any = source();
    delete doc.recipes;
    delete doc.agingRules;
    doc.machineData = {
      "(BC)12": {
        OutputRules: [
          {
            Triggers: [{ RequiredItemId: "268", RequiredCount: 2 }],
            OutputItem: [{ ItemId: "Mod.Wine" }],
            MinutesUntilReady: 1600,
          },
        ],
      },
    };
    let data = parseDataset(JSON.stringify(doc));
    expect(
      results(data, farm, "process", defaultFilters())[0].cells.extra,
    ).toBe(2000);
    doc.machineData["(BC)12"].OutputRules[0].Triggers[0].Condition =
      "PLAYER_HAS_FLAG x";
    data = parseDataset(JSON.stringify(doc));
    expect(
      results(data, farm, "process", defaultFilters())[0].perDay,
    ).toBeNull();
  });
  it("원물 가격이 다른 와인 제작법과 숙성 규칙 연결", () => {
    const doc: any = source();
    delete doc.recipes;
    delete doc.agingRules;
    doc.items.push({
      itemId: "348",
      name: "와인",
      category: -26,
      basePrice: 400,
    });
    doc.machineData = {
      "(BC)12": {
        OutputRules: [
          {
            Triggers: [{ RequiredTags: ["fruit"] }],
            OutputItem: [{ ItemId: "FLAVORED_ITEM Wine DROP_IN_ID" }],
            MinutesUntilReady: 10000,
          },
        ],
      },
      "(BC)163": {
        OutputRules: [
          {
            Triggers: [{ RequiredItemId: "348" }],
            OutputItem: [
              {
                OutputMethod:
                  "StardewValley.Objects.Cask, Stardew Valley: OutputCask",
                CustomData: { AgingMultiplier: 1 },
              },
            ],
          },
        ],
      },
    };
    const data = parseDataset(JSON.stringify(doc));
    expect(results(data, farm, "process", defaultFilters())[0].cells.sale).toBe(
      3000,
    );
    expect(
      results(data, farm, "aging", defaultFilters()).find(
        (r) => r.item.id === "268:Wine",
      )?.cells.days,
    ).toBe(56);
  });
});

it("고대 과일 씨앗가·수확 횟수와 개당 판매가를 분리한다", () => {
  const data = baseDataset(),
    row = results(data, { ...farm, professions: [1] }, "crop", {
      ...defaultFilters(),
      query: "고대 과일",
    })[0];
  expect(row.cells).toMatchObject({
    unit: 605,
    sale: 0,
    net: null,
    harvests: 0,
  });
  expect(row.reason).toContain("기간 안에 수확");
});
it("지금 판매는 원물·가공품 개당 판매가와 보유량 금액을 비교한다", () => {
  const data = { ...baseDataset(), inventory: { "454": 3, "424": 2 } };
  const rows = results(data, farm, "all", {
    ...defaultFilters(),
    metric: "지금 판매",
    owned: true,
  });
  expect(rows).toHaveLength(2);
  expect(rows.find((r) => r.item.id === "454")?.cells).toMatchObject({
    net: 550,
    stock: 3,
    stockSale: 1650,
    days: 0,
  });
  expect(rows.find((r) => r.item.id === "424")?.cells.net).toBe(230);
  expect(rows.every((r) => r.cells.method === "그대로 판매")).toBe(true);
});

import { daysToHarvest, type PlantedCrop } from "../src/core/planted";
const planted = (changes: Partial<PlantedCrop> = {}): PlantedCrop => ({
  itemId: "454",
  seedId: "499",
  place: "온실",
  location: "Greenhouse",
  phases: [1, 5, 5, 6, 4, 99999],
  phase: 2,
  day: 0,
  regrowing: false,
  dead: false,
  valid: true,
  ...changes,
});
it("이미 심은 고대 과일의 남은 성장과 수량으로 판매액을 집계한다", () => {
  const f = {
    ...farm,
    season: "봄",
    day: 12,
    professions: [1],
    planted: Array.from({ length: 38 }, () => planted()),
  };
  const row = results(baseDataset(), f, "crop", {
    ...defaultFilters(),
    growing: "existing",
  })[0];
  expect(row.cells).toMatchObject({
    planted: 38,
    next: "봄 27일",
    quantity: 38,
    unit: 605,
    sale: 22990,
  });
  expect(row.reason).toBeUndefined();
});
it("재수확 대기·수확 가능·시든 작물을 구분하고 비료를 중복 적용하지 않는다", () => {
  expect(daysToHarvest(planted({ phase: 5, day: 3, regrowing: true }))).toBe(3);
  expect(daysToHarvest(planted({ phase: 5, day: 0 }))).toBe(0);
  expect(daysToHarvest(planted({ dead: true }))).toBeNull();
  const f = {
    ...farm,
    day: 12,
    planted: [planted({ phase: 5, day: 3, regrowing: true })],
  };
  const row = results(baseDataset(), f, "crop", {
    ...defaultFilters(),
    growing: "existing",
    fertilizer: ".33",
  })[0];
  expect(row.cells).toMatchObject({ harvests: 2, quantity: 2, sale: 1100 });
});
it("모드 작물도 심어진 수와 다음 수확을 보존하고 모르는 가격을 0으로 만들지 않는다", () => {
  const row = results(
    baseDataset(),
    {
      ...farm,
      planted: [planted({ itemId: "Unknown.Crop", seedId: "Unknown.Seed" })],
    },
    "crop",
    { ...defaultFilters(), growing: "existing" },
  )[0];
  expect(row.cells.planted).toBe(1);
  expect(row.cells.sale).toBeNull();
  expect(row.reason).toContain("모드 포함 정보");
});

import { saleAdvice, salesPlan } from "../src/core/saleAdvice";
describe("판매 방법 설명", () => {
  it("즉시 판매·하루 추가 수익·최대 판매액을 구분한다", () => {
    const data = baseDataset();
    data.inventory = { "268": 3 };
    const entry = saleAdvice(data, { ...farm, professions: [1, 4] }).get(
      "268",
    )!;
    expect(entry.price).toBe(825);
    expect(entry.stock).toBe(3);
    expect(entry.fastest?.method).toBe("절임통");
    expect(entry.fastest?.extra).toBe(1345);
    expect(entry.largest?.method).toBe("술통 → 숙성");
    expect(entry.largest?.sale).toBe(6300);
    expect(entry.largest!.daily).toBeLessThan(entry.fastest!.daily);
    const wine = saleAdvice(data, farm).get("268:keg")!;
    expect(wine.fastest?.method).toBe("숙성통");
  });
  it("모르는 판매가나 계산 불가 제작법은 추천하지 않는다", () => {
    const data = baseDataset();
    data.items.find((item) => item.id === "268")!.price = null;
    expect(saleAdvice(data, farm).get("268")?.fastest).toBeUndefined();
    data.recipes.forEach((recipe) => {
      recipe.reason = "설정 확인 필요";
    });
    expect(saleAdvice(data, farm).get("454")?.fastest).toBeUndefined();
  });
});

it("같은 작물은 장소·수확일이 달라도 합치고 장소 필터는 유지한다", () => {
  const f = {
    ...farm,
    season: "봄",
    day: 12,
    planted: [
      planted(),
      planted(),
      planted({
        phase: 5,
        day: 3,
        regrowing: true,
        place: "섬",
        location: "IslandWest",
      }),
    ],
  };
  const filters = { ...defaultFilters(), growing: "existing" as const };
  const rows = results(baseDataset(), f, "crop", filters);
  expect(rows).toHaveLength(1);
  expect(rows[0].cells).toMatchObject({
    planted: 3,
    quantity: 4,
    sale: 2200,
    next: "봄 15일",
    harvests: 2,
  });
  expect(rows[0].plantingGroups).toHaveLength(2);
  expect(
    results(baseDataset(), f, "crop", { ...filters, growingPlace: "온실" })[0]
      .cells,
  ).toMatchObject({ planted: 2, quantity: 2, sale: 1100 });
  const mixed = results(
    baseDataset(),
    { ...f, planted: [...f.planted, planted({ dead: true })] },
    "crop",
    filters,
  )[0];
  expect(mixed.cells.planted).toBe(4);
  expect(mixed.cells.sale).toBeNull();
  expect(mixed.reason).toContain("시든 작물");
});

it("종합 판매 판단은 가공과 숙성 우선순위를 분리한다", () => {
  const data = baseDataset();
  const plan = salesPlan(
    data,
    { ...farm, professions: [1, 4] },
    new Set(data.items.map((i) => i.id)),
  );
  expect(plan.aging.slice(0, 3).map((r) => r.item.name)).toEqual([
    "스타프루트 와인",
    "고대 과일 와인",
    "염소 치즈",
  ]);
  expect(plan.aging[0].perDay).toBe(56.25);
  expect(plan.direct.some((i) => i.id === "268:jar")).toBe(true);
  expect(plan.direct.some((i) => i.id === "268:keg")).toBe(false);
  expect(plan.later.some((r) => r.item.id === "424")).toBe(true);
  expect(plan.process.find((r) => r.item.id === "268")?.cells.machine).toBe(
    "절임통",
  );
  const filtered = salesPlan(data, farm, new Set(["454:keg"]));
  expect(filtered.aging).toHaveLength(1);
  expect(filtered.later).toHaveLength(0);
});

it("숙성 불명확·모드 정보 누락을 즉시 판매나 숙성 추천으로 추측하지 않는다", () => {
  const data = baseDataset();
  data.aging.find((r) => r.item === "268:keg")!.reason = "숙성 규칙 확인 필요";
  data.items.push({
    id: "mod.unknown",
    name: "새 작물",
    price: 100,
    origin: "mod",
    category: "과일",
  });
  const plan = salesPlan(data, farm, new Set(["268:keg", "mod.unknown"]));
  expect(plan.direct).toHaveLength(0);
  expect(plan.aging).toHaveLength(0);
  expect(plan.unknown).toHaveLength(2);
});

it("모드 품목도 원래 가격 대신 숙성 추가 수익과 기간으로 우선순위를 정한다", () => {
  const data = baseDataset();
  data.items.push(
    {
      id: "mod.slow",
      name: "비싼 느린 와인",
      price: 5000,
      origin: "mod",
      category: "와인",
      artisan: true,
    },
    {
      id: "mod.fast",
      name: "빠른 모드 와인",
      price: 1000,
      origin: "mod",
      category: "와인",
      artisan: true,
    },
  );
  data.aging.push(
    { item: "mod.slow", days: [0, 50, 100, 200] },
    { item: "mod.fast", days: [0, 1, 2, 5] },
  );
  const plan = salesPlan(data, farm, new Set(data.items.map((i) => i.id)));
  expect(plan.aging[0].item.id).toBe("mod.fast");
  expect(plan.aging[0].perDay).toBe(200);
  expect(plan.aging.find((r) => r.item.id === "mod.slow")!.perDay).toBe(25);
  expect(plan.aging.findIndex((r) => r.item.id === "268:keg")).toBeLessThan(
    plan.aging.findIndex((r) => r.item.id === "mod.slow"),
  );
});

import { allocateCasks } from "../src/core/caskPlan";
it("숙성통 수와 보유량을 넘지 않게 추가 수익 순으로 한 번 배분한다", () => {
  const rows = results(baseDataset(), farm, "aging", defaultFilters());
  const plan = allocateCasks(rows, { "268:keg": 2, "454:keg": 8 }, 5);
  expect(plan.filled).toBe(5);
  expect(plan.remaining).toBe(0);
  expect(plan.assignments.find((a) => a.row.item.id === "268:keg")?.count).toBe(
    2,
  );
  expect(plan.assignments.find((a) => a.row.item.id === "454:keg")?.count).toBe(
    3,
  );
  expect(plan.extra).toBe(9450);
  expect(allocateCasks(rows, undefined, 5).filled).toBe(0);
  expect(allocateCasks(rows, { "268:keg": 2 }, 5).remaining).toBe(3);
  expect(allocateCasks(rows, { "268:keg": 2 }, -1).filled).toBe(0);
  expect(allocateCasks(rows, { "268:keg": 2 }, NaN).filled).toBe(0);
});

import { readGameDataFiles, gameDataDataset } from "../src/core/gameDataImport";
import { readFolderCalculator } from "../src/core/folderCalculator";
const exportedObjects = {
  "Example.Wine": {
    Name: "별빛 와인",
    DisplayName: "별빛 와인",
    Price: 1000,
    Category: -26,
  },
};
const exportedMachines = {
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
it("Content Patcher의 원본 JSON을 별도 연동 모드 없이 숙성 비교에 연결한다", async () => {
  const file = (name: string, value: unknown) =>
    new File([JSON.stringify(value)], name);
  const data = await readGameDataFiles(
    [
      file("Data_Objects.json", exportedObjects),
      file("Data_Machines.json", exportedMachines),
    ],
    { ...farm, inventory: { "Example.Wine": 3 } },
  );
  expect(data.source).toBe("game-export");
  const row = results(data, farm, "aging", defaultFilters())[0];
  expect(row.cells).toMatchObject({
    before: 1000,
    after: 2000,
    days: 28,
    extra: 1000,
  });
  expect(data.inventory?.["Example.Wine"]).toBe(3);
  expect(data.items[0].origin).toBe("unknown");
  await expect(
    readGameDataFiles([file("Data_Objects.json", exportedObjects)], farm),
  ).rejects.toThrow("함께 선택");
  const unsellable = gameDataDataset(
    { no: { Name: "판매 불가", Price: -1 } },
    {},
    {},
    farm,
  );
  expect(unsellable.items[0].price).toBeNull();
});
it("연결한 CP 폴더의 명시적 아이템·숙성 규칙은 자동 전달하고 조건부 값은 제외한다", async () => {
  const content = {
    Changes: [
      { Action: "EditData", Target: "Data/Objects", Entries: exportedObjects },
      {
        Action: "EditData",
        Target: "Data/Machines",
        Entries: exportedMachines,
      },
      {
        Action: "EditData",
        Target: "Data/Objects",
        When: { Season: "winter" },
        Entries: { Conditional: { Name: "겨울 품목", Price: 9999 } },
      },
    ],
  };
  const data = await readFolderCalculator(
    [
      {
        path: "CP/content.json",
        file: new File([JSON.stringify(content)], "content.json"),
      },
    ],
    [
      {
        id: "Example.Mod",
        name: "예시",
        root: "CP/",
        version: "1",
        framework: "CP",
        dependencies: [],
        assets: [],
        notes: [],
      },
    ],
    new AbortController().signal,
  );
  expect(data.items.find((i) => i.id === "Example.Wine")?.origin).toBe("mod");
  expect(data.items.some((i) => i.id === "Conditional")).toBe(false);
  expect(data.source).toBe("folder");
  expect(
    results(data, farm, "aging", defaultFilters()).find(
      (r) => r.item.id === "Example.Wine",
    )?.cells.days,
  ).toBe(28);
});
