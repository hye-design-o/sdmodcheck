import { daysToHarvest, readSnapshotPlots, type PlantedCrop } from "./planted";
import { readMachineRules } from "./machineRules";
import { crops, type Crop } from "./calculator";
import type { FarmSaveSummary } from "./farmSave";

export type Origin = "base" | "mod" | "unknown";
export interface Item {
  id: string;
  name: string;
  price: number | null;
  category: string;
  origin: Origin;
  icon?: string;
  artisan?: boolean;
  crop?: boolean;
}
export interface Plant extends Crop {
  id: string;
  seedId: string;
  origin: Origin;
  phases?: number[];
  reason?: string;
}
export interface Recipe {
  id: string;
  input: string;
  output: string;
  machine: string;
  machineName: string;
  count: number;
  quantity: number;
  minutes: number | null;
  price?: number;
  reason?: string;
}
export interface Aging {
  item: string;
  days: [number, number, number, number];
  reason?: string;
}
export interface Dataset {
  source?: "folder" | "game-export";
  planted?: PlantedCrop[];
  items: Item[];
  plants: Plant[];
  recipes: Recipe[];
  aging: Aging[];
  inventory?: Record<string, number>;
  machines?: Record<string, number>;
  farmId?: string;
  exportedAt?: string;
  farmState?: Pick<
    FarmSaveSummary,
    "year" | "season" | "day" | "money" | "professions"
  >;
  warnings: string[];
  mods?: string[];
}
export const qualities = ["일반", "은별", "금별", "이리듐"];
export const ids = [
  "24",
  "192",
  "190",
  "188",
  "250",
  "248",
  "400",
  "Carrot",
  "258",
  "254",
  "268",
  "260",
  "256",
  "264",
  "304",
  "262",
  "270",
  "SummerSquash",
  "276",
  "282",
  "272",
  "278",
  "280",
  "398",
  "300",
  "274",
  "284",
  "Broccoli",
  "Powdermelon",
  "454",
];
export const seedIds = [
  "472",
  "475",
  "474",
  "473",
  "477",
  "476",
  "745",
  "CarrotSeeds",
  "481",
  "479",
  "486",
  "482",
  "480",
  "484",
  "302",
  "483",
  "487",
  "SummerSquashSeeds",
  "490",
  "493",
  "488",
  "491",
  "492",
  "301",
  "299",
  "489",
  "494",
  "BroccoliSeeds",
  "PowdermelonSeeds",
  "499",
];
export const iconNames = [
  "Parsnip",
  "Potato",
  "Cauliflower",
  "Green_Bean",
  "Kale",
  "Garlic",
  "Strawberry",
  "Carrot",
  "Blueberry",
  "Melon",
  "Starfruit",
  "Hot_Pepper",
  "Tomato",
  "Radish",
  "Hops",
  "Wheat",
  "Corn",
  "Summer_Squash",
  "Pumpkin",
  "Cranberries",
  "Eggplant",
  "Bok_Choy",
  "Yam",
  "Grape",
  "Amaranth",
  "Artichoke",
  "Beet",
  "Broccoli",
  "Powdermelon",
  "Ancient_Fruit",
];
export const qid = (id: string) => id.replace(/^\(O\)/, "");
export const iconPath = (name: string) =>
  `${import.meta.env.BASE_URL}items/${name}.png`;
export function baseDataset(): Dataset {
  const plants: Plant[] = crops.map((c, i) => ({
    ...c,
    id: ids[i],
    seedId: seedIds[i],
    origin: "base",
  }));
  const items: Item[] = plants.map((c, i) => ({
    id: c.id,
    name: c.name,
    price: c.price,
    category: c.fruit ? "과일" : "채소",
    origin: "base",
    crop: true,
    icon: iconPath(iconNames[i]),
  }));
  const recipes: Recipe[] = [],
    aging: Aging[] = [];
  for (const c of plants) {
    for (const machine of ["jar", "keg"]) {
      const kind =
        machine === "jar"
          ? c.fruit
            ? "젤리"
            : "피클"
          : c.brew === "beer"
            ? "맥주"
            : c.brew === "ale"
              ? "페일 에일"
              : c.fruit
                ? "와인"
                : "주스";
      const id = `${c.id}:${machine}`;
      const price =
        machine === "jar"
          ? c.price * 2 + 50
          : c.brew === "beer"
            ? 200
            : c.brew === "ale"
              ? 300
              : Math.floor(c.price * (c.fruit ? 3 : 2.25));
      items.push({
        id,
        name: `${c.name} ${kind}`,
        price,
        category: kind,
        origin: c.origin,
        artisan: true,
        icon: iconPath(
          kind === "와인"
            ? "Wine"
            : kind === "주스"
              ? "Juice"
              : kind === "맥주"
                ? "Beer"
                : kind === "페일 에일"
                  ? "Pale_Ale"
                  : kind === "젤리"
                    ? "Jelly"
                    : "Pickles",
        ),
      });
      recipes.push({
        id,
        input: c.id,
        output: id,
        machine: machine === "jar" ? "(BC)15" : "(BC)12",
        machineName: machine === "jar" ? "절임통" : "술통",
        count: 1,
        quantity: 1,
        minutes:
          machine === "jar"
            ? 4000
            : c.brew === "beer"
              ? 1750
              : c.brew === "ale"
                ? 2250
                : c.fruit
                  ? 10000
                  : 6000,
      });
      if (machine === "keg" && (c.fruit || c.brew))
        aging.push({
          item: id,
          days:
            c.brew === "beer"
              ? [0, 7, 14, 28]
              : c.brew === "ale"
                ? [0, 9, 17, 34]
                : [0, 14, 28, 56],
        });
    }
  }
  for (const [id, name, price, icon, days] of [
    ["424", "치즈", 230, "Cheese", [0, 3, 7, 14]],
    ["426", "염소 치즈", 400, "Goat_Cheese", [0, 3, 7, 14]],
    ["459", "벌꿀술", 300, "Mead", [0, 7, 14, 28]],
  ] as const) {
    items.push({
      id,
      name,
      price,
      icon: iconPath(icon),
      category: name,
      origin: "base",
      artisan: true,
    });
    aging.push({ item: id, days: [...days] });
  }
  return { items, plants, recipes, aging, warnings: [] };
}
const object = (v: unknown): Record<string, any> => {
  if (!v || typeof v !== "object" || Array.isArray(v))
    throw new Error("추출 파일의 형식을 확인해 주세요.");
  return v as Record<string, any>;
};
const number = (v: unknown, min = 0, max = 1e9) =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
const text = (v: unknown): v is string =>
  typeof v === "string" && v.length > 0 && v.length <= 500;
function list(v: unknown, required = false): any[] {
  if (v === undefined && !required) return [];
  if (!Array.isArray(v) || v.length > 30000)
    throw new Error("추출 파일의 목록을 확인해 주세요.");
  return v;
}
function origin(v: any, id: string, known: Set<string>): Origin {
  if (v.sourceModId || v.origin === "mod") return "mod";
  return known.has(id) || v.origin === "base" ? "base" : "unknown";
}
export function parseDataset(raw: string): Dataset {
  if (raw.length > 64 * 1024 * 1024) throw new Error("추출 파일이 너무 커요.");
  let doc: Record<string, any>;
  try {
    doc = object(JSON.parse(raw));
  } catch {
    throw new Error("농장 정보 추출 JSON 파일을 선택해 주세요.");
  }
  if (doc.format !== "mod-garden-farm" || doc.version !== 1)
    throw new Error("지원하지 않는 추출 파일이에요.");
  if (
    !text(doc.farmId) ||
    !text(doc.exportedAt) ||
    !Number.isFinite(Date.parse(doc.exportedAt))
  )
    throw new Error("추출 파일의 농장과 저장 시각을 확인해 주세요.");
  const base = baseDataset(),
    known = new Set([
      ...ids,
      ...seedIds,
      "424",
      "426",
      "459",
      "348",
      "346",
      "303",
      "350",
      "344",
      "342",
    ]);
  const productKinds: Record<string, string> = {
    "424": "치즈",
    "426": "염소 치즈",
    "459": "벌꿀술",
    "348": "와인",
    "346": "맥주",
    "303": "페일 에일",
    "350": "주스",
    "344": "젤리",
    "342": "피클",
  };
  const seen = new Set<string>();
  const items: Item[] = list(doc.items, true).map((v) => {
    object(v);
    if (
      !text(v.itemId) ||
      !text(v.name) ||
      !(v.basePrice == null || number(v.basePrice))
    )
      throw new Error("아이템 이름과 가격을 확인해 주세요.");
    const id = qid(v.itemId);
    if (seen.has(id)) throw new Error("중복 아이템이 있어요.");
    seen.add(id);
    const old = base.items.find((i) => i.id === id);
    const icon =
      typeof v.icon === "string" &&
      v.icon.length <= 150000 &&
      /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(v.icon)
        ? v.icon
        : undefined;
    return {
      id,
      name: v.name,
      price: v.basePrice ?? null,
      origin: origin(v, id, known),
      category:
        productKinds[id] ??
        (v.category === -79
          ? "과일"
          : v.category === -75
            ? "채소"
            : typeof v.category === "string"
              ? v.category
              : "기타"),
      crop: false,
      artisan: v.category === -26 || v.artisan === true,
      icon: icon ?? old?.icon,
    };
  });
  const byId = new Map(items.map((i) => [i.id, i]));
  const plants: Plant[] = list(doc.crops, true).map((v) => {
    object(v);
    if (!text(v.seedItemId) || !text(v.harvestItemId))
      throw new Error("작물 정보를 확인해 주세요.");
    const id = qid(v.harvestItemId),
      old = base.plants.find((p) => p.id === id),
      item = byId.get(id);
    if (item) item.crop = true;
    const phases = list(v.daysInPhase, true);
    const valid =
      phases.length > 0 &&
      phases.length <= 20 &&
      phases.every((n) => number(n, 0, 365)) &&
      phases.reduce((a, b) => a + b, 0) > 0;
    const seasonMap: Record<string, string> = {
      spring: "봄",
      summer: "여름",
      fall: "가을",
      winter: "겨울",
    };
    const seasons = list(v.seasons, true)
      .map((s) => seasonMap[s])
      .filter(Boolean);
    return {
      id,
      seedId: qid(v.seedItemId),
      name: item?.name ?? old?.name ?? id,
      origin: item?.origin ?? "unknown",
      seasons,
      days: valid ? phases.reduce((a, b) => a + b, 0) : 1,
      phases: valid ? phases : undefined,
      regrow: number(v.regrowDays, 1, 365) ? v.regrowDays : 0,
      price: item?.price ?? 0,
      seed: number(v.seedPrice) ? v.seedPrice : null,
      yield: number(v.harvestMinStack, 1, 10000) ? v.harvestMinStack : 1,
      fruit: item?.category === "과일",
      reason: !valid
        ? "성장 기간 정보가 없어요."
        : !item || item.price === null
          ? "판매 가격 정보가 없어요."
          : !seasons.length
            ? "재배 계절 정보가 없어요."
            : undefined,
    };
  });
  for (const p of plants)
    if (!byId.has(p.id)) {
      const missing: Item = {
        id: p.id,
        name: p.name,
        price: null,
        category: p.fruit ? "과일" : "채소",
        origin: p.origin,
        crop: true,
      };
      items.push(missing);
      byId.set(p.id, missing);
    }
  const recipes: Recipe[] = list(doc.recipes).map((v, index) => {
    object(v);
    if (!text(v.inputItemId) || !text(v.outputItemId) || !text(v.machineId))
      throw new Error("가공 제작법을 확인해 주세요.");
    const valid =
      number(v.inputCount, 1, 10000) &&
      number(v.outputCount, 1, 10000) &&
      number(v.minutes, 1, 1e8);
    return {
      id: `import:${index}`,
      input: qid(v.inputItemId),
      output: qid(v.outputItemId),
      machine: v.machineId,
      machineName: text(v.machineName) ? v.machineName : "기계 이름 미확인",
      count: valid ? v.inputCount : 1,
      quantity: valid ? v.outputCount : 1,
      minutes: valid ? v.minutes : null,
      price: number(v.basePrice) ? v.basePrice : undefined,
      reason: text(v.unsupportedReason)
        ? v.unsupportedReason
        : !valid
          ? "가공 시간 또는 재료 수량이 없어요."
          : undefined,
    };
  });
  const aging: Aging[] = list(doc.agingRules).map((v) => {
    object(v);
    if (!text(v.itemId)) throw new Error("숙성 품목을 확인해 주세요.");
    const d = v.daysByQuality;
    const valid =
      Array.isArray(d) &&
      d.length === 4 &&
      d.every((n) => number(n, 0, 100000)) &&
      d[0] === 0 &&
      d.every((n, i) => i === 0 || n > d[i - 1]);
    return {
      item: qid(v.itemId),
      days: (valid ? d : [0, 0, 0, 0]) as [number, number, number, number],
      reason: valid ? undefined : "품질별 숙성 기간이 없어요.",
    };
  });
  // No fallback to vanilla recipes: runtime mods may change or remove any of them.
  const warnings: string[] = [];
  if (doc.machineData && !doc.recipes) {
    const tags = new Map<string, string[]>(
      list(doc.items).map((v) => [
        qid(v.itemId),
        list(v.contextTags).filter(text),
      ]),
    );
    const compiled = readMachineRules(doc.machineData, items, tags);
    recipes.push(
      ...compiled.recipes.map((r) => ({
        ...r,
        machineName: text(doc.machineNames?.[r.machine])
          ? doc.machineNames[r.machine]
          : r.machineName,
      })),
    );
    if (!doc.agingRules) aging.push(...compiled.aging);
    items.push(...compiled.generated);
  }
  if (!doc.recipes && !doc.machineData)
    warnings.push(
      "이 추출 파일에는 가공 제작법이 없어요. 가공 수익을 계산할 수 없어요.",
    );
  if (!doc.agingRules && !doc.machineData)
    warnings.push(
      "이 추출 파일에는 숙성 규칙이 없어요. 숙성 수익을 계산할 수 없어요.",
    );
  const uniqueAging = new Map<string, Aging>();
  for (const rule of aging) {
    const previous = uniqueAging.get(rule.item);
    if (!previous) uniqueAging.set(rule.item, rule);
    else if (
      JSON.stringify(previous.days) !== JSON.stringify(rule.days) ||
      previous.reason !== rule.reason
    )
      uniqueAging.set(rule.item, {
        ...rule,
        reason: "서로 다른 숙성 규칙이 있어요.",
      });
  }
  aging.splice(0, aging.length, ...uniqueAging.values());
  const inventory: Record<string, number> = {};
  const farmer = doc.farmer ? object(doc.farmer) : {};
  let farmState: Dataset["farmState"];
  if (doc.date) {
    const date = object(doc.date),
      seasons: Record<string, string> = {
        spring: "봄",
        summer: "여름",
        fall: "가을",
        winter: "겨울",
      };
    if (
      !number(date.year, 1, 10000) ||
      !Number.isInteger(date.year) ||
      !number(date.day, 1, 28) ||
      !Number.isInteger(date.day) ||
      !seasons[date.season] ||
      !number(farmer.money) ||
      !Array.isArray(farmer.professionIds) ||
      !farmer.professionIds.every((n: any) => Number.isInteger(n) && n >= 0)
    )
      throw new Error("추출 파일의 농장 상태를 확인해 주세요.");
    farmState = {
      year: date.year,
      day: date.day,
      season: seasons[date.season],
      money: farmer.money,
      professions: farmer.professionIds,
    };
  }
  const inventorySupported = Array.isArray(farmer.inventory);
  for (const v of list(farmer.inventory))
    if (text(v.itemId) && number(v.stack, 0, 1e6)) {
      let id = qid(v.itemId);
      if (
        text(v.preservedParentSheetIndex) &&
        v.preservedParentSheetIndex !== "-1"
      ) {
        const kind: Record<string, string> = {
          "348": "Wine",
          "350": "Juice",
          "344": "Jelly",
          "342": "Pickle",
        };
        if (kind[id]) id = qid(v.preservedParentSheetIndex) + ":" + kind[id];
      }
      inventory[id] = (inventory[id] ?? 0) + v.stack;
    }
  const machines: Record<string, number> = {};
  for (const v of list(doc.machines))
    if (text(v.itemId)) machines[v.itemId] = (machines[v.itemId] ?? 0) + 1;
  return {
    items,
    plants,
    recipes,
    aging,
    farmState,
    planted: doc.plots ? readSnapshotPlots(list(doc.plots)) : undefined,
    inventory: inventorySupported ? inventory : undefined,
    machines,
    farmId: doc.farmId,
    exportedAt: doc.exportedAt,
    warnings,
    mods: list(doc.mods)
      .map((m) => m.id)
      .filter(text),
  };
}
export type Tab = "crop" | "process" | "aging" | "all";
export interface Filters {
  growing?: string;
  growingPlace?: string;
  query: string;
  origin: string;
  owned: boolean;
  season: string;
  place: string;
  fertilizer: string;
  regrow: string;
  machine: string;
  material: string;
  product: string;
  start: string;
  target: string;
  method: string;
  metric: string;
}
export const defaultFilters = (): Filters => ({
  query: "",
  origin: "all",
  owned: false,
  season: "현재 계절",
  place: "노지",
  fertilizer: "0",
  regrow: "전체",
  machine: "전체",
  material: "전체",
  product: "전체",
  start: "0",
  target: "3",
  method: "전체",
  metric: "추가 수익",
});
export interface Result {
  plantingGroups?: Result[];
  key: string;
  item: Item;
  cells: Record<string, string | number | null>;
  perDay: number | null;
  reason?: string;
  ownedId: string;
}
export function sell(item: Item, farm: FarmSaveSummary, quality = 0) {
  if (item.price === null) return null;
  const qualityPercent = [100, 125, 150, 200][quality];
  const qualified = Math.floor((item.price * qualityPercent) / 100);
  const bonus =
    item.artisan && farm.professions.includes(4)
      ? 140
      : ["424", "426"].includes(item.id) && farm.professions.includes(0)
        ? 120
        : item.crop && farm.professions.includes(1)
          ? 110
          : 100;
  return Math.floor((qualified * bonus * (farm.margin * 100)) / 10000);
}
function growth(c: Plant, farm: FarmSaveSummary, fertilizer: string) {
  const speed = Number(fertilizer) + (farm.professions.includes(5) ? 0.1 : 0);
  let remove = Math.ceil(c.days * speed);
  if (!c.phases) return Math.max(1, c.days - remove);
  const phases = [...c.phases];
  for (let pass = 0; pass < 3 && remove > 0; pass++)
    for (let i = 0; i < phases.length && remove > 0; i++)
      if (phases[i] > (i === 0 ? 1 : 0)) {
        phases[i]--;
        remove--;
      }
  return phases.reduce((a, b) => a + b, 0);
}
export function results(
  data: Dataset,
  farm: FarmSaveSummary,
  tab: Tab,
  f: Filters,
): Result[] {
  const byId = new Map(data.items.map((i) => [i.id, i]));
  const rows: Result[] = [];
  const placeholder = (id: string): Item => ({
    id,
    name: "이름 미확인",
    price: null,
    category: "미확인",
    origin: "unknown",
  });
  if (tab === "crop" && f.growing !== "existing")
    for (const c of data.plants) {
      const season = f.season === "현재 계절" ? farm.season : f.season;
      if (f.place === "노지" && !c.seasons.includes(season)) continue;
      if (
        (f.regrow === "재수확" && !c.regrow) ||
        (f.regrow === "한 번 수확" && c.regrow)
      )
        continue;
      const day =
          f.place === "노지" ? (season === farm.season ? farm.day : 1) : 1,
        horizon = 28 - day;
      const days = growth(c, farm, f.fertilizer),
        count = Math.max(
          0,
          horizon < days
            ? 0
            : 1 + Math.floor((horizon - days) / (c.regrow || days)),
        );
      const item = byId.get(c.id) ?? placeholder(c.id),
        price = sell(item, farm);
      const seed = c.seed === null ? null : Math.floor(c.seed * farm.margin);
      const revenue = price === null ? null : count * c.yield * price;
      const net =
        seed === null || revenue === null
          ? null
          : revenue - seed * (c.regrow ? (count ? 1 : 0) : count);
      const reason =
        c.reason ??
        (!count
          ? "지금 심으면 선택한 기간 안에 수확할 수 없어요."
          : seed === null
            ? "씨앗 비용을 몰라 순수익만 계산하지 않았어요."
            : undefined);
      const daily = reason ? null : net! / Math.max(1, horizon);
      rows.push({
        key: c.seedId,
        item,
        ownedId: c.seedId,
        perDay: daily,
        reason,
        cells: {
          seed,
          planted: 1,
          unit: price,
          days,
          harvests: count,
          quantity: count * c.yield,
          seedCost: net === null || revenue === null ? null : revenue - net,
          sale: revenue,
          net: reason ? null : net,
          daily,
        },
      });
    }
  if (tab === "crop" && f.growing === "existing") {
    const groups = new Map<string, Result>();
    for (const plot of farm.planted ?? []) {
      if (
        f.growingPlace &&
        f.growingPlace !== "전체" &&
        plot.place !== f.growingPlace
      )
        continue;
      const item = byId.get(plot.itemId) ?? {
        ...placeholder(plot.itemId),
        name: "모드 작물 · 이름 미확인",
      };
      const plant =
        data.plants.find((p) => p.seedId === plot.seedId) ??
        data.plants.find((p) => p.id === plot.itemId);
      if (
        (f.regrow === "재수확" && !plant?.regrow) ||
        (f.regrow === "한 번 수확" && plant?.regrow)
      )
        continue;
      const remaining = daysToHarvest(plot),
        horizon = 28 - farm.day;
      const count =
        remaining === null || remaining > horizon
          ? 0
          : plant?.regrow
            ? 1 + Math.floor((horizon - remaining) / plant.regrow)
            : 1;
      const price = sell(item, farm),
        quantity = plant ? count * plant.yield : null;
      const reason = plot.dead
        ? "시든 작물이에요."
        : remaining === null
          ? "성장 상태를 확인할 수 없어요."
          : !plant
            ? "작물 정보가 필요해요. 모드 포함 정보를 업데이트해 주세요."
            : price === null
              ? "판매 가격이 없어요."
              : undefined;
      const sale =
        reason || quantity === null || price === null ? null : quantity * price;
      const key = [plot.itemId, plot.location, remaining, plot.dead].join(":");
      const group = groups.get(key);
      if (group) {
        group.cells.planted = Number(group.cells.planted) + 1;
        if (typeof group.cells.quantity === "number" && quantity !== null)
          group.cells.quantity += quantity;
        if (typeof group.cells.sale === "number" && sale !== null) {
          group.cells.sale += sale;
          group.cells.daily = Number(group.cells.sale) / Math.max(1, horizon);
          group.perDay = Number(group.cells.daily);
        }
      } else
        groups.set(key, {
          key,
          item,
          ownedId: item.id,
          reason,
          perDay: sale === null ? null : sale / Math.max(1, horizon),
          cells: {
            location: plot.place,
            planted: 1,
            nextDays: remaining,
            next:
              remaining === null
                ? null
                : remaining === 0
                  ? "지금 수확 가능"
                  : remaining <= horizon
                    ? `${farm.season} ${farm.day + remaining}일`
                    : `${remaining}일 후`,
            harvests: count,
            quantity,
            unit: price,
            sale,
            daily: sale === null ? null : sale / Math.max(1, horizon),
          },
        });
    }
    const crops = new Map<string, Result[]>();
    for (const group of groups.values()) {
      const sameCrop = crops.get(group.item.id) ?? [];
      sameCrop.push(group);
      crops.set(group.item.id, sameCrop);
    }
    for (const [id, parts] of crops) {
      const ordered = [...parts].sort(
        (a, b) =>
          Number(a.cells.nextDays ?? Infinity) -
          Number(b.cells.nextDays ?? Infinity),
      );
      const sum = (key: string) =>
        parts.every((p) => typeof p.cells[key] === "number")
          ? parts.reduce((total, p) => total + Number(p.cells[key]), 0)
          : null;
      const sale = sum("sale");
      const daily = sale === null ? null : sale / Math.max(1, 28 - farm.day);
      const reasons = [...new Set(parts.map((p) => p.reason).filter(Boolean))];
      rows.push({
        ...ordered[0],
        key: id,
        plantingGroups: ordered,
        reason: reasons.length
          ? `${parts.length > 1 ? "일부 작물: " : ""}${reasons.join(" ")}`
          : undefined,
        perDay: daily,
        cells: {
          ...ordered[0].cells,
          location: [...new Set(parts.map((p) => p.cells.location))].join(
            " · ",
          ),
          planted: sum("planted"),
          quantity: sum("quantity"),
          sale,
          daily,
          harvests: Math.max(
            ...parts.map((p) => Number(p.cells.harvests ?? 0)),
          ),
        },
      });
    }
  }
  const processing: Result[] = [];
  if (tab === "process" || tab === "all")
    for (const r of data.recipes) {
      const input = byId.get(r.input) ?? placeholder(r.input),
        output = byId.get(r.output) ?? placeholder(r.output);
      if (
        (f.machine !== "전체" && f.machine !== r.machine) ||
        (f.material !== "전체" && f.material !== input.category) ||
        (f.product !== "전체" && f.product !== output.category)
      )
        continue;
      const raw = sell(input, farm),
        unit = sell(
          r.price === undefined ? output : { ...output, price: r.price },
          farm,
        );
      const cost = raw === null ? null : raw * r.count,
        sale = unit === null ? null : unit * r.quantity;
      const reason =
        r.reason ??
        (cost === null || sale === null
          ? "원재료 또는 가공품 가격이 없어요."
          : !r.minutes
            ? "가공 시간이 없어요."
            : undefined);
      const days = r.minutes === null ? null : r.minutes / 1600,
        extra = reason ? null : sale! - cost!,
        daily = extra === null || !days ? null : extra / days;
      processing.push({
        key: r.id,
        item:
          r.count === 1
            ? input
            : { ...input, name: `${input.name} × ${r.count}` },
        ownedId: input.id,
        perDay: daily,
        reason,
        cells: {
          machine: r.machineName,
          product:
            r.quantity === 1 ? output.name : `${output.name} × ${r.quantity}`,
          input: cost,
          inputQuantity: r.count,
          quantity: r.quantity,
          unit,
          sale,
          days,
          extra,
          daily,
          method: r.machineName,
          net: extra,
        },
      });
    }
  if (tab === "process") rows.push(...processing);
  const start = Number(f.start),
    target = Number(f.target);
  if (tab === "aging")
    for (const a of data.aging) {
      if (target <= start) continue;
      const item = byId.get(a.item) ?? placeholder(a.item);
      if (f.product !== "전체" && f.product !== item.category) continue;
      const before = sell(item, farm, start),
        after = sell(item, farm, target),
        days = a.days[target] - a.days[start];
      const reason =
        a.reason ??
        (before === null || after === null
          ? "품질별 판매 가격이 없어요."
          : days <= 0
            ? "이 품질 조합의 숙성 기간이 없어요."
            : undefined);
      const extra = reason ? null : after! - before!,
        daily = extra === null ? null : extra / days;
      rows.push({
        key: a.item,
        item,
        ownedId: a.item,
        reason,
        perDay: daily,
        cells: {
          start: qualities[start],
          target: qualities[target],
          before,
          after,
          inputQuantity: 1,
          quantity: 1,
          unit: after,
          sale: after,
          days,
          extra,
          daily,
        },
      });
    }
  if (tab === "all") {
    const used = new Set<string>();
    for (const p of processing) {
      used.add(p.item.id);
      rows.push(p);
      const recipe = data.recipes.find((r) => r.id === p.key)!;
      const a = data.aging.find((a) => a.item === recipe.output);
      if (a) {
        const out = byId.get(a.item) ?? placeholder(a.item),
          after = sell(out, farm, 3);
        const reason = p.reason ?? a.reason;
        const days =
          typeof p.cells.days === "number" ? p.cells.days + a.days[3] : null;
        const extra =
          reason || after === null || p.cells.input === null
            ? null
            : after * recipe.quantity - Number(p.cells.input);
        rows.push({
          ...p,
          key: p.key + ":aged",
          reason,
          cells: {
            ...p.cells,
            method: `${recipe.machineName} → 숙성`,
            product: out.name + " · 이리듐",
            days,
            unit: after,
            sale: after === null ? null : after * recipe.quantity,
            net: extra,
            daily: extra === null || !days ? null : extra / days,
          },
          perDay: extra === null || !days ? null : extra / days,
        });
      }
    }
    for (const item of data.items.filter(
      (i) =>
        (f.metric === "지금 판매" || i.crop || used.has(i.id)) &&
        (f.material === "전체" || i.category === f.material),
    )) {
      const price = sell(item, farm);
      rows.push({
        key: item.id + ":raw",
        item,
        ownedId: item.id,
        perDay: null,
        cells: {
          method: "그대로 판매",
          product: item.name,
          days: 0,
          net: 0,
          inputQuantity: 1,
          quantity: 1,
          unit: price,
          sale: price,
          saleQuantity: data.inventory ? (data.inventory[item.id] ?? 0) : null,
          stock: data.inventory ? (data.inventory[item.id] ?? 0) : null,
          stockSale:
            price === null || !data.inventory
              ? null
              : price * (data.inventory[item.id] ?? 0),
          daily: null,
        },
        reason: price === null ? "판매 가격이 없어요." : undefined,
      });
    }
  }
  if (
    (tab === "process" && !data.recipes.length) ||
    (tab === "aging" && !data.aging.length)
  ) {
    for (const item of data.items.filter((i) =>
      tab === "aging" ? i.artisan : i.crop,
    ))
      rows.push({
        key: item.id,
        item,
        ownedId: item.id,
        perDay: null,
        reason:
          tab === "aging"
            ? "숙성 가능 여부와 기간 정보가 없어요."
            : "가공 제작법 정보가 없어요.",
        cells: {},
      });
  }
  if (tab === "all" && ["판매 금액", "지금 판매"].includes(f.metric))
    for (const row of rows) {
      row.cells.net = row.cells.sale;
      row.cells.daily =
        typeof row.cells.sale === "number" &&
        typeof row.cells.days === "number" &&
        row.cells.days > 0
          ? row.cells.sale / row.cells.days
          : null;
      row.perDay = typeof row.cells.daily === "number" ? row.cells.daily : null;
    }
  return rows.filter(
    (row) =>
      (tab !== "all" ||
        f.metric !== "지금 판매" ||
        row.cells.method === "그대로 판매") &&
      (f.origin === "all" || row.item.origin === f.origin) &&
      ((tab === "crop" && f.growing === "existing") ||
        !f.owned ||
        (data.inventory?.[row.ownedId] ?? 0) > 0) &&
      (tab !== "all" || f.method === "전체" || row.cells.method === f.method) &&
      (!f.query ||
        [row.item.name, ...Object.values(row.cells)]
          .join(" ")
          .toLocaleLowerCase()
          .includes(f.query.toLocaleLowerCase())),
  );
}
