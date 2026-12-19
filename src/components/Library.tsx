import { useMemo, useState, useEffect } from "react";
import type { Session, FolderIndex, Metadata, Mod } from "../core/model";
import { normalize } from "../core/model";
import { modMatches } from "../core/search";
import {
  categoriesFor,
  coverFor,
  displayName,
  type Category,
} from "../core/library";
import { Icon, type IconName } from "./Icon";
import { AssetThumb } from "./AssetThumb";
import { label } from "../core/copy";
const categoryIcons: Record<Category, IconName> = {
  건물: "home",
  가구: "furniture",
  "제작 기계": "machine",
  캐릭터: "person",
  "의상 · 헤어": "shirt",
  기타: "sprout",
};
export function Library({
  session,
  folder,
  metadata,
  query,
  selected,
  onOpen,
  favoritesOnly,
  category,
}: {
  session: Session;
  folder?: FolderIndex;
  metadata: Record<string, Metadata>;
  query: string;
  selected?: string;
  onOpen: (key: string) => void;
  favoritesOnly: boolean;
  category: string;
}) {
  const [framework, setFramework] = useState("전체"),
    [view, setView] = useState<"grid" | "list">(folder ? "grid" : "list"),
    [sort, setSort] = useState("images"),
    [status, setStatus] = useState("전체"),
    [limit, setLimit] = useState(60),
    [imageOnly, setImageOnly] = useState(false);
  useEffect(() => {
    setView(folder ? "grid" : "list");
    if (!folder) setImageOnly(false);
  }, [!!folder]);
  useEffect(
    () => setLimit(60),
    [framework, status, query, category, favoritesOnly, imageOnly],
  );
  const folders = useMemo(() => {
    const result = new Map<string, FolderIndex["mods"][number] | undefined>();
    for (const m of folder?.mods ?? []) {
      const id = normalize(m.id);
      result.set(id, result.has(id) ? undefined : m);
    }
    return result;
  }, [folder]);
  const frameworkOf = (mod: Mod) => {
    const known = folders.get(normalize(mod.id ?? ""))?.framework;
    return known && known !== "미확인" && known !== "기타"
      ? known
      : mod.framework;
  };
  const filtered = session.mods
    .filter((m) => {
      const local = folders.get(normalize(m.id ?? ""));
      return (
        modMatches(m, query, session, metadata[m.key]) &&
        (!favoritesOnly || metadata[m.key]?.favorite) &&
        (!category ||
          (metadata[m.key]?.customCategory
            ? metadata[m.key].customCategory === category
            : categoriesFor(m, session, local).some((c) => c === category))) &&
        (!imageOnly || !!coverFor(local, metadata[m.key])) &&
        (framework === "전체" ||
          (framework === "기타"
            ? !["CP", "AT", "FS", "JA"].includes(frameworkOf(m))
            : frameworkOf(m) === framework)) &&
        (status === "전체" ||
          (status === "일반 모드" &&
            m.type === "DLL" &&
            m.status === "로드 성공") ||
          (status === "콘텐츠 팩" &&
            m.type === "팩" &&
            m.status === "로드 성공") ||
          (status === "로드 실패" && m.status === "로드 실패") ||
          (status === "업데이트" &&
            session.issues.some(
              (i) => i.severity === "업데이트" && i.affected.includes(m.key),
            )))
      );
    })
    .sort((a, b) => {
      if (sort === "images") {
        const diff =
          Number(
            !!coverFor(folders.get(normalize(b.id ?? "")), metadata[b.key]),
          ) -
          Number(
            !!coverFor(folders.get(normalize(a.id ?? "")), metadata[a.key]),
          );
        if (diff) return diff;
      }
      return (
        (sort === "reverse" ? -1 : 1) *
        displayName(a.name).localeCompare(displayName(b.name), "ko")
      );
    });
  const shown = filtered.slice(0, limit);
  return (
    <section className="library">
      <div className="library-bar">
        <div className="framework-tabs" aria-label="모드 방식">
          {["전체", "CP", "AT", "FS", "JA", "기타"].map((f) => (
            <button
              key={f}
              aria-pressed={framework === f}
              onClick={() => setFramework(f)}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="view-options">
          <label className="sr-only" htmlFor="sort">
            정렬
          </label>
          <select
            id="sort"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="images">이미지 우선</option>
            <option value="name">이름순</option>
            <option value="reverse">이름 역순</option>
          </select>
          <button
            aria-label="카드 보기"
            aria-pressed={view === "grid"}
            onClick={() => setView("grid")}
          >
            <Icon name="grid" size={20} />
          </button>
          <button
            aria-label="목록 보기"
            aria-pressed={view === "list"}
            onClick={() => setView("list")}
          >
            <Icon name="list" size={20} />
          </button>
        </div>
      </div>
      <div className="library-meta">
        <span>
          {filtered.length}개 모드{category && ` · ${category}`}
        </span>
        <div className="toolbar">
          <label className="image-only">
            <input
              type="checkbox"
              checked={imageOnly}
              onChange={(e) => setImageOnly(e.target.checked)}
            />
            이미지 있는 모드
          </label>
          <details className="status-filter">
            <summary>
              <Icon name="settings" size={16} />
              상태
            </summary>
            <div>
              {["전체", "일반 모드", "콘텐츠 팩", "로드 실패", "업데이트"].map(
                (f) => (
                  <button
                    key={f}
                    aria-pressed={status === f}
                    onClick={() => setStatus(f)}
                  >
                    {label(f)}{" "}
                    {f === "일반 모드"
                      ? session.parsedMods
                      : f === "콘텐츠 팩"
                        ? session.parsedPacks
                        : f === "로드 실패"
                          ? session.mods.filter((m) => m.status === "로드 실패")
                              .length
                          : f === "업데이트"
                            ? session.issues.filter(
                                (i) => i.severity === "업데이트",
                              ).length
                            : session.mods.length}
                  </button>
                ),
              )}
            </div>
          </details>
        </div>
      </div>
      {!filtered.length && (
        <div className="no-results">
          <Icon name={favoritesOnly ? "star" : "search"} size={36} />
          <h3>
            {favoritesOnly
              ? "아직 즐겨찾기가 없어요"
              : "조건에 맞는 모드가 없어요"}
          </h3>
          <p>
            {favoritesOnly
              ? "모드 상세의 별을 눌러 자주 찾는 모드를 모아 보세요."
              : "검색어나 필터를 바꿔 보세요."}
          </p>
          <button
            onClick={() => {
              setFramework("전체");
              setStatus("전체");
              setImageOnly(false);
            }}
          >
            필터 초기화
          </button>
        </div>
      )}
      <div className={view === "grid" ? "mod-grid" : "mod-list"}>
        {shown.map((m) => {
          const local = folders.get(normalize(m.id ?? "")),
            asset = coverFor(local, metadata[m.key]),
            cat = categoriesFor(m, session, local)[0];
          return (
            <article
              className={"mod-card " + (selected === m.key ? "selected" : "")}
              key={m.key}
            >
              <button
                className="mod-open"
                aria-label={m.name}
                onClick={() => onOpen(m.key)}
              >
                {(view === "grid" || !!asset) && (
                  <span className="mod-art">
                    <AssetThumb
                      asset={asset}
                      alt={displayName(m.name)}
                      icon={categoryIcons[cat]}
                    />
                    {metadata[m.key]?.favorite && (
                      <span className="card-star">
                        <Icon name="star" size={17} />
                      </span>
                    )}
                    {m.status === "로드 실패" && (
                      <span className="card-error">실행 실패</span>
                    )}
                  </span>
                )}
                <span className="mod-caption">
                  <strong>{displayName(m.name)}</strong>
                  <span className="mod-caption-bottom">
                    <span
                      className={
                        "framework-badge " + frameworkOf(m).toLowerCase()
                      }
                    >
                      {frameworkOf(m) === "미확인"
                        ? m.type === "DLL"
                          ? "일반 모드"
                          : "미확인"
                        : frameworkOf(m)}
                    </span>
                    {view === "list" && (
                      <>
                        <span>{m.version}</span>
                        <span className={m.status === "로드 실패" ? "bad" : ""}>
                          {session.snapshot ? "마지막 확인: " : ""}
                          {label(m.status)}
                        </span>
                      </>
                    )}
                  </span>
                </span>
              </button>
            </article>
          );
        })}
      </div>
      {limit < filtered.length && (
        <button className="load-more" onClick={() => setLimit((n) => n + 60)}>
          모드 더 보기 <Icon name="chevron" size={16} />
        </button>
      )}
    </section>
  );
}
