import type { Item, Recipe, Aging } from "./efficiency";
const qid = (id: string) => id.replace(/^\(O\)/, "");
// Interpret only declarative rules; never execute game queries or mod methods.
export function readMachineRules(
  raw: unknown,
  items: Item[],
  tags: Map<string, string[]>,
) {
  const recipes: Recipe[] = [],
    aging: Aging[] = [],
    generated: Item[] = [];
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw new Error("기계 제작법 형식을 확인해 주세요.");
  const machines = Object.entries(raw);
  if (machines.length > 3000) throw new Error("기계 제작법이 너무 많아요.");
  let visited = 0,
    comparisons = 0;
  const field = (v: any, key: string) =>
    v?.[key] ?? v?.[key[0].toUpperCase() + key.slice(1)];
  const arr = (v: any) => (Array.isArray(v) ? v : []);
  const present = (v: any) => v !== undefined && v !== null && v !== "";
  const itemMap = new Map(items.map((i) => [i.id, i]));
  for (const [machine, m] of machines) {
    const matched = new Set<string>();
    for (const rule of arr(field(m, "outputRules"))) {
      const triggers = arr(field(rule, "triggers")),
        outputs = arr(field(rule, "outputItem"));
      for (const trigger of triggers) {
        if (++visited > 100000) throw new Error("기계 제작법이 너무 복잡해요.");
        const required = field(trigger, "requiredItemId"),
          requiredTags = arr(field(trigger, "requiredTags"));

        for (const input of items) {
          if (++comparisons > 5000000)
            throw new Error("기계 제작법이 너무 복잡해요.");
          if (required && qid(String(required)) !== input.id) continue;
          if (
            !requiredTags.every(
              (t) =>
                typeof t === "string" &&
                (t.startsWith("!")
                  ? !tags.get(input.id)?.includes(t.slice(1))
                  : tags.get(input.id)?.includes(t)),
            )
          )
            continue;
          if (matched.has(input.id)) continue;
          matched.add(input.id);
          const out = outputs[0];
          const method = field(out, "outputMethod");
          let reason =
            present(field(trigger, "condition")) ||
            present(field(out, "condition"))
              ? "게임 내 적용 조건을 확인해야 해요."
              : undefined;
          const triggerKind = field(trigger, "trigger");
          if (
            triggerKind !== undefined &&
            triggerKind !== 0 &&
            triggerKind !== "ItemPlacedInMachine"
          )
            reason = "재료를 넣는 방식의 제작법이 아니에요.";
          if (outputs.length !== 1)
            reason = "여러 가공 결과 중 하나가 선택돼요.";
          if (arr(field(m, "additionalConsumedItems")).length)
            reason = "추가 소모 재료의 비용이 필요해요.";
          if (
            arr(field(m, "readyTimeModifiers")).length ||
            field(m, "onlyCompleteOvernight") ||
            (present(field(m, "preventTimePass")) &&
              ![0, "None"].includes(field(m, "preventTimePass")) &&
              (!Array.isArray(field(m, "preventTimePass")) ||
                field(m, "preventTimePass").length > 0))
          )
            reason = "가공 시간에 추가 조건이 있어요.";
          if (
            method &&
            String(method).includes("StardewValley.Objects.Cask") &&
            String(method).includes("OutputCask")
          ) {
            const multiplier = Number(
              field(out, "customData")?.AgingMultiplier ??
                field(out, "customData")?.agingMultiplier,
            );
            const days: [number, number, number, number] =
              multiplier === 4
                ? [0, 3, 7, 14]
                : multiplier === 2
                  ? [0, 7, 14, 28]
                  : Math.abs(multiplier - 1.66) < 0.001
                    ? [0, 9, 17, 34]
                    : multiplier > 0
                      ? [
                          0,
                          Math.ceil(14 / multiplier),
                          Math.ceil(28 / multiplier),
                          Math.ceil(56 / multiplier),
                        ]
                      : [0, 0, 0, 0];
            aging.push({
              item: input.id,
              days,
              reason:
                reason ??
                (multiplier > 0 ? undefined : "숙성 속도 정보가 없어요."),
            });
            continue;
          }
          if (method) reason = "모드 전용 가공 방식은 계산할 수 없어요.";
          let outputId = String(field(out, "itemId") ?? "미확인"),
            output: Item | undefined;
          const flavor = outputId.match(
            /^FLAVORED_ITEM (Wine|Juice|Jelly|Pickle) DROP_IN_ID$/,
          );
          if (flavor) {
            const kind = flavor[1];
            const category: Record<string, string> = {
              Wine: "와인",
              Juice: "주스",
              Jelly: "젤리",
              Pickle: "피클",
            };
            outputId = input.id + ":" + kind;
            output = {
              id: outputId,
              name: input.name + " " + category[kind],
              price:
                input.price === null
                  ? null
                  : kind === "Wine"
                    ? input.price * 3
                    : kind === "Juice"
                      ? Math.floor(input.price * 2.25)
                      : input.price * 2 + 50,
              category: category[kind],
              artisan: true,
              origin: input.origin,
              icon: `${import.meta.env.BASE_URL}items/${kind === "Pickle" ? "Pickles" : kind}.png`,
            };
          } else output = itemMap.get(qid(outputId));
          if (!output) reason = reason ?? "가공품 정보가 없어요.";
          if (
            field(rule, "recalculateOnCollect") ||
            present(field(out, "randomItemId")) ||
            field(out, "maxItems") > 1
          )
            reason = "가공 완료 시 결과가 달라질 수 있어요.";
          let price = field(out, "copyPrice") ? input.price : output?.price;
          for (const modifier of arr(field(out, "priceModifiers"))) {
            const amount = field(modifier, "amount"),
              operation = field(modifier, "modification");
            if (
              present(field(modifier, "condition")) ||
              typeof amount !== "number" ||
              price == null
            ) {
              reason = "판매 가격에 추가 조건이 있어요.";
              break;
            }
            if (operation === "Multiply") price *= amount;
            else if (operation === "Add") price += amount;
            else if (operation === "Set") price = amount;
            else {
              reason = "판매 가격 계산 방식을 확인해야 해요.";
              break;
            }
          }
          if (
            arr(field(out, "qualityModifiers")).length ||
            field(out, "quality") > 0 ||
            field(out, "copyQuality")
          )
            reason = "가공품 품질 조건을 확인해야 해요.";
          const quantity = field(out, "minStack") ?? 1,
            maximum = field(out, "maxStack") ?? quantity;
          if (quantity !== maximum || arr(field(out, "stackModifiers")).length)
            reason = "가공 수량이 일정하지 않아요.";
          const days = field(rule, "daysUntilReady"),
            minutes = days > 0 ? days * 1600 : field(rule, "minutesUntilReady");
          if (!Number.isFinite(minutes) || minutes <= 0)
            reason = reason ?? "가공 시간 정보가 없어요.";
          if (output && flavor) {
            if (!generated.some((i) => i.id === output!.id))
              generated.push({
                ...output,
                price: price == null ? null : Math.floor(price),
              });
            // Flavor inherits a wine/juice/jelly/pickle cask rule after all rules are read.
          }
          if (
            !Number.isFinite(Number(field(trigger, "requiredCount") ?? 1)) ||
            Number(field(trigger, "requiredCount") ?? 1) < 1 ||
            !Number.isFinite(Number(quantity)) ||
            Number(quantity) < 1
          )
            reason = "제작 수량을 확인해야 해요.";
          recipes.push({
            id: `${machine}:${input.id}`,
            input: input.id,
            output: output?.id ?? outputId,
            machine,
            machineName:
              machine === "(BC)12"
                ? "술통"
                : machine === "(BC)15"
                  ? "절임통"
                  : "기계 이름 미확인",
            count: Number(field(trigger, "requiredCount") ?? 1),
            quantity: Number(quantity),
            minutes: Number.isFinite(minutes) && minutes > 0 ? minutes : null,
            price: price == null ? undefined : Math.floor(price),
            reason,
          });
        }
      }
    }
  }
  const wineRule = aging.find((a) => a.item === "348");
  if (wineRule)
    for (const item of generated.filter((i) => i.category === "와인"))
      aging.push({ ...wineRule, item: item.id });
  return { recipes, aging, generated };
}
