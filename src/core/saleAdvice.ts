import { defaultFilters, results, type Dataset } from "./efficiency";
import type { FarmSaveSummary } from "./farmSave";

export interface SaleOption {
  method: string;
  product: string;
  input: number;
  sale: number;
  extra: number;
  days: number;
  daily: number;
}
export interface SaleAdvice {
  price: number | null;
  stock?: number;
  fastest?: SaleOption;
  largest?: SaleOption;
}

// Compare the same ingredient, normalized by input quantity, independent of table sort.
export function saleAdvice(data: Dataset, farm: FarmSaveSummary) {
  const advice = new Map<string, SaleAdvice>();
  for (const row of results(data, farm, "all", {
    ...defaultFilters(),
    metric: "지금 판매",
  })) {
    advice.set(row.item.id, {
      price: typeof row.cells.unit === "number" ? row.cells.unit : null,
      stock: data.inventory?.[row.item.id],
    });
  }
  function add(id: string, option: SaleOption) {
    const entry = advice.get(id);
    if (
      !entry ||
      entry.price === null ||
      option.extra <= 0 ||
      option.days <= 0 ||
      option.input <= 0
    )
      return;
    if (!entry.fastest || option.daily > entry.fastest.daily)
      entry.fastest = option;
    if (
      !entry.largest ||
      option.extra / option.input > entry.largest.extra / entry.largest.input
    )
      entry.largest = option;
  }
  for (const row of results(data, farm, "all", {
    ...defaultFilters(),
    metric: "추가 수익",
  })) {
    const {
      inputQuantity: input,
      sale,
      net: extra,
      days,
      method,
      product,
    } = row.cells;
    if (
      row.reason ||
      typeof input !== "number" ||
      typeof sale !== "number" ||
      typeof extra !== "number" ||
      typeof days !== "number"
    )
      continue;
    add(row.item.id, {
      method: String(method),
      product: String(product),
      input,
      sale,
      extra,
      days,
      daily: extra / days / input,
    });
  }
  // Already-made wine and cheese can go directly into a cask.
  for (const row of results(data, farm, "aging", defaultFilters())) {
    const { after: sale, extra, days } = row.cells;
    if (
      row.reason ||
      typeof sale !== "number" ||
      typeof extra !== "number" ||
      typeof days !== "number"
    )
      continue;
    add(row.item.id, {
      method: "숙성통",
      product: `${row.item.name} · 이리듐`,
      input: 1,
      sale,
      extra,
      days,
      daily: extra / days,
    });
  }
  return advice;
}

/** Separate finished goods and processing so crop growth never becomes cask priority. */
export function salesPlan(
  data: Dataset,
  farm: FarmSaveSummary,
  itemIds: Set<string>,
) {
  const filters = defaultFilters();
  const processing = results(data, farm, "process", filters).filter((r) =>
    itemIds.has(r.item.id),
  );
  const agingRows = results(data, farm, "aging", filters).filter((r) =>
    itemIds.has(r.item.id),
  );
  const positive = (r: import("./efficiency").Result) =>
    !r.reason &&
    typeof r.cells.extra === "number" &&
    r.cells.extra > 0 &&
    typeof r.perDay === "number" &&
    r.perDay > 0;
  const process = new Map<string, import("./efficiency").Result>();
  for (const row of processing.filter(positive)) {
    const prior = process.get(row.item.id);
    if (
      !prior ||
      row.perDay! / Number(row.cells.inputQuantity) >
        prior.perDay! / Number(prior.cells.inputQuantity)
    )
      process.set(row.item.id, row);
  }
  const aging = agingRows
    .filter(positive)
    .sort(
      (a, b) =>
        b.perDay! - a.perDay! || a.item.name.localeCompare(b.item.name, "ko"),
    );
  const agingIds = new Set(aging.map((r) => r.item.id));
  const invalid = new Set(
    [...processing, ...agingRows].filter((r) => r.reason).map((r) => r.item.id),
  );
  const direct = [],
    unknown = [];
  for (const item of data.items.filter((i) => itemIds.has(i.id))) {
    const hasRule =
      data.recipes.some((r) => r.input === item.id) ||
      data.aging.some((r) => r.item === item.id);
    if (
      item.price === null ||
      invalid.has(item.id) ||
      (item.origin !== "base" && !hasRule)
    ) {
      unknown.push(item);
    } else if (!process.has(item.id) && !agingIds.has(item.id))
      direct.push(item);
  }
  const later = aging
    .slice(3)
    .filter((r) => r.perDay! < aging[2].perDay! && !process.has(r.item.id));
  return {
    direct,
    unknown,
    process: [...process.values()].sort(
      (a, b) =>
        b.perDay! / Number(b.cells.inputQuantity) -
        a.perDay! / Number(a.cells.inputQuantity),
    ),
    aging,
    later,
  };
}
