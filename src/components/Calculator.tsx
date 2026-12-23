import { readGameDataFiles } from "../core/gameDataImport";
import { useMemo, useRef, useState } from "react";
import { readFarmSave, type FarmSaveSummary } from "../core/farmSave";
import {
  baseDataset,
  defaultFilters,
  parseDataset,
  results,
  qualities,
  type Dataset,
  type Filters,
  type Tab,
} from "../core/efficiency";

import { CaskPlanner } from "./CaskPlanner";
import { salesPlan } from "../core/saleAdvice";

const tabs: [Tab, string][] = [
  ["crop", "작물"],
  ["process", "가공"],
  ["aging", "숙성"],
  ["all", "전체 비교"],
];
const columns: Record<Tab, [string, string][]> = {
  crop: [
    ["name", "작물명"],
    ["planted", "심을 수"],
    ["quantity", "예상 수확량"],
    ["unit", "개당 판매가"],
    ["sale", "예상 판매액"],
    ["net", "씨앗값을 뺀 수익"],
    ["daily", "하루 수익"],
    ["seed", "씨앗 가격"],
    ["days", "성장 기간"],
    ["harvests", "수확 횟수"],
  ],
  process: [
    ["name", "원재료"],
    ["inputQuantity", "투입 수"],
    ["quantity", "예상 생산량"],
    ["unit", "가공품 개당 판매가"],
    ["sale", "예상 판매액"],
    ["extra", "추가 수익"],
    ["daily", "하루 수익"],
    ["machine", "가공 기계"],
    ["product", "가공품"],
    ["input", "원재료 가격"],
    ["days", "소요 시간"],
  ],
  aging: [
    ["name", "아이템명"],
    ["inputQuantity", "숙성할 수"],
    ["quantity", "숙성 후 수량"],
    ["unit", "숙성 후 개당 판매가"],
    ["sale", "예상 판매액"],
    ["extra", "개당 추가 수익"],
    ["daily", "개당 하루 수익"],
    ["start", "시작 품질"],
    ["target", "목표 품질"],
    ["before", "숙성 전 개당 가격"],
    ["days", "소요 기간"],
  ],
  all: [
    ["name", "원재료"],
    ["inputQuantity", "비교 수량"],
    ["quantity", "최종 수량"],
    ["unit", "최종 개당 판매가"],
    ["sale", "예상 판매액"],
    ["net", "추가 수익"],
    ["daily", "하루 수익"],
    ["method", "판매 방식"],
    ["product", "최종 생산품"],
    ["days", "총 소요 시간"],
  ],
};
const fmt = (n: number) =>
  n.toLocaleString("ko-KR", { maximumFractionDigits: 2 });
function ComparisonTips({
  plan,
  data,
  farm,
  owned,
}: {
  plan: ReturnType<typeof salesPlan>;
  data: Dataset;
  farm: FarmSaveSummary;
  owned: boolean;
}) {
  const names = (items: { name: string }[]) =>
    items
      .slice(0, 4)
      .map((i) => i.name)
      .join(", ") + (items.length > 4 ? ` 외 ${items.length - 4}종` : "");
  const machines = [
    ...new Set(plan.process.map((r) => String(r.cells.machine))),
  ];
  const ancient = data.plants.find((p) => p.id === "454");
  const starfruit = data.plants.find((p) => p.id === "268");
  const casks = data.machines?.["(BC)163"] ?? farm.machines?.cask;
  return (
    <aside className="calculator-comparison-tips" aria-label="판매 팁">
      <strong>한정된 숙성통, 무엇부터 넣을까요?</strong>
      <small>
        {owned
          ? "농장주 가방에 있는 비교 품목"
          : "현재 비교 품목 전체 · 보유하지 않은 품목도 포함"}{" "}
        기준이에요.
      </small>
      <p>
        숙성통 자리가 부족하면{" "}
        <strong>숙성으로 늘어나는 금액 ÷ 걸리는 일수</strong>가 큰 품목부터 넣는
        게 유리해요. 이미 비싼 품목이라도 숙성 이득이 작거나 오래 걸리면 뒤로
        밀려요.
      </p>
      {plan.aging.length > 0 ? (
        <div>
          <strong>숙성통에 먼저 넣을 순서</strong>
          <ol>
            {plan.aging.slice(0, 3).map((row) => (
              <li key={row.key}>
                <strong>{row.item.name}</strong> · 통 1개당 하루 +
                {fmt(row.perDay!)}G{" "}
                <span>
                  ({fmt(Number(row.cells.before))}G →{" "}
                  {fmt(Number(row.cells.after))}G ·{" "}
                  {fmt(Number(row.cells.days))}일 뒤 +
                  {fmt(Number(row.cells.extra))}G)
                </span>
              </li>
            ))}
          </ol>
          {plan.aging.length > 3 && (
            <details>
              <summary>나머지 {plan.aging.length - 3}종 숙성 순위</summary>
              <ol start={4}>
                {plan.aging.slice(3).map((row) => (
                  <li key={row.key}>
                    <strong>{row.item.name}</strong> · 통 1개당 하루 +
                    {fmt(row.perDay!)}G ({fmt(Number(row.cells.before))}G →{" "}
                    {fmt(Number(row.cells.after))}G ·{" "}
                    {fmt(Number(row.cells.days))}일)
                  </li>
                ))}
              </ol>
            </details>
          )}
          <small>
            일반 → 이리듐 기준, 숙성으로 늘어나는 금액을 소요 일수로 나눈
            순서예요.
            {casks !== undefined && casks !== null
              ? ` 보유 숙성통은 ${fmt(casks)}개예요.`
              : ""}
            {casks === 0
              ? " 먼저 숙성통을 마련해야 해요."
              : " 빈자리가 생기면 앞순위 품목부터 넣어 보세요."}
          </small>
        </div>
      ) : (
        <p>
          <strong>숙성</strong> · 비교 중인 품목에 숙성 수익을 확인할 수 있는
          완제품이 없어요. 작물은 먼저 와인 등으로 가공해야 해요.
        </p>
      )}
      <details className="calculator-other-sales">
        <summary>가공·바로 판매 참고</summary>
        <p>
          <strong>바로 판매 후보</strong> ·{" "}
          {plan.direct.length
            ? `${names(plan.direct)}. 불러온 정보에서 가공·숙성으로 늘어나는 수익이 없어, 기다리지 않고 팔아도 좋아요.`
            : "추가 가공 없이 팔 후보는 없어요. 지금 골드가 필요하면 아래 숙성 우선순위가 낮은 품목부터 판매를 고려해 보세요."}
        </p>
        {machines.length > 0 && (
          <div>
            <strong>가공해서 판매</strong>
            <ul>
              {machines.map((machine) => (
                <li key={machine}>
                  <strong>{machine}</strong> ·{" "}
                  {names(
                    plan.process
                      .filter((r) => r.cells.machine === machine)
                      .map((r) => r.item),
                  )}
                </li>
              ))}
            </ul>
            <small>
              각 원재료는 1개당 하루 추가 수익이 가장 높은 기계로 묶었어요. 해당
              기계와 1회 투입 수량을 준비해 주세요.
            </small>
          </div>
        )}
      </details>
      {plan.later.length > 0 && (
        <p>
          <strong>숙성통이 부족하면 판매 후보</strong> ·{" "}
          {names(plan.later.map((r) => r.item))}. 숙성하면 더 벌지만 위 품목보다
          통 한 칸의 하루 수익이 낮아요. 앞순위 품목으로 통을 채웠고 지금 골드가
          필요하다면 그대로 팔아도 좋아요.
        </p>
      )}
      {plan.unknown.length > 0 && (
        <small>
          {names(plan.unknown)}은 가격이나 가공 정보가 부족해 판매 방법 판단에서
          제외했어요.
        </small>
      )}
      <details>
        <summary>고대 과일이 좋다는데, 왜 숙성 순위는 다를까요?</summary>
        <p>
          {ancient?.regrow && starfruit && !ancient.reason && !starfruit.reason
            ? `고대 과일은 처음 자란 뒤 ${ancient.regrow}일마다 다시 수확해요. 스타프루트는 다시 심어 기본 ${starfruit.days}일을 기다려야 해요. `
            : "반복 수확과 씨앗 비용은 재배 수익에 영향을 줘요. "}
          밭을 오래 운영할 때의 이득과 이미 만든 와인을 숙성할 때의 이득은
          달라요. 위 순위는 재배 시간·씨앗값·기계 대기 시간을 빼고, 수확한
          재료를 어떻게 팔지 비교한 결과예요.
        </p>
      </details>
    </aside>
  );
}
export function Calculator({
  farm,
  onFarm,
  mods = [],
  readModExports,
  folderData,
}: {
  folderData?: Dataset;
  farm?: FarmSaveSummary;
  onFarm: (farm: FarmSaveSummary | undefined) => void;
  mods?: string[];
  readModExports?: () => Promise<File[]>;
}) {
  const saveInput = useRef<HTMLInputElement>(null),
    dataInput = useRef<HTMLInputElement>(null);
  const [snapshot, setSnapshot] = useState<Dataset>();
  const [comparisonView, setComparisonView] = useState<
    "sales" | "priority" | "allocation"
  >("sales");
  const [tab, setTab] = useState<Tab>("crop");
  const [filters, setFilters] = useState<Record<Tab, Filters>>({
    crop: defaultFilters(),
    process: defaultFilters(),
    aging: defaultFilters(),
    all: { ...defaultFilters(), metric: "지금 판매" },
  });
  const [sorts, setSorts] = useState<
    Record<Tab, { key: string; asc: boolean }>
  >({
    crop: { key: "daily", asc: false },
    process: { key: "machine", asc: true },
    aging: { key: "daily", asc: false },
    all: { key: "net", asc: false },
  });
  const [showDataHelp, setShowDataHelp] = useState(false);
  const [count, setCount] = useState<string>("");
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [limit, setLimit] = useState(100);
  const base = useMemo(baseDataset, []);
  const data: Dataset = useMemo(() => {
    if (!snapshot)
      return { ...(folderData ?? base), inventory: farm?.inventory };
    if (!folderData) return snapshot;
    const knownMods = new Set(
      folderData.items
        .filter((item) => item.origin === "mod")
        .map((item) => item.id),
    );
    return {
      ...snapshot,
      items: snapshot.items.map((item) =>
        item.origin === "unknown" && knownMods.has(item.id)
          ? { ...item, origin: "mod" as const }
          : item,
      ),
      plants: snapshot.plants.map((plant) =>
        plant.origin === "unknown" && knownMods.has(plant.id)
          ? { ...plant, origin: "mod" as const }
          : plant,
      ),
    };
  }, [snapshot, folderData, base, farm?.inventory]);
  const f = filters[tab],
    sort = sorts[tab];
  const update = (key: keyof Filters, value: string | boolean) => {
    setFilters((prev) => ({ ...prev, [tab]: { ...prev[tab], [key]: value } }));
    if (key === "growing")
      setSorts((prev) => ({ ...prev, crop: { key: "daily", asc: false } }));
    if (key === "metric") {
      setSorts((prev) => ({
        ...prev,
        [tab]: { key: value === "지금 판매" ? "net" : "daily", asc: false },
      }));
      if (value === "지금 판매")
        setFilters((prev) => ({
          ...prev,
          [tab]: { ...prev[tab], method: "전체" },
        }));
    }
    setLimit(100);
  };
  const agingCount =
    count === ""
      ? (snapshot?.machines?.["(BC)163"] ?? farm?.machines?.cask ?? 0)
      : Number(count);
  const rows = useMemo(
    () =>
      (farm ? results(data, farm, tab, f) : []).map((row) =>
        tab === "aging"
          ? {
              ...row,
              cells: {
                ...row.cells,
                inputQuantity: agingCount,
                quantity: agingCount,
                sale:
                  typeof row.cells.after === "number" && !row.reason
                    ? row.cells.after * agingCount
                    : null,
              },
            }
          : row,
      ),
    [data, farm, tab, f, agingCount],
  );
  const plan = useMemo(
    () =>
      tab === "all" && farm
        ? salesPlan(data, farm, new Set(rows.map((row) => row.item.id)))
        : undefined,
    [data, farm, tab, rows],
  );
  const existing = tab === "crop" && f.growing === "existing";
  const nowSelling = tab === "all" && f.metric === "지금 판매";
  const visibleColumns: [string, string][] = existing
    ? [
        ["name", "작물명"],
        ["planted", "심어진 수"],
        ["quantity", "예상 수확량"],
        ["unit", "개당 판매가"],
        ["sale", "예상 판매액"],
        ["daily", "하루 판매액"],
        ["location", "재배 장소"],
        ["next", "다음 수확"],
        ["harvests", "최대 남은 수확 횟수"],
      ]
    : nowSelling
      ? [
          ["name", "아이템명"],
          ["stock", "보유량"],
          ["saleQuantity", "판매 수량"],
          ["net", "개당 판매가"],
          ["stockSale", "예상 판매액"],
        ]
      : columns[tab];
  const sorted = [...rows].sort((a, b) => {
    const value = (row: (typeof rows)[number]) =>
      sort.key === "name"
        ? row.item.name
        : sort.key === "next"
          ? row.cells.nextDays
          : sort.key === "total"
            ? typeof row.cells.extra === "number"
              ? row.cells.extra *
                (count === ""
                  ? (snapshot?.machines?.["(BC)163"] ??
                    farm?.machines?.cask ??
                    0)
                  : Number(count))
              : null
            : row.cells[sort.key];
    const av = value(a),
      bv = value(b);
    if (av == null && bv == null)
      return a.item.name.localeCompare(b.item.name, "ko");
    if (av == null) return 1;
    if (bv == null) return -1;
    const comparison =
      typeof av === "number" && typeof bv === "number"
        ? av - bv
        : String(av).localeCompare(String(bv), "ko");
    return (
      (sort.asc ? 1 : -1) * comparison ||
      (tab === "process" && sort.key === "machine"
        ? (b.perDay ?? -Infinity) - (a.perDay ?? -Infinity)
        : 0)
    );
  });
  async function loadSave(file?: File) {
    if (!file || busy) return;
    setBusy(true);
    setMessage("세이브를 확인하고 있어요.");
    try {
      const next = await readFarmSave(file, file.name);
      onFarm(next);
      setFilters((prev) => ({
        ...prev,
        crop: {
          ...prev.crop,
          growing: next.planted?.length ? "existing" : "new",
          growingPlace: "전체",
        },
      }));
      setSnapshot(undefined);
      setCount("");
      setMessage("농장 정보를 갱신했어요.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "세이브를 읽지 못했어요.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function loadData(file?: File, files: File[] = file ? [file] : []) {
    if (!file || !farm || busy) return;
    setBusy(true);
    setMessage("모드 포함 정보를 확인하고 있어요.");
    try {
      if (file.size > 64 * 1024 * 1024)
        throw new Error("추출 파일이 너무 커요.");
      const next =
        /^Data_/i.test(file.name) || files.length > 1
          ? await readGameDataFiles(files, farm)
          : parseDataset(await file.text());
      if (
        next.source !== "game-export" &&
        (!farm.farmId || next.farmId !== farm.farmId)
      )
        throw new Error(
          "연결한 농장과 다른 추출 파일이에요. 같은 농장에서 저장한 파일을 선택해 주세요.",
        );
      if (next.farmState || next.planted)
        onFarm({ ...farm, ...next.farmState, planted: next.planted });
      setSnapshot(next);
      setShowDataHelp(false);
      setCount("");
      setMessage("모드 포함 정보를 갱신했어요.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "추출 정보를 읽지 못했어요.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function refreshModData() {
    if (!farm || busy) return;
    setBusy(true);
    setMessage("모드 포함 정보를 확인하고 있어요.");
    try {
      const files = (await readModExports?.()) ?? [];
      const candidates: Array<{ file: File; data: Dataset }> = [];
      for (const file of files) {
        if (file.size > 64 * 1024 * 1024) continue;
        const data = parseDataset(await file.text());
        if (data.farmId === farm.farmId) candidates.push({ file, data });
      }
      candidates.sort(
        (a, b) =>
          Date.parse(b.data.exportedAt!) - Date.parse(a.data.exportedAt!),
      );
      if (candidates.length) {
        const next = candidates[0].data;
        if (next.farmState || next.planted)
          onFarm({ ...farm, ...next.farmState, planted: next.planted });
        setSnapshot(next);
        setCount("");
        setMessage("모드 포함 정보를 갱신했어요.");
      } else {
        setMessage(
          "모드 폴더 설정과 실제 게임 적용 정보는 다를 수 있어요. 게임 정보 연결 방법을 확인해 주세요.",
        );
        setShowDataHelp(true);
      }
    } catch {
      setMessage("게임 정보 연결 방법을 확인해 주세요.");
      setShowDataHelp(true);
    } finally {
      setBusy(false);
    }
  }
  const select = (
    key: keyof Filters,
    label: string,
    options: (string | string[])[],
  ) => (
    <label>
      {label}
      <select
        value={String(f[key] ?? (key === "growing" ? "new" : "전체"))}
        onChange={(e) => update(key, e.target.value)}
      >
        {options.map((o) => {
          const [value, title] = typeof o === "string" ? [o, o] : o;
          return (
            <option key={value} value={value}>
              {title}
            </option>
          );
        })}
      </select>
    </label>
  );
  const itemTypes = [...new Set(data.items.map((i) => i.category))];
  const machines = [
    ...new Map(data.recipes.map((r) => [r.machine, r.machineName])).entries(),
  ];
  const ownCasks = snapshot?.machines?.["(BC)163"] ?? farm?.machines?.cask ?? 0;
  const machineCount = count === "" ? ownCasks : Number(count);
  const jobs = farm
    ? [
        farm.professions.includes(0) && "목축업자",
        farm.professions.includes(1) && "경작인",
        farm.professions.includes(4) && "장인",
        farm.professions.includes(5) && "농업 전문가",
      ].filter(Boolean)
    : [];
  return (
    <main
      className="calculator-workspace"
      aria-label="효율 계산기"
      aria-busy={busy}
    >
      <input
        ref={saveInput}
        type="file"
        hidden
        aria-label="농장 세이브 파일"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          void loadSave(file);
        }}
      />
      <input
        ref={dataInput}
        type="file"
        accept=".json"
        hidden
        multiple
        aria-label="모드 포함 추출 파일"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          void loadData(files[0], files);
        }}
      />
      {showDataHelp && (
        <section
          className="panel calculator-data-help"
          role="region"
          aria-label="게임 정보 연결"
        >
          <h2>실제 게임 정보를 가져와요</h2>
          <p>
            연결한 모드 폴더는 목록·설정 확인에 사용해요. 아래 방법으로 게임에
            적용된 가격과 숙성 규칙을 가져올 수 있어요. 새 연동 모드를 설치할
            필요는 없어요.
          </p>
          <ol>
            <li>
              Content Patcher를 사용하는 게임에서 연결한 농장을 열어 주세요.
            </li>
            <li>
              SMAPI 콘솔에 아래 명령을 한 줄씩 입력해 주세요.
              <pre>
                patch export Data/Objects{"\n"}patch export Data/Machines{"\n"}
                patch export Data/Crops
              </pre>
            </li>
            <li>
              게임 설치 폴더의 <code>patch export</code>에서{" "}
              <code>Data_Objects.json</code>, <code>Data_Machines.json</code>,{" "}
              <code>Data_Crops.json</code>을 함께 선택해 주세요.
            </li>
          </ol>
          <p>
            작물 계산을 쓰지 않으면 Objects와 Machines 두 파일만 선택해도 돼요.
            가격을 코드로 바꾸거나 조건이 복잡한 모드는 계산하지 못할 수 있어요.
          </p>
          <button
            className="primary"
            onClick={() => dataInput.current?.click()}
          >
            게임 정보 파일 선택
          </button>
          <button onClick={() => setShowDataHelp(false)}>닫기</button>
        </section>
      )}
      {!farm ? (
        <section className="calculator-empty panel">
          <h2>농장을 불러와 주세요.</h2>
          <p>
            세이브 파일을 연결하면 내 농장 기준으로 수익을 비교할 수 있어요.
          </p>
          <button
            className="primary"
            disabled={busy}
            onClick={() => saveInput.current?.click()}
          >
            세이브파일 불러오기
          </button>
          <details>
            <summary>세이브 파일 위치</summary>
            <p>
              Saves의 캐릭터별 폴더에서 캐릭터이름_숫자 형태의 확장자 없는
              파일을 선택해 주세요. SaveGameInfo는 농장 전체 정보가 아니에요.
            </p>
          </details>
        </section>
      ) : (
        <>
          <section className="calculator-farm" aria-label="농장 정보">
            <div>
              <strong>{farm.name}</strong>
              <span>
                {farm.year}년 {farm.season} {farm.day}일
              </span>
              <span>{fmt(farm.money)}G</span>
            </div>
            <div className="calculator-actions">
              <button
                disabled={busy}
                onClick={() => saveInput.current?.click()}
              >
                농장 정보 갱신
              </button>
              <button disabled={busy} onClick={() => void refreshModData()}>
                모드 포함 정보 업데이트
              </button>
              <details className="calculator-more">
                <summary aria-label="농장 더보기">더보기</summary>
                <div>
                  <button
                    disabled={busy}
                    onClick={() => saveInput.current?.click()}
                  >
                    세이브 재연결
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => dataInput.current?.click()}
                  >
                    추출 파일 직접 선택
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => {
                      onFarm(undefined);
                      setSnapshot(undefined);
                      setMessage("");
                      setCount("");
                    }}
                  >
                    연결 해제
                  </button>
                  {snapshot && (
                    <button
                      onClick={() => {
                        setSnapshot(undefined);
                        setCount("");
                        setMessage(
                          folderData
                            ? "모드 폴더 미리보기로 전환했어요."
                            : "기본 게임 정보로 전환했어요.",
                        );
                      }}
                    >
                      {folderData
                        ? "모드 폴더 미리보기로 전환"
                        : "기본 게임 정보로 전환"}
                    </button>
                  )}
                </div>
              </details>
            </div>
            <small>
              {jobs.length ? jobs.join(" · ") : "농사 직업 없음"} · 수익 배율{" "}
              {farm.margin * 100}%
              {snapshot?.exportedAt
                ? ` · 모드 정보 ${new Date(snapshot.exportedAt).toLocaleString("ko-KR")}`
                : " · 마지막 저장 기준"}
            </small>
          </section>
          <div
            className="framework-tabs calculator-tabs"
            role="tablist"
            aria-label="효율 비교"
          >
            {tabs.map(([key, label]) => (
              <button
                key={key}
                id={"calc-tab-" + key}
                role="tab"
                aria-selected={tab === key}
                aria-controls="calculator-results"
                tabIndex={tab === key ? 0 : -1}
                onClick={() => {
                  setTab(key);
                  setLimit(100);
                }}
                onKeyDown={(e) => {
                  if (
                    ["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)
                  ) {
                    e.preventDefault();
                    const index =
                      e.key === "Home"
                        ? 0
                        : e.key === "End"
                          ? 3
                          : (tabs.findIndex(([k]) => k === tab) +
                              (e.key === "ArrowRight" ? 1 : 3)) %
                            4;
                    setTab(tabs[index][0]);
                    setLimit(100);
                    document
                      .getElementById("calc-tab-" + tabs[index][0])
                      ?.focus();
                  }
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <section
            role="tabpanel"
            id="calculator-results"
            aria-labelledby={"calc-tab-" + tab}
          >
            {tab === "all" && (
              <div
                className="framework-tabs calculator-tabs"
                role="group"
                aria-label="전체 비교 보기"
              >
                {(
                  [
                    ["sales", "판매 비교"],
                    ["priority", "숙성 우선순위"],
                    ["allocation", "보유량별 배분"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    aria-pressed={comparisonView === key}
                    onClick={() => setComparisonView(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {tab === "all" && comparisonView !== "sales" && (
              <CaskPlanner
                data={data}
                farm={farm}
                mode={comparisonView}
                hasModData={!!snapshot}
              />
            )}
            <div hidden={tab === "all" && comparisonView !== "sales"}>
              {tab !== "crop" && (
                <div className="calculator-machine-counts">
                  <small>
                    보유 기계 · 절임통{" "}
                    {snapshot?.machines?.["(BC)15"] ??
                      farm.machines?.jar ??
                      "미확인"}
                    개 · 술통{" "}
                    {snapshot?.machines?.["(BC)12"] ??
                      farm.machines?.keg ??
                      "미확인"}
                    개 · 숙성통 {ownCasks}개
                    {snapshot?.machines &&
                      Object.entries(snapshot.machines)
                        .filter(
                          ([id]) =>
                            !["(BC)12", "(BC)15", "(BC)163"].includes(id),
                        )
                        .map(
                          ([id, n]) =>
                            ` · ${data.recipes.find((r) => r.machine === id)?.machineName ?? id} ${n}개`,
                        )
                        .join("")}
                  </small>
                  {tab === "aging" && (
                    <label>
                      사용할 숙성통
                      <input
                        type="number"
                        min="0"
                        max="100000"
                        step="1"
                        value={count}
                        placeholder={String(ownCasks)}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (
                            v === "" ||
                            (/^\d+$/.test(v) && Number(v) <= 100000)
                          )
                            setCount(v);
                        }}
                      />
                      개
                    </label>
                  )}
                </div>
              )}
              <div className="calculator-filters">
                <label className="calculator-search">
                  아이템명 검색
                  <input
                    type="search"
                    value={f.query}
                    placeholder="아이템명 검색"
                    onChange={(e) => update("query", e.target.value)}
                  />
                </label>
                {select("origin", "출처", [
                  ["all", "전체"],
                  ["base", "기본 게임"],
                  ["mod", "모드 추가"],
                  ["unknown", "출처 미확인"],
                ])}
                {tab === "crop" && (
                  <>
                    {select("growing", "재배 상태", [
                      ["existing", "이미 키우는 작물"],
                      ["new", "새로 심기"],
                    ])}
                    {existing &&
                      select("growingPlace", "재배 장소", [
                        "전체",
                        "노지",
                        "온실",
                        "진저섬",
                        "실내",
                        "미확인",
                      ])}
                    {!existing && (
                      <>
                        {select("season", "계절", [
                          "현재 계절",
                          "봄",
                          "여름",
                          "가을",
                          "겨울",
                        ])}
                        {select("place", "재배 장소", [
                          "노지",
                          "온실",
                          "진저섬",
                        ])}
                        {select("fertilizer", "비료", [
                          ["0", "없음"],
                          ["0.1", "성장 촉진제"],
                          ["0.25", "디럭스 성장 촉진제"],
                          ["0.33", "하이퍼 성장 촉진제"],
                        ])}
                      </>
                    )}
                    {select("regrow", "재수확", [
                      "전체",
                      "재수확",
                      "한 번 수확",
                    ])}
                  </>
                )}
                {tab === "process" && (
                  <>
                    {select("machine", "가공 기계", [
                      ["전체", "전체"],
                      ...machines,
                    ])}
                    {select("material", "원재료 종류", ["전체", ...itemTypes])}
                    {select("product", "가공품 종류", [
                      "전체",
                      ...new Set(
                        data.recipes.map(
                          (r) =>
                            data.items.find((i) => i.id === r.output)
                              ?.category ?? "미확인",
                        ),
                      ),
                    ])}
                  </>
                )}
                {tab === "aging" && (
                  <>
                    {select("product", "품목 종류", [
                      "전체",
                      ...new Set(
                        data.aging.map(
                          (a) =>
                            data.items.find((i) => i.id === a.item)?.category ??
                            "미확인",
                        ),
                      ),
                    ])}
                    {select(
                      "start",
                      "시작 품질",
                      qualities.map((q, i) => [String(i), q]),
                    )}
                    {select(
                      "target",
                      "목표 품질",
                      qualities.map((q, i) => [String(i), q]),
                    )}
                  </>
                )}
                {tab === "all" && (
                  <>
                    {select("material", "원재료", ["전체", ...itemTypes])}
                    {!nowSelling &&
                      select("method", "가공 방식", [
                        "전체",
                        "그대로 판매",
                        ...new Set(
                          data.recipes.flatMap((r) => [
                            r.machineName,
                            `${r.machineName} → 숙성`,
                          ]),
                        ),
                      ])}
                    {select("metric", "수익 기준", [
                      ["지금 판매", "지금 판매"],
                      ["추가 수익", "가공 추가 수익"],
                      ["판매 금액", "가공 후 판매 금액"],
                    ])}
                  </>
                )}
                <label className="calculator-owned">
                  <input
                    type="checkbox"
                    checked={!existing && f.owned}
                    disabled={existing || !data.inventory}
                    onChange={(e) => update("owned", e.target.checked)}
                  />
                  보유 아이템만
                  {!data.inventory && <small>보유 정보 없음</small>}
                </label>
                <button
                  onClick={() => {
                    setFilters((prev) => ({
                      ...prev,
                      [tab]: {
                        ...defaultFilters(),
                        ...(tab === "all"
                          ? { metric: "지금 판매" }
                          : tab === "crop"
                            ? {
                                growing: farm?.planted?.length
                                  ? "existing"
                                  : "new",
                                growingPlace: "전체",
                              }
                            : {}),
                      },
                    }));
                    setSorts((prev) => ({
                      ...prev,
                      [tab]: {
                        key:
                          tab === "process"
                            ? "machine"
                            : tab === "all"
                              ? "net"
                              : "daily",
                        asc: tab === "process",
                      },
                    }));
                    setLimit(100);
                  }}
                >
                  필터 초기화
                </button>
              </div>
              {data.warnings.map((w) => (
                <p className="calculator-warning" key={w}>
                  {w}
                </p>
              ))}
              {!snapshot && !folderData && mods.length > 0 && (
                <p className="calculator-warning">
                  기본 게임 정보로 계산 중이에요. 모드 값을 반영하려면 ‘모드
                  포함 정보 업데이트’에서 추출 파일을 불러와 주세요.
                </p>
              )}
              {tab === "all" && rows.length > 0 && plan && (
                <ComparisonTips
                  plan={plan}
                  data={data}
                  farm={farm}
                  owned={f.owned}
                />
              )}
              <p className="calculator-result-count">
                {existing
                  ? `${rows.length}종 · 심어진 작물 ${rows.reduce((sum, row) => sum + Number(row.cells.planted ?? 0), 0)}개 · ${rows.some((row) => row.cells.sale === null) ? "계산 가능한 작물의 판매액" : "예상 판매액"} ${fmt(rows.reduce((sum, row) => sum + Number(row.cells.sale ?? 0), 0))}G`
                  : `${rows.length}개 품목`}
                {tab === "crop" &&
                  (existing
                    ? " · 이번 계절 28일까지 · 같은 작물 합산 · 일반 품질 판매액"
                    : ` · ${f.place === "노지" ? "선택 계절 28일까지" : "오늘부터 28일간"} · 밭 한 칸 기준`)}
                {tab === "process" && " · 기계 1회 가공 기준"}
                {tab === "aging" &&
                  " · 사용할 숙성통을 한 번 채웠을 때의 판매액"}
                {tab === "all" &&
                  (nowSelling
                    ? " · 일반 품질 기준 · 지금 판매할 금액순"
                    : " · 보유한 원재료부터 비교 · 재배 시간 제외")}
                {!existing && f.owned && " · 농장주 가방 기준"}
              </p>
              {tab === "aging" && Number(f.target) <= Number(f.start) && (
                <p role="status">
                  목표 품질을 시작 품질보다 높게 선택해 주세요.
                </p>
              )}
              <div
                className="calculator-table"
                tabIndex={0}
                role="region"
                aria-label="작물 수익 비교표"
              >
                <table>
                  <thead>
                    <tr>
                      {visibleColumns.map(([key, title]) => (
                        <th
                          key={key}
                          data-column={key}
                          scope="col"
                          aria-sort={
                            sort.key === key
                              ? sort.asc
                                ? "ascending"
                                : "descending"
                              : "none"
                          }
                        >
                          <button
                            onClick={() =>
                              setSorts((prev) => ({
                                ...prev,
                                [tab]: {
                                  key,
                                  asc: sort.key === key ? !sort.asc : true,
                                },
                              }))
                            }
                          >
                            {tab === "all" &&
                            key === "net" &&
                            f.metric === "판매 금액"
                              ? "판매 금액"
                              : title}
                            <span className="sort-indicator" aria-hidden="true">
                              {sort.key === key
                                ? sort.asc
                                  ? " ↑"
                                  : " ↓"
                                : " ↕"}
                            </span>
                          </button>
                        </th>
                      ))}
                      {tab === "aging" && (
                        <th
                          scope="col"
                          data-column="total"
                          aria-sort={
                            sort.key === "total"
                              ? sort.asc
                                ? "ascending"
                                : "descending"
                              : "none"
                          }
                        >
                          <button
                            onClick={() =>
                              setSorts((prev) => ({
                                ...prev,
                                [tab]: {
                                  key: "total",
                                  asc: sort.key === "total" ? !sort.asc : false,
                                },
                              }))
                            }
                          >
                            {machineCount}개 전체 추가 수익
                            <span className="sort-indicator" aria-hidden="true">
                              {sort.key === "total"
                                ? sort.asc
                                  ? " ↑"
                                  : " ↓"
                                : " ↕"}
                            </span>
                          </button>
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {sorted.slice(0, limit).map((row) => (
                      <tr key={row.key}>
                        {visibleColumns.map(([key]) => {
                          let value =
                            key === "name" ? row.item.name : row.cells[key];
                          if (
                            tab === "all" &&
                            f.metric === "판매 금액" &&
                            key === "net"
                          )
                            value = row.cells.sale;
                          return key === "name" ? (
                            <th scope="row" key={key} data-column={key}>
                              <span className="calculator-item">
                                {row.item.icon && (
                                  <img
                                    src={row.item.icon}
                                    alt=""
                                    width="28"
                                    height="28"
                                    loading="lazy"
                                    onError={(e) => {
                                      e.currentTarget.style.visibility =
                                        "hidden";
                                    }}
                                  />
                                )}
                                <span className="calculator-item-name">
                                  {row.item.name}
                                </span>
                              </span>
                              {row.reason && (
                                <small className="calculator-unavailable">
                                  {tab === "crop"
                                    ? "재배 수익 참고"
                                    : "계산 불가"}{" "}
                                  · {row.reason}
                                </small>
                              )}
                            </th>
                          ) : (
                            <td key={key} data-column={key}>
                              {value == null
                                ? "—"
                                : typeof value === "number"
                                  ? `${fmt(value)}${key === "days" ? "일" : key === "harvests" ? "회" : ["stock", "planted", "quantity", "inputQuantity", "saleQuantity"].includes(key) ? "개" : "G"}`
                                  : value}
                              {key === "next" &&
                                row.plantingGroups &&
                                row.plantingGroups.length > 1 && (
                                  <details className="calculator-harvest-details">
                                    <summary>수확 일정</summary>
                                    {row.plantingGroups.map((part) => (
                                      <p key={part.key}>
                                        {part.cells.location} ·{" "}
                                        {fmt(Number(part.cells.planted))}개 ·{" "}
                                        {part.cells.next ?? "수확일 미확인"}
                                        <br />
                                        {part.reason ??
                                          `남은 수확 ${part.cells.harvests}회 · 예상 수확량 ${part.cells.quantity}개`}
                                      </p>
                                    ))}
                                  </details>
                                )}
                              {key === "sale" &&
                                typeof value === "number" &&
                                typeof row.cells.quantity === "number" &&
                                typeof row.cells.unit === "number" && (
                                  <small className="calculator-income-note">
                                    {fmt(row.cells.quantity)}개 ×{" "}
                                    {fmt(row.cells.unit)}G
                                  </small>
                                )}
                              {tab === "crop" &&
                                key === "net" &&
                                typeof value === "number" &&
                                typeof row.cells.sale === "number" &&
                                typeof row.cells.seedCost === "number" && (
                                  <small className="calculator-income-note">
                                    판매액 {fmt(row.cells.sale)}G − 씨앗값{" "}
                                    {fmt(row.cells.seedCost)}G
                                  </small>
                                )}
                            </td>
                          );
                        })}
                        {tab === "aging" && (
                          <td data-column="total">
                            {typeof row.cells.extra === "number"
                              ? `${fmt(row.cells.extra * machineCount)}G`
                              : "—"}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!rows.length && (
                <p role="status">
                  조건에 맞는 품목이 없어요. 필터를 바꿔 주세요.
                </p>
              )}
              {rows.length > limit && (
                <button onClick={() => setLimit((v) => v + 100)}>
                  100개 더 보기
                </button>
              )}
            </div>
          </section>
          <details className="calculator-rules">
            <summary>계산 기준</summary>
            <p>
              이미 키우는 작물은 세이브의 심어진 수와 남은 성장 단계를 읽어요.
              재수확 대기일을 반영하고 이번 계절 말까지 즉시 수확하며 매일 물을
              준다고 가정해요. 저장된 성장 기간에 비료 효과가 반영되어 있으므로
              다시 단축하지 않아요. 예상 판매액은 일반 품질 기준이며 이미 지출한
              씨앗 비용을 빼지 않아요. 모드 작물의 가격·재수확 정보는 추출
              데이터가 필요해요.
            </p>
            <p>
              ‘지금 판매’에서는 작물과 가공품의 개당 판매가를 비교해요. ‘보유
              아이템만’을 켜면 가방에 있는 품목만 볼 수 있어요. 보유량 기준
              판매액은 일반 품질로 환산한 비교 금액이며 실제 품질별 판매액과
              다를 수 있어요.
            </p>
            <p>
              재배는 일반 품질·매일 물주기 기준이에요. 노지는 선택한 계절의 남은
              기간, 온실·진저섬은 오늘부터 28일을 비교해요. 비료 구매 비용과
              확률 추가 수확은 제외해요.
            </p>
            <p>
              가공의 하루 수익은 기계 한 개를 연속 사용했을 때의 추가
              수익이에요. 밤 시간의 가공 속도를 포함해 하루 1,600분으로
              환산해요. 기계 제작비와 재료 대기 시간은 제외해요.
            </p>
            <p>
              전체 비교는 이미 가진 원재료에서 시작해요. 순수익은 원재료를 바로
              팔 때보다 늘어나는 금액이고, 바로 판매하는 경우 추가 수익은
              0이에요. 소요 시간이 0인 판매는 하루 수익을 표시하지 않아요.
            </p>
            <p>
              숙성 전체 수익은 선택한 품목으로 모든 숙성통을 한 번 채운
              경우예요. 품목별 대안이므로 행을 합산하지 않아요. 숙성통은
              지하실에서 사용할 수 있어요. 보유 수량이 실제 사용 가능한 수량과
              다르면 직접 입력해 주세요.
            </p>
            <p>
              보유 아이템은 농장주 가방 기준이며 상자와 동료 가방은 포함하지
              않아요. 세이브 갱신 시 이전 추출 정보는 해제돼요. 새 추출 파일을
              불러와 최신 모드 값을 적용해 주세요.
            </p>
            <p>
              모드 파일만으로는 게임에 적용된 조건과 제작법을 알 수 없어요.
              ‘모드 포함 정보 업데이트’는 추출 모드가 저장한
              modgarden-farm.json을 읽어요. 누락되거나 조건을 해석할 수 없는
              항목은 계산하지 않아요.
            </p>
            <a
              href="https://stardewvalleywiki.com/Crops"
              target="_blank"
              rel="noreferrer"
            >
              작물 정보
            </a>
            {" · "}
            <a
              href="https://stardewvalleywiki.com/Cask"
              target="_blank"
              rel="noreferrer"
            >
              숙성 정보
            </a>
          </details>
        </>
      )}
      {message && (
        <p role="status" className="calculator-status">
          {message}
        </p>
      )}
    </main>
  );
}
