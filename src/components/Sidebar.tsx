import type { Session, FolderIndex } from "../core/model";
import { categories, type Category } from "../core/library";
import { GardenMark, Icon, type IconName } from "./Icon";
const nav = [
  ["모드 목록", "내 모드", "folder"],
  ["선행 모드", "선행 모드", "link"],
  ["오류 및 경고", "문제 확인", "alert"],
  ["리텍 기록", "리텍 기록", "history"],
  ["이미지 갤러리", "이미지 모아보기", "image"],
] as const;
const icons: Record<Category, IconName> = {
  건물: "home",
  가구: "furniture",
  "제작 기계": "machine",
  캐릭터: "person",
  "의상 · 헤어": "shirt",
  기타: "sprout",
};
export function Sidebar({
  session,
  hasFarm,
  folder,
  tab,
  onTab,
  onHome,
  category,
  onCategory,
  favoritesOnly,
  onFavorites,
  connecting,
  onConnect,
  onDisconnect,
  offlineReady,
  customCategories,
}: {
  session?: Session;
  hasFarm: boolean;
  folder?: FolderIndex;
  tab: string;
  onTab: (tab: string) => void;
  onHome: () => void;
  category: string;
  onCategory: (category: string) => void;
  favoritesOnly: boolean;
  onFavorites: () => void;
  connecting: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  offlineReady: boolean;
  customCategories: string[];
}) {
  if (!session && !hasFarm && tab !== "효율 계산기") return null;
  return (
    <aside className="sidebar" aria-label="탐색 메뉴">
      <button className="brand" type="button" aria-label="Mod Garden 초기 화면" onClick={onHome}>
        <GardenMark />
        <span>
          Mod
          <br />
          Garden<small>스타듀 모드 라이브러리</small>
        </span>
      </button>
      <nav className="side-nav" aria-label="라이브러리 탐색">
        {!session && <button onClick={() => onTab("모드 목록")} aria-current={tab === "모드 목록" ? "page" : undefined}><Icon name="folder" /><span>정보 연결</span></button>}
        {session && nav.map(([key, title, icon], i) => (
          <div className="nav-item" key={key}>
            <button
              disabled={!session}
              aria-label={key}
              aria-current={
                tab === key && !favoritesOnly && !category ? "page" : undefined
              }
              onClick={() => onTab(key)}
            >
              <Icon name={icon} />
              <span>{title}</span>
              {key === "모드 목록" && session && (
                <span className="nav-count">{session.mods.length}</span>
              )}
              {key === "오류 및 경고" && !!session?.issues.length && (
                <span className="notification-dot" />
              )}
            </button>
            {i === 0 && (
              <button
                disabled={!session}
                aria-current={favoritesOnly ? "page" : undefined}
                aria-label="즐겨찾기"
                onClick={onFavorites}
              >
                <Icon name="star" />
                <span>즐겨찾기</span>
              </button>
            )}
          </div>
        ))}
        {<button
          aria-label="효율 계산기"
          aria-current={tab === "효율 계산기" ? "page" : undefined}
          onClick={() => onTab("효율 계산기")}
        ><Icon name="sprout" /><span>효율 계산기</span></button>}
      </nav>
      {session && <div className="category-nav">
        <p className="nav-label">카테고리</p>
        {[...new Set([...categories, ...customCategories])].map((c) => (
          <button
            key={c}
            disabled={!session}
            aria-current={category === c ? "page" : undefined}
            aria-label={c}
            onClick={() => onCategory(category === c ? "" : c)}
          >
            <Icon name={icons[c as Category] ?? "folder"} />
            <span>{c}</span>
          </button>
        ))}
      </div>}
      <div className="sidebar-bottom">
        {session && <button
          className="folder-connect"
          disabled={!session || connecting}
          onClick={onConnect}
          aria-label={folder ? "Mods 폴더 다시 연결" : "Mods 폴더 연결"}
        >
          <Icon name="folder" />
          <span>
            <span className={"connection-dot " + (folder ? "connected" : "")} />
            {connecting
              ? "폴더 확인 중"
              : folder
                ? "Mods 폴더 연결됨"
                : "Mods 폴더 연결"}
          </span>
        </button>}
        {folder && (
          <div className="connection-actions">
            <small>{folder.mods.length}개 폴더 연결</small>
            <button onClick={onDisconnect}>연결 해제</button>
          </div>
        )}
        <small className="sidebar-footnote">
          <Icon name="sprout" size={14} />
          {offlineReady ? "오프라인 사용 가능" : "나만의 모드 정원"}
        </small>
      </div>
    </aside>
  );
}
