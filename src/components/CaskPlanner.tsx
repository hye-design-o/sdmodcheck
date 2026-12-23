import { useMemo, useState } from "react";
import {
  defaultFilters,
  qualities,
  results,
  type Dataset,
} from "../core/efficiency";
import type { FarmSaveSummary } from "../core/farmSave";
import { allocateCasks } from "../core/caskPlan";
const fmt = (n: number) =>
  n.toLocaleString("ko-KR", { maximumFractionDigits: 2 });
export function CaskPlanner({
  data,
  farm,
  mode,
  hasModData,
}: {
  data: Dataset;
  farm: FarmSaveSummary;
  mode: "priority" | "allocation";
  hasModData: boolean;
}) {
  const [query, setQuery] = useState(""),
    [origin, setOrigin] = useState("all"),
    [start, setStart] = useState("0"),
    [target, setTarget] = useState("3"),
    [capacity, setCapacity] = useState("");
  const [sort, setSort] = useState("daily");
  const own = data.machines?.["(BC)163"] ?? farm.machines?.cask;
  const count = capacity === "" ? (own ?? 0) : Number(capacity);
  const rows = useMemo(
    () =>
      results(data, farm, "aging", {
        ...defaultFilters(),
        query,
        origin,
        start,
        target,
      }),
    [data, farm, query, origin, start, target],
  );
  const plan = useMemo(
    () => allocateCasks(rows, data.inventory, count),
    [rows, data.inventory, count],
  );
  const ordered = [...plan.assignments].sort(
    (a, b) => Number(b.row.cells[sort] ?? 0) - Number(a.row.cells[sort] ?? 0),
  );
  const unavailable = rows.filter((r) => r.reason);
  const names = plan.assignments
    .filter((a) => a.count > 0)
    .map((a) => `${a.row.item.name} ${a.count}개`)
    .join(", ");
  return (
    <section
      className="cask-planner"
      aria-label={mode === "priority" ? "숙성 우선순위" : "보유량별 배분"}
    >
      <p>
        {mode === "priority"
          ? "숙성통 한 칸을 얼마나 이득 있게 쓰는지 비교해요. 하루 추가 수익이 큰 품목부터 넣어 보세요."
          : "이번에 채울 숙성통 수를 정하면, 가방에 있는 품목을 하루 추가 수익이 큰 순서로 배분해요."}
      </p>
      <div className="calculator-filters">
        <label>
          품목 검색
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label>
          품목 출처
          <select value={origin} onChange={(e) => setOrigin(e.target.value)}>
            <option value="all">전체</option>
            <option value="base">기본 게임</option>
            <option value="mod">모드 추가</option>
            <option value="unknown">출처 미확인</option>
          </select>
        </label>
        <label>
          숙성 시작 품질
          <select value={start} onChange={(e) => setStart(e.target.value)}>
            {qualities.map((q, i) => (
              <option key={q} value={i}>
                {q}
              </option>
            ))}
          </select>
        </label>
        <label>
          숙성 목표 품질
          <select value={target} onChange={(e) => setTarget(e.target.value)}>
            {qualities.map((q, i) => (
              <option key={q} value={i}>
                {q}
              </option>
            ))}
          </select>
        </label>
        {mode === "priority" ? (
          <label>
            숙성 정렬 기준
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="daily">하루 추가 수익</option>
              <option value="extra">개당 추가 수익</option>
              <option value="after">숙성 후 판매가</option>
            </select>
          </label>
        ) : (
          <label>
            이번에 채울 숙성통
            <input
              type="number"
              min="0"
              step="1"
              value={capacity}
              placeholder={String(own ?? 0)}
              onChange={(e) => setCapacity(e.target.value)}
            />
          </label>
        )}
        <button
          onClick={() => {
            setQuery("");
            setOrigin("all");
            setStart("0");
            setTarget("3");
            setSort("daily");
          }}
        >
          조건 초기화
        </button>
      </div>
      <p className="calculator-result-count">
        {data.source === "folder"
          ? "연결한 모드 폴더 설정 미리보기 · 실제 게임 적용값은 게임 정보 연결로 확인해 주세요."
          : hasModData
            ? "불러온 모드 가격·숙성 규칙 반영"
            : "기본 게임 정보 기준 · 모드 품목은 상단의 ‘모드 포함 정보 업데이트’로 불러와 주세요."}
      </p>
      {Number(target) <= Number(start) ? (
        <p role="status">목표 품질을 시작 품질보다 높게 선택해 주세요.</p>
      ) : (
        <>
          {mode === "allocation" && (
            <div className="calculator-comparison-tips">
              <strong>
                {!data.inventory
                  ? "보유량이 필요해요"
                  : plan.filled
                    ? `이번에는 ${names}를 넣어 보세요.`
                    : "배분할 품목이 없어요"}
              </strong>
              <p>
                {data.inventory
                  ? `${plan.filled}개 배분 · 남는 자리 ${plan.remaining}개 · 각 품목의 숙성이 끝나면 총 ${fmt(plan.extra)}G 추가 수익`
                  : "보유량이 포함된 세이브나 추출 정보를 불러와 주세요."}
              </p>
              <small>
                농장주 가방 기준이에요. 상자 재고는 포함하지 않아요. 품질별
                수량은 구분되지 않아 모두 선택한 시작 품질로 가정해요.
              </small>
              <small>
                보유 숙성통 {own ?? "미확인"}개를 기본값으로 사용해요. 이미 사용
                중인 통은 제외하고 이번에 채울 수량을 입력해 주세요. 현재 필터에
                맞는 품목만 배분해요.
              </small>
            </div>
          )}
          <div
            className="calculator-table"
            role="region"
            aria-label="숙성 계획표"
            tabIndex={0}
          >
            <table>
              <thead>
                <tr>
                  {(mode === "priority"
                    ? [
                        "순위",
                        "아이템명",
                        "숙성 전 판매가",
                        "숙성 후 판매가",
                        "개당 추가 수익",
                        "소요 기간",
                        "통 한 칸당 하루 추가 수익",
                      ]
                    : [
                        "순위",
                        "아이템명",
                        "가방 보유량",
                        "이번에 넣을 수",
                        "남는 수량",
                        "숙성 후 추가 수익",
                        "소요 기간",
                      ]
                  ).map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(mode === "priority"
                  ? ordered
                  : plan.assignments.filter((a) => (a.stock ?? 0) > 0)
                ).map((a, index) => (
                  <tr key={a.row.key}>
                    <td>{index + 1}</td>
                    <th data-column="name" scope="row">
                      <span className="calculator-item">
                        {a.row.item.icon && (
                          <img
                            src={a.row.item.icon}
                            width="28"
                            height="28"
                            alt=""
                          />
                        )}
                        <span className="calculator-item-name">
                          {a.row.item.name}
                        </span>
                      </span>
                    </th>
                    {mode === "priority" ? (
                      <>
                        <td>{fmt(Number(a.row.cells.before))}G</td>
                        <td>{fmt(Number(a.row.cells.after))}G</td>
                        <td>+{fmt(Number(a.row.cells.extra))}G</td>
                        <td>{fmt(Number(a.row.cells.days))}일</td>
                        <td>+{fmt(a.row.perDay!)}G</td>
                      </>
                    ) : (
                      <>
                        <td>{a.stock}개</td>
                        <td>{a.count}개</td>
                        <td>{a.left}개</td>
                        <td>+{fmt(a.extra)}G</td>
                        <td>{fmt(Number(a.row.cells.days))}일</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!plan.assignments.length && <p>조건에 맞는 숙성 후보가 없어요.</p>}
          {unavailable.length > 0 && (
            <details>
              <summary>숙성 정보를 확인할 품목 {unavailable.length}종</summary>
              {unavailable.map((row) => (
                <p key={row.key}>
                  {row.item.name} · {row.reason}
                </p>
              ))}
            </details>
          )}
          <small>
            하루 추가 수익은 (숙성 후 가격 − 숙성 전 가격) ÷ 소요 일수예요.
            배분은 한 번 채울 때의 비교이고, 품목별 완료일은 달라요.
            재배·가공·기계 대기 시간은 포함하지 않아요.
          </small>
        </>
      )}
    </section>
  );
}
