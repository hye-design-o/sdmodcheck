import type { FarmSaveSummary } from "./farmSave";

export interface Crop {
  name: string;
  seasons: string[];
  days: number;
  regrow: number;
  price: number;
  seed: number | null;
  yield: number;
  fruit: boolean;
  note?: string;
  brew?: "beer" | "ale";
}
const crop = (
  name: string,
  seasons: string,
  days: number,
  price: number,
  seed: number | null,
  regrow = 0,
  yieldCount = 1,
  fruit = false,
  note?: string,
  brew?: Crop["brew"],
): Crop => ({
  name,
  seasons: seasons.split("/"),
  days,
  price,
  seed,
  regrow,
  yield: yieldCount,
  fruit,
  note,
  brew,
});
export const crops: Crop[] = [
  crop("파스닙", "봄", 4, 35, 20),
  crop("감자", "봄", 6, 80, 50),
  crop("콜리플라워", "봄", 12, 175, 80),
  crop("완두콩", "봄", 10, 40, 60, 3),
  crop("케일", "봄", 6, 110, 70),
  crop("마늘", "봄", 4, 60, 40, 0, 1, false, "2년차부터 피에르 상점"),
  crop("딸기", "봄", 8, 120, 100, 4, 1, true, "달걀 축제에서 씨앗 구매"),
  crop("당근", "봄", 3, 35, null, 0, 1, false, "씨앗을 직접 구해야 해요"),
  crop("블루베리", "여름", 13, 50, 80, 4, 3, true),
  crop("멜론", "여름", 12, 250, 80, 0, 1, true),
  crop(
    "스타프루트",
    "여름",
    13,
    750,
    400,
    0,
    1,
    true,
    "오아시스에서 씨앗 구매",
  ),
  crop("고추", "여름", 5, 40, 40, 3, 1, true),
  crop("토마토", "여름", 11, 60, 50, 4),
  crop("무", "여름", 6, 90, 40),
  crop("홉", "여름", 11, 25, 60, 1, 1, false, undefined, "ale"),
  crop("밀", "여름/가을", 4, 25, 10, 0, 1, false, undefined, "beer"),
  crop("옥수수", "여름/가을", 14, 50, 150, 4),
  crop("여름호박", "여름", 6, 45, null, 3, 1, false, "씨앗을 직접 구해야 해요"),
  crop("호박", "가을", 13, 320, 100),
  crop("크랜베리", "가을", 7, 75, 240, 5, 2, true),
  crop("가지", "가을", 5, 60, 20, 5),
  crop("청경채", "가을", 4, 80, 50),
  crop("참마", "가을", 10, 160, 60),
  crop("포도", "가을", 10, 80, 60, 3, 1, true),
  crop("아마란스", "가을", 7, 150, 70),
  crop("아티초크", "가을", 8, 160, 30, 0, 1, false, "2년차부터 피에르 상점"),
  crop("사탕무", "가을", 6, 100, 20, 0, 1, false, "오아시스에서 씨앗 구매"),
  crop("브로콜리", "가을", 8, 70, null, 4, 1, false, "씨앗을 직접 구해야 해요"),
  crop(
    "파우더멜론",
    "겨울",
    7,
    60,
    null,
    0,
    1,
    true,
    "씨앗을 직접 구해야 해요",
  ),
  crop(
    "고대 과일",
    "봄/여름/가을",
    28,
    550,
    null,
    7,
    1,
    true,
    "고대 씨앗이 필요해요",
  ),
];
export function rawPrice(c: Crop, farm: FarmSaveSummary) {
  return Math.floor(
    (c.price *
      (farm.professions.includes(1) ? 110 : 100) *
      (farm.margin * 100)) /
      10000,
  );
}
export function harvest(c: Crop, farm: FarmSaveSummary) {
  const growth =
    c.days - (farm.professions.includes(5) ? Math.ceil(c.days * 0.1) : 0);
  const dates: number[] = [];
  if (c.seasons.includes(farm.season))
    for (let day = farm.day + growth; day <= 28; day += c.regrow || growth)
      dates.push(day);
  const quantity = dates.length * c.yield;
  const seedCost =
    c.seed === null
      ? null
      : Math.floor(c.seed * farm.margin) *
        (c.regrow ? (dates.length ? 1 : 0) : dates.length);
  const revenue = quantity * rawPrice(c, farm);
  return {
    dates,
    quantity,
    seedCost,
    revenue,
    net: seedCost === null ? null : revenue - seedCost,
  };
}
export function process(
  c: Crop,
  farm: FarmSaveSummary,
  machine: "jar" | "keg",
) {
  const artisan = farm.professions.includes(4) ? 140 : 100;
  const base =
    machine === "jar"
      ? c.price * 2 + 50
      : c.brew === "beer"
        ? 200
        : c.brew === "ale"
          ? 300
          : Math.floor(c.price * (c.fruit ? 3 : 2.25));
  const minutes =
    machine === "jar"
      ? 4000
      : c.brew === "beer"
        ? 1750
        : c.brew === "ale"
          ? 2250
          : c.fruit
            ? 10000
            : 6000;
  const price = Math.floor((base * artisan * (farm.margin * 100)) / 10000);
  const name =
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
  const agingDays =
    machine === "jar"
      ? 0
      : c.brew === "beer"
        ? 28
        : c.brew === "ale"
          ? 34
          : c.fruit
            ? 56
            : 0;
  const agedPrice = Math.floor(
    (base * 2 * artisan * (farm.margin * 100)) / 10000,
  );
  return {
    name,
    price,
    minutes,
    extra: price - rawPrice(c, farm),
    perDay: ((price - rawPrice(c, farm)) * 1600) / minutes,
    agingDays,
    agedPrice,
    agingPerDay: agingDays ? (agedPrice - price) / agingDays : 0,
  };
}
