import { Sidebar } from "./components/Sidebar";
import { Library } from "./components/Library";
import { Icon, GardenMark } from "./components/Icon";
import { displayName, type Category } from "./core/library";
import { RuntimeIssue } from "./components/RuntimeIssue";
import { Usage } from "./components/Usage";
import { label, prerequisiteCopy, issueTitle, imageHint } from "./core/copy";
import { useEffect, useRef, useState } from "react";
import {
  type Session,
  type Mod,
  type FolderIndex,
  type Metadata,
  normalize,
} from "./core/model";
import {
  mergeDependencies,
  impact,
  groupFor,
  prerequisiteState,
  catalog,
} from "./core/dependencies";
import { matches, modMatches, targetLabel } from "./core/search";
import { indexFiles, walkDirectory } from "./core/folders";
import { readMetadata, saveMetadata, blank, safeUrl } from "./core/storage";
import { Images } from "./components/Images";
const tabs = [
  "모드 목록",
  "선행 모드",
  "리텍 기록",
  "이미지 갤러리",
  "오류 및 경고",
] as const;
export default function App() {
  const [session, setSession] = useState<Session>(),
    [folder, setFolder] = useState<FolderIndex>(),
    [tab, setTab] = useState<(typeof tabs)[number]>("모드 목록"),
    [query, setQuery] = useState(""),
    [selected, setSelected] = useState<string>(),
    [filter, setFilter] = useState("전체"),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [connecting, setConnecting] = useState(false),
    [metadata, setMetadata] = useState<Record<string, Metadata>>({}),
    [draft, setDraft] = useState<Metadata>({ ...blank }),
    [dirty, setDirty] = useState(false),
    [limit, setLimit] = useState(100),
    [mode, setMode] = useState("선행별"),
    [galleryFilter, setGalleryFilter] = useState("전체"),
    [assetCategory, setAssetCategory] = useState("전체"),
    [resolution, setResolution] = useState("");
  const [detailTab, setDetailTab] = useState<"개요" | "사용법" | "메모">(
    "개요",
  );
  const [category, setCategory] = useState<Category | "">("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  useEffect(() => setDetailTab("개요"), [selected]);
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        document.getElementById("search")?.focus();
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  useEffect(() => {
    if (
      !/불러왔어요|저장했어요|복사했어요|연결했어요|즐겨찾기에 추가|즐겨찾기에서 뺐/.test(
        message,
      )
    )
      return;
    const timer = setTimeout(() => setMessage(""), 6000);
    return () => clearTimeout(timer);
  }, [message]);
  const [baseline, setBaseline] = useState<Session>();
  const [offlineReady, setOfflineReady] = useState(false);
  useEffect(() => {
    const ready = () => setOfflineReady(true);
    window.addEventListener("offline-ready", ready);
    return () => window.removeEventListener("offline-ready", ready);
  }, []);
  useEffect(() => {
    if (!selected) return;
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || window.innerWidth >= 1280 || !detailRef.current)
        return;
      const items = Array.from(
        detailRef.current.querySelectorAll<HTMLElement>(
          "button,input,textarea,select,a[href],summary",
        ),
      ).filter((el) => el.getClientRects().length > 0);
      const first = items[0],
        last = items.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", trap);
    return () => document.removeEventListener("keydown", trap);
  }, [selected]);
  const logInput = useRef<HTMLInputElement>(null),
    folderInput = useRef<HTMLInputElement>(null),
    worker = useRef<Worker>(),
    abort = useRef<AbortController>(),
    generation = useRef(0),
    logGeneration = useRef(0),
    opener = useRef<HTMLElement | null>(null),
    detailRef = useRef<HTMLElement>(null),
    metaReady = useRef(false);
  const selectedMod = session?.mods.find((m) => m.key === selected);
  const deps = session ? mergeDependencies(session, folder) : [];
  const nameOf = (id: string) =>
    session?.mods.find(
      (m) => m.key === normalize(id) || normalize(m.id ?? "") === normalize(id),
    )?.name ??
    folder?.mods.find((m) => normalize(m.id) === normalize(id))?.name ??
    catalog[normalize(id)]?.name ??
    id;
  function disconnect() {
    generation.current++;
    abort.current?.abort();
    setFolder(undefined);
    setConnecting(false);
  }
  useEffect(
    () => () => {
      worker.current?.terminate();
      abort.current?.abort();
    },
    [],
  );
  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", before);
    return () => window.removeEventListener("beforeunload", before);
  }, [dirty]);
  useEffect(() => {
    setLimit(100);
  }, [query, filter, tab]);
  useEffect(() => {
    if (!session) return;
    let active = true;
    metaReady.current = false;
    Promise.all(
      session.mods
        .filter((m) => m.id)
        .map(async (m) => [m.key, await readMetadata(m.id!)] as const),
    )
      .then((items) => {
        if (active) {
          setMetadata(Object.fromEntries(items));
          metaReady.current = true;
        }
      })
      .catch(() => {
        if (active)
          setMessage(
            "저장한 메모를 불러오지 못했어요. 페이지를 새로고침해 주세요.",
          );
      });
    return () => {
      active = false;
    };
  }, [session?.id]);
  useEffect(() => {
    setDraft(selected ? (metadata[selected] ?? { ...blank }) : { ...blank });
    setDirty(false);
  }, [selected]);
  useEffect(() => {
    if (selected && !dirty) setDraft(metadata[selected] ?? { ...blank });
  }, [metadata, selected, dirty]);
  function leaveDraft() {
    return (
      !dirty ||
      window.confirm("저장하지 않은 메모가 있어요. 저장하지 않고 나갈까요?")
    );
  }
  function openMod(key: string) {
    if (!leaveDraft()) return;
    opener.current = document.activeElement as HTMLElement;
    setSelected(key);
    setTimeout(() => detailRef.current?.focus(), 0);
  }
  function closeDetail() {
    if (!leaveDraft()) return;
    setSelected(undefined);
    setDirty(false);
    opener.current?.focus();
  }
  async function loadLog(file: File) {
    if (!leaveDraft()) return;
    const ticket = ++logGeneration.current;
    worker.current?.terminate();
    setBusy(true);
    setMessage("로그 분석 중…");
    try {
      const raw = await file.text();
      if (ticket !== logGeneration.current) return;
      const w = new Worker(new URL("./core/parse.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.current = w;
      w.onmessage = (e) => {
        if (ticket !== logGeneration.current) return;
        setBusy(false);
        w.terminate();
        if (e.data.error) {
          setMessage(e.data.error + " 이전 로그는 그대로 볼 수 있어요.");
          return;
        }
        const next = e.data.session as Session;
        if (baseline) {
          const failed = baseline.issues.filter((i) => i.missingId);
          const outcomes = failed.map((i) => {
            const keys = [
              i.missingId!,
              ...impact(i.missingId!, baseline.dependencies).direct,
              ...impact(i.missingId!, baseline.dependencies).indirect,
            ];
            if (
              next.fingerprint === baseline.fingerprint ||
              next.loggedAt === baseline.loggedAt ||
              !next.loggedAt ||
              next.partial
            )
              return "정보 없음";
            if (
              next.issues.some(
                (n) => normalize(n.missingId ?? "") === normalize(i.missingId!),
              )
            )
              return "미해결";
            const loaded = keys.filter((k) =>
              next.mods.some(
                (m) =>
                  normalize(m.id ?? "") === normalize(k) &&
                  m.status === "로드 성공",
              ),
            ).length;
            return loaded === keys.length
              ? "해결 확인"
              : loaded
                ? "일부 해결"
                : "정보 없음";
          });
          setResolution(
            outcomes
              .map((o, i) => `${failed[i].missingId}: ${o}`)
              .join(" · ") || "이전 로그에는 누락된 선행 모드가 없어요.",
          );
        }
        disconnect();
        setSelected(undefined);
        setDirty(false);
        setSession(next);
        setMetadata({});
        setTab("모드 목록");
        setCategory("");
        setFavoritesOnly(false);
        setFilter("전체");
        setMessage("로그를 불러왔어요.");
      };
      w.onerror = () => {
        setBusy(false);
        setMessage(
          "로그를 읽지 못했어요. 다시 불러와 주세요. 이전 로그는 그대로 볼 수 있어요.",
        );
        w.terminate();
      };
      w.postMessage({ raw, name: file.name });
    } catch (e) {
      setBusy(false);
      setMessage("파일을 열 수 없어요. 로그 파일을 다시 선택해 주세요.");
    }
  }
  async function connect(files?: FileList) {
    const ticket = ++generation.current;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    try {
      let entries;
      if (files) {
        setConnecting(true);
        entries = Array.from(files).map((file) => ({
          file,
          path: file.webkitRelativePath || file.name,
        }));
      } else if ("showDirectoryPicker" in window) {
        const handle = await (window as any).showDirectoryPicker({
          mode: "read",
        });
        setConnecting(true);
        entries = await walkDirectory(
          handle,
          controller.signal,
          handle.name + "/",
        );
      } else {
        folderInput.current?.click();
        return;
      }
      const indexed = await indexFiles(entries, controller.signal);
      if (ticket !== generation.current) return;
      indexed.mode = files ? "fallback" : "picker";
      setFolder(indexed);
      setMessage(`모드 폴더 ${indexed.mods.length}개를 연결했어요.`);
    } catch (e) {
      if ((e as DOMException).name !== "AbortError")
        setMessage("폴더를 열 수 없어요. 다시 연결하고 접근을 허용해 주세요.");
    } finally {
      if (ticket === generation.current) setConnecting(false);
    }
  }
  async function persist(value = draft) {
    if (!selectedMod?.id) return;
    setDraft(value);
    setDirty(true);
    try {
      await saveMetadata(selectedMod.id, value);
      setMetadata((prev) => ({ ...prev, [selectedMod.key]: value }));
      setDirty(false);
      setMessage("저장했어요.");
    } catch (e) {
      setMessage(
        e instanceof Error && e.message.startsWith("출처")
          ? e.message
          : "저장하지 못했어요. 작성한 내용은 그대로 있으니 저장 버튼을 다시 눌러 주세요.",
      );
    }
  }
  async function toggleFavorite() {
    if (!selectedMod?.id) return;
    const key = selectedMod.key;
    const favorite = !(metadata[key]?.favorite ?? false);
    try {
      const stored = metadata[key] ?? (await readMetadata(selectedMod.id));
      const value = { ...stored, favorite };
      await saveMetadata(selectedMod.id, value);
      setMetadata((prev) => ({ ...prev, [key]: value }));
      setDraft((prev) => ({ ...prev, favorite }));
      setMessage(favorite ? "즐겨찾기에 추가했어요." : "즐겨찾기에서 뺐어요.");
    } catch {
      setMessage("즐겨찾기를 저장하지 못했어요. 다시 시도해 주세요.");
    }
  }
  const evidence = (numbers: number[]) => (
    <details>
      <summary>로그 원문 보기 ({new Set(numbers).size}줄)</summary>
      <pre>
        {[...new Set(numbers)]
          .sort((a, b) => a - b)
          .map((n) => `${n}: ${session?.lines[n - 1]}`)
          .join("\n")}
      </pre>
    </details>
  );
  const copy = (s: string) =>
    navigator.clipboard
      .writeText(s)
      .then(() => setMessage("복사했어요."))
      .catch(() =>
        setMessage("복사하지 못했어요. 텍스트를 직접 선택해 복사해 주세요."),
      );
  const modButton = (id: string) => (
    <button
      className="text-button"
      onClick={() => {
        const m = session?.mods.find(
          (m) =>
            m.key === normalize(id) || normalize(m.id ?? "") === normalize(id),
        );
        if (m) openMod(m.key);
        else setMessage(id + " · 이 로그에는 자세한 정보가 없어요.");
      }}
    >
      {nameOf(id)}
    </button>
  );
  const localMatches = selectedMod?.id
    ? (folder?.mods.filter(
        (m) => normalize(m.id) === normalize(selectedMod.id!),
      ) ?? [])
    : [];
  const [chosenRoot, setChosenRoot] = useState("");
  useEffect(() => setChosenRoot(""), [selected, folder]);
  const local =
    localMatches.length === 1
      ? localMatches[0]
      : localMatches.find((m) => m.root === chosenRoot);
  return (
    <div className={"app " + (selected ? "has-detail" : "")}>
      <Sidebar
        session={session}
        folder={folder}
        tab={tab}
        category={category}
        favoritesOnly={favoritesOnly}
        onTab={(t) => {
          setTab(t as typeof tab);
          setCategory("");
          setFavoritesOnly(false);
        }}
        onCategory={(c) => {
          setCategory(c);
          setFavoritesOnly(false);
          setTab("모드 목록");
        }}
        onFavorites={() => {
          setFavoritesOnly(true);
          setCategory("");
          setTab("모드 목록");
        }}
        connecting={connecting}
        onConnect={() => void connect()}
        onDisconnect={disconnect}
        offlineReady={offlineReady}
      />
      <div className="main-shell">
        <header className="page-header">
          <div>
            <p className="eyebrow">나만의 모드 정원</p>
            <h1>
              {!session
                ? "스타듀 모드 라이브러리"
                : favoritesOnly
                  ? "즐겨찾기"
                  : category ||
                    (
                      {
                        "모드 목록": "내 모드",
                        "오류 및 경고": "문제 확인",
                      } as Record<string, string>
                    )[tab] ||
                    tab}
              {session &&
                tab === "모드 목록" &&
                !category &&
                !favoritesOnly && (
                  <span className="heading-count">{session.mods.length}</span>
                )}
            </h1>
          </div>
          <button
            className="log-button"
            disabled={busy}
            onClick={() => logInput.current?.click()}
          >
            <Icon name={session ? "refresh" : "upload"} size={19} />
            {session ? "로그 교체" : "SMAPI 로그 불러오기"}
          </button>
        </header>
        <input
          ref={logInput}
          type="file"
          accept=".txt,.log,text/plain"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void loadLog(f);
            e.target.value = "";
          }}
        />
        <input
          ref={folderInput}
          type="file"
          hidden
          {...({ webkitdirectory: "", directory: "" } as any)}
          multiple
          onChange={(e) => {
            if (e.target.files?.length) void connect(e.target.files);
            e.target.value = "";
          }}
        />
        <div
          role="status"
          className={"status " + (message || busy || connecting ? "show" : "")}
        >
          {busy ? "분석 중… " : ""}
          {connecting ? "모드 폴더 확인 중… " : ""}
          {message}
        </div>
        {resolution && <p className="notice">새 로그 확인: {resolution}</p>}
        {!session ? (
          <main
            className="empty"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files[0];
              if (f) void loadLog(f);
            }}
          >
            <div className="welcome-mark">
              <GardenMark />
            </div>
            <p className="eyebrow">WELCOME TO MOD GARDEN</p>
            <h2>
              내 농장을 꾸민 모드들,
              <br />
              한곳에서 찾아보세요.
            </h2>
            <p>SMAPI 로그를 여기에 놓거나 위 버튼으로 불러와 주세요.</p>
            <p>
              모드 목록과 오류를 확인할 수 있어요. 이미지는 Mods 폴더를 연결하면
              볼 수 있어요.
            </p>
            <small>
              파일은 외부로 전송되지 않아요. 메모는 이 브라우저에 저장돼요.
            </small>
          </main>
        ) : (
          <>
            <details className="session">
              <summary>
                <Icon name="folder" size={15} />
                <strong>{session.name}</strong>
                <span>로그 정보</span>
                <Icon name="chevron" size={14} />
              </summary>
              <div className="session-content">
                <span>
                  게임 {session.gameVersion ?? "정보 없음"} · SMAPI{" "}
                  {session.smapiVersion ?? "정보 없음"}
                </span>
                <small>
                  기록: {session.loggedAt ?? "정보 없음"} · 가져옴:{" "}
                  {new Date(session.importedAt).toLocaleString("ko-KR")}
                </small>
                {session.partial && (
                  <p className="notice">
                    로그에서 일부 정보만 확인했어요. 일반 모드{" "}
                    {session.declaredMods !== undefined
                      ? `${session.declaredMods}개 중 `
                      : ""}
                    {session.parsedMods}개, 콘텐츠 팩{" "}
                    {session.declaredPacks !== undefined
                      ? `${session.declaredPacks}개 중 `
                      : ""}
                    {session.parsedPacks}개를 읽었어요.
                    {(session.declaredMods === undefined ||
                      session.declaredPacks === undefined) &&
                      " 전체 모드 수는 로그에 없어요."}
                  </p>
                )}
              </div>
            </details>
            <div className="toolbar search">
              <Icon name="search" size={22} />
              <label className="sr-only" htmlFor="search">
                통합 검색
              </label>
              <input
                id="search"
                placeholder="모드 이름, 아이템, 메모 검색"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query ? (
                <button aria-label="검색 지우기" onClick={() => setQuery("")}>
                  <Icon name="close" size={18} />
                </button>
              ) : (
                <kbd>Ctrl K</kbd>
              )}
            </div>
            <div className={"workspace " + (selected ? "with-detail" : "")}>
              <main>
                {tab === "모드 목록" && (
                  <Library
                    key={session.id}
                    session={session}
                    folder={folder}
                    metadata={metadata}
                    query={query}
                    selected={selected}
                    onOpen={openMod}
                    favoritesOnly={favoritesOnly}
                    category={category}
                  />
                )}
                {tab === "선행 모드" && (
                  <>
                    <p>
                      {folder
                        ? "로그와 연결한 폴더에서 필요한 선행 모드를 확인했어요."
                        : "Mods 폴더를 연결하면 필요한 선행 모드를 더 자세히 확인할 수 있어요."}
                    </p>
                    <div className="toolbar">
                      {["선행별", "모드별"].map((m) => (
                        <button
                          key={m}
                          aria-pressed={mode === m}
                          onClick={() => setMode(m)}
                        >
                          {m} 보기
                        </button>
                      ))}
                    </div>
                    {mode === "선행별"
                      ? [
                          "누락·로드 실패",
                          "확인 필요",
                          "공통 선행",
                          "개별 선행",
                          "선택 연동",
                        ].map((group) => {
                          const keys = [
                            ...new Set(deps.map((d) => normalize(d.to))),
                          ]
                            .filter(
                              (id) =>
                                groupFor(id, session, folder, deps) === group,
                            )
                            .filter((id) =>
                              matches(
                                id +
                                  " " +
                                  nameOf(id) +
                                  " " +
                                  deps
                                    .filter((d) => normalize(d.to) === id)
                                    .map((d) => nameOf(d.from))
                                    .join(" "),
                                query,
                              ),
                            );
                          return keys.length ? (
                            <section key={group}>
                              <h2>{label(group)}</h2>
                              {keys.map((id) => {
                                const links = deps.filter(
                                  (d) => normalize(d.to) === id,
                                );
                                return (
                                  <details
                                    className="panel"
                                    key={id + query}
                                    open={query ? true : undefined}
                                  >
                                    <summary>
                                      {nameOf(id)} · 필수{" "}
                                      {
                                        links.filter((d) => d.kind === "필수")
                                          .length
                                      }{" "}
                                      · 선택{" "}
                                      {
                                        links.filter((d) => d.kind === "선택")
                                          .length
                                      }
                                    </summary>
                                    <p>
                                      {prerequisiteCopy(
                                        prerequisiteState(
                                          id,
                                          session,
                                          folder,
                                          deps,
                                        ),
                                      )}
                                    </p>
                                    <code>{id}</code>
                                    {links.map((d) => (
                                      <p key={d.from}>
                                        {modButton(d.from)} · {d.kind}
                                        {d.minimum
                                          ? " · 최소 " + d.minimum
                                          : ""}{" "}
                                        ·{" "}
                                        {d.source === "로그"
                                          ? "로그 기록"
                                          : "폴더 정보"}
                                      </p>
                                    ))}
                                    {evidence(links.flatMap((d) => d.lines))}
                                  </details>
                                );
                              })}
                            </section>
                          ) : null;
                        })
                      : session.mods
                          .filter(
                            (m) =>
                              deps.some((d) => d.from === m.key) &&
                              modMatches(m, query, session, metadata[m.key]),
                          )
                          .map((m) => (
                            <section className="panel" key={m.key}>
                              <h3>{modButton(m.key)}</h3>
                              {deps
                                .filter((d) => d.from === m.key)
                                .map((d) => (
                                  <p key={d.to}>
                                    {nameOf(d.to)} · {d.kind} ·{" "}
                                    {prerequisiteCopy(
                                      prerequisiteState(
                                        d.to,
                                        session,
                                        folder,
                                        deps,
                                      ),
                                    )}
                                  </p>
                                ))}
                            </section>
                          ))}
                  </>
                )}
                {tab === "리텍 기록" && (
                  <>
                    <p>
                      리텍을 불러오거나 수정한 모드를 시간순으로 확인해 보세요.
                    </p>
                    {[
                      ...new Set(
                        session.events
                          .filter((e) =>
                            matches(e.target + " " + e.name, query),
                          )
                          .map((e) => e.target),
                      ),
                    ]
                      .slice(0, limit)
                      .map((target) => {
                        const events = session.events.filter(
                          (e) => e.target === target,
                        );
                        return (
                          <details
                            className="panel"
                            key={target}
                            open={query ? true : undefined}
                          >
                            <summary>
                              {targetLabel(target)}{" "}
                              <small>
                                {target} · {events.length}개 기록{" "}
                                {new Set(events.map((e) => e.name)).size > 1
                                  ? "· 리텍 겹침"
                                  : ""}
                              </small>
                            </summary>
                            {events.map((e) => (
                              <div key={e.line}>
                                <p>
                                  {e.time} · {label(e.action)} 기록 ·{" "}
                                  {e.modKey ? modButton(e.modKey) : e.name} ·{" "}
                                  {e.line}줄
                                </p>
                                {evidence([e.line])}
                              </div>
                            ))}
                          </details>
                        );
                      })}
                    <button onClick={() => setLimit((l) => l + 100)}>
                      기록 더 보기
                    </button>
                  </>
                )}
                {tab === "이미지 갤러리" &&
                  (!folder ? (
                    <section className="empty">
                      <p>
                        Mods 폴더를 연결하면 모드에 포함된 이미지를 볼 수
                        있어요.
                      </p>
                      <button onClick={() => connect()}>Mods 폴더 연결</button>
                    </section>
                  ) : (
                    <>
                      <div className="toolbar">
                        <label>
                          모드 종류{" "}
                          <select
                            value={galleryFilter}
                            onChange={(e) => setGalleryFilter(e.target.value)}
                          >
                            {["전체", "CP", "AT", "FS", "미확인"].map((x) => (
                              <option key={x}>{x}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          분류{" "}
                          <select
                            value={assetCategory}
                            onChange={(e) => setAssetCategory(e.target.value)}
                          >
                            {["전체", "의상", "제작 기계", "기타"].map((x) => (
                              <option key={x}>{x}</option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <p>
                        연결 {folder.mods.length}개 ·{" "}
                        {folder.mode === "fallback"
                          ? "모드를 추가하거나 바꿨다면 폴더를 다시 선택해 주세요."
                          : "모드를 추가하거나 바꿨다면 폴더를 다시 연결해 주세요."}
                      </p>
                      {folder.errors.map((e) => (
                        <p className="bad" key={e}>
                          {e}
                        </p>
                      ))}
                      {folder.mods
                        .filter(
                          (m) =>
                            (galleryFilter === "전체" ||
                              m.framework === galleryFilter) &&
                            matches(
                              m.name +
                                " " +
                                m.id +
                                " " +
                                m.assets
                                  .map((a) => a.path + " " + a.hint)
                                  .join(" "),
                              query,
                            ) &&
                            (assetCategory === "전체" ||
                              (assetCategory === "의상" &&
                                m.framework === "FS") ||
                              (assetCategory === "제작 기계" &&
                                m.assets.some((a) =>
                                  /Craftable/i.test(a.hint ?? ""),
                                )) ||
                              (assetCategory === "기타" &&
                                m.framework !== "FS" &&
                                !m.assets.some((a) =>
                                  /Craftable/i.test(a.hint ?? ""),
                                ))),
                        )
                        .map((m) => (
                          <details className="panel" key={m.root}>
                            <summary>
                              {m.name} · {m.framework} · {m.assets.length}개
                              파일{" "}
                              {folder.mods.filter(
                                (x) => normalize(x.id) === normalize(m.id),
                              ).length > 1
                                ? "· 같은 모드의 다른 폴더"
                                : ""}
                            </summary>
                            <Images mod={m} />
                            {m.notes.map((note, i) => (
                              <p key={i}>{imageHint(note)}</p>
                            ))}
                          </details>
                        ))}
                      <details>
                        <summary>폴더를 찾지 못한 모드</summary>
                        {session.mods
                          .filter(
                            (m) =>
                              !folder.mods.some(
                                (f) =>
                                  normalize(f.id) === normalize(m.id ?? ""),
                              ),
                          )
                          .map((m) => (
                            <p key={m.key}>
                              {m.name} · 이 모드의 폴더를 찾지 못했어요.
                            </p>
                          ))}
                      </details>
                    </>
                  ))}
                {tab === "오류 및 경고" && (
                  <>
                    {[
                      "실행 실패",
                      "게임 중 오류",
                      "주의",
                      "자동 보정",
                      "업데이트",
                    ]
                      .filter((severity) =>
                        session.issues.some(
                          (i) =>
                            i.severity === severity &&
                            matches(i.title + " " + i.detail, query),
                        ),
                      )
                      .map((severity) => (
                        <section key={severity}>
                          <h2>{label(severity)}</h2>
                          {session.issues
                            .filter(
                              (i) =>
                                i.severity === severity &&
                                matches(i.title + " " + i.detail, query),
                            )
                            .map((i) => {
                              if (i.runtime)
                                return (
                                  <RuntimeIssue
                                    key={i.id}
                                    issue={i}
                                    mod={session.mods.find(
                                      (m) => m.key === i.runtime?.modKey,
                                    )}
                                    onOpen={openMod}
                                    onCopy={copy}
                                    evidence={evidence}
                                  />
                                );
                              const info = i.missingId
                                ? catalog[normalize(i.missingId)]
                                : undefined;
                              const affected = i.missingId
                                ? impact(i.missingId, deps)
                                : undefined;
                              return (
                                <article className="panel" key={i.id}>
                                  <h3>
                                    {info
                                      ? info.name + " 선행 모드 누락"
                                      : issueTitle(i.title)}
                                  </h3>
                                  <p className="pre-wrap">
                                    {i.severity === "업데이트"
                                      ? i.detail
                                      : i.missingId
                                        ? "필요한 선행 모드를 찾지 못했어요."
                                        : i.severity === "게임 중 오류"
                                          ? "게임을 진행하는 중 오류가 생겼어요. 로그 원문에서 자세한 내용을 확인해 주세요."
                                          : i.title}
                                  </p>
                                  {i.missingId && (
                                    <>
                                      <code>{i.missingId}</code>
                                      <p>
                                        이 선행 모드가 필요한 모드:{" "}
                                        {affected?.direct
                                          .map(nameOf)
                                          .join(", ") || "정보 없음"}
                                      </p>
                                      <p>
                                        함께 영향을 받는 모드:{" "}
                                        {affected?.indirect
                                          .map(nameOf)
                                          .join(", ") || "확인된 모드 없음"}
                                      </p>
                                      <p>
                                        최소 버전:{" "}
                                        {deps
                                          .filter(
                                            (d) =>
                                              normalize(d.to) ===
                                                normalize(i.missingId!) &&
                                              d.minimum,
                                          )
                                          .map((d) => d.minimum)
                                          .join(", ") || "정보 없음"}
                                      </p>
                                      {folder?.mods.some(
                                        (m) =>
                                          normalize(m.id) ===
                                          normalize(i.missingId!),
                                      ) ? (
                                        <p>
                                          연결한 폴더에 있어요. 게임을 다시
                                          실행한 뒤 새 로그로 확인해 주세요.
                                        </p>
                                      ) : (
                                        <p>
                                          {info
                                            ? "설치 후보예요. 배포 글에서 필요한 모드인지 확인해 주세요."
                                            : "배포 글을 찾지 못했어요. 모드 ID로 검색해 주세요."}
                                        </p>
                                      )}
                                      <div className="toolbar">
                                        <button
                                          onClick={() => copy(i.missingId!)}
                                        >
                                          ID 복사
                                        </button>
                                        {info ? (
                                          <a
                                            href={info.url}
                                            target="_blank"
                                            rel="noreferrer"
                                          >
                                            모드 배포 글
                                          </a>
                                        ) : (
                                          <a
                                            href={
                                              "https://www.google.com/search?q=" +
                                              encodeURIComponent(
                                                "Stardew Valley " + i.missingId,
                                              )
                                            }
                                            target="_blank"
                                            rel="noreferrer"
                                          >
                                            웹에서 찾기
                                          </a>
                                        )}
                                      </div>
                                      <p>
                                        설치 후 SMAPI로 게임을 다시 실행하고 새
                                        로그를 불러와 주세요.
                                      </p>
                                      <button
                                        onClick={() => {
                                          setBaseline(session);
                                          logInput.current?.click();
                                        }}
                                      >
                                        새 로그로 확인
                                      </button>
                                    </>
                                  )}
                                  {i.url && safeUrl(i.url) && (
                                    <a
                                      href={safeUrl(i.url)!}
                                      target="_blank"
                                      rel="noreferrer"
                                    >
                                      모드 배포 글
                                    </a>
                                  )}
                                  {i.severity === "주의" && (
                                    <p>
                                      {i.title === "원본 변경 감지"
                                        ? "직접 변경한 리텍이라면 그대로 사용해도 돼요."
                                        : i.title === "저장 형식 변경"
                                          ? "이 모드를 빼기 전에는 세이브 파일을 백업해 주세요."
                                          : "로그 원문에서 관련 모드와 내용을 확인해 주세요."}
                                    </p>
                                  )}
                                  {i.severity === "자동 보정" && (
                                    <p>SMAPI가 자동으로 수정했어요.</p>
                                  )}
                                  {evidence(i.lines)}
                                </article>
                              );
                            })}
                        </section>
                      ))}
                    {!session.issues.length && (
                      <p>이 로그에는 오류나 경고가 없어요.</p>
                    )}
                  </>
                )}
              </main>
              {selectedMod && (
                <>
                  <button
                    className="detail-backdrop"
                    aria-label="상세 패널 닫기"
                    onClick={closeDetail}
                  />
                  <aside
                    ref={detailRef}
                    tabIndex={-1}
                    className="detail"
                    aria-label="모드 상세"
                    onKeyDown={(e) => {
                      if (e.key === "Escape") closeDetail();
                    }}
                  >
                    <div className="detail-top">
                      <strong>모드 상세</strong>
                      <button aria-label="닫기" onClick={closeDetail}>
                        <Icon name="close" />
                      </button>
                    </div>
                    {local && local.assets.some((a) => a.kind === "image") && (
                      <Images
                        key={local.root}
                        compact
                        mod={local}
                        cover={draft.coverRelativePath}
                        onCover={(path) =>
                          void persist({ ...draft, coverRelativePath: path })
                        }
                      />
                    )}
                    <div className="detail-name">
                      <h2>{displayName(selectedMod.name)}</h2>
                      {selectedMod.id && (
                        <button
                          className={
                            metadata[selectedMod.key]?.favorite
                              ? "favorite active"
                              : "favorite"
                          }
                          aria-label={
                            metadata[selectedMod.key]?.favorite
                              ? "즐겨찾기 해제"
                              : "즐겨찾기 추가"
                          }
                          aria-pressed={!!metadata[selectedMod.key]?.favorite}
                          onClick={() => void toggleFavorite()}
                        >
                          <Icon name="star" />
                        </button>
                      )}
                    </div>
                    <span
                      className={
                        "framework-badge " + selectedMod.framework.toLowerCase()
                      }
                    >
                      {(
                        {
                          CP: "Content Patcher",
                          AT: "Alternative Textures",
                          FS: "Fashion Sense",
                        } as Record<string, string>
                      )[selectedMod.framework] ??
                        (selectedMod.type === "DLL"
                          ? "일반 모드"
                          : "콘텐츠 팩")}
                    </span>
                    <div
                      role="tablist"
                      aria-label="모드 상세 메뉴"
                      className="toolbar detail-tabs"
                    >
                      {(["개요", "사용법", "메모"] as const).map((t) => (
                        <button
                          key={t}
                          id={"detail-tab-" + t}
                          role="tab"
                          aria-selected={detailTab === t}
                          aria-controls={"detail-panel-" + t}
                          tabIndex={detailTab === t ? 0 : -1}
                          onClick={() => setDetailTab(t)}
                          onKeyDown={(e) => {
                            if (
                              [
                                "ArrowLeft",
                                "ArrowRight",
                                "Home",
                                "End",
                              ].includes(e.key)
                            ) {
                              e.preventDefault();
                              const order = ["개요", "사용법", "메모"] as const;
                              const next =
                                e.key === "Home"
                                  ? "개요"
                                  : e.key === "End"
                                    ? "메모"
                                    : order[
                                        (order.indexOf(t) +
                                          (e.key === "ArrowLeft" ? 2 : 1)) %
                                          3
                                      ];
                              setDetailTab(next);
                              document
                                .getElementById("detail-tab-" + next)
                                ?.focus();
                            }
                          }}
                        >
                          {t === "개요" ? "정보" : t}
                        </button>
                      ))}
                    </div>
                    {localMatches.length > 1 && (
                      <label>
                        같은 모드가 여러 폴더에 있어요. 확인할 폴더를 선택해
                        주세요.
                        <select
                          value={chosenRoot}
                          onChange={(e) => setChosenRoot(e.target.value)}
                        >
                          <option value="">폴더 선택</option>
                          {localMatches.map((m) => (
                            <option value={m.root} key={m.root}>
                              {m.root}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {detailTab === "사용법" ? (
                      <section
                        role="tabpanel"
                        id="detail-panel-사용법"
                        aria-labelledby="detail-tab-사용법"
                      >
                        <Usage
                          info={local?.usage}
                          memo={draft.usageMemo ?? ""}
                          canSave={!!selectedMod.id}
                          dirty={dirty}
                          onChange={(usageMemo) => {
                            setDraft({ ...draft, usageMemo });
                            setDirty(true);
                          }}
                          onSave={() => void persist()}
                          connected={!!folder}
                          onConnect={() => void connect()}
                        />
                      </section>
                    ) : detailTab === "메모" ? (
                      <section
                        role="tabpanel"
                        id="detail-panel-메모"
                        aria-labelledby="detail-tab-메모"
                      >
                        {" "}
                        <h3>메모 및 출처</h3>
                        {selectedMod.id ? (
                          <>
                            <label>
                              메모
                              <textarea
                                value={draft.memo}
                                onChange={(e) => {
                                  setDraft({ ...draft, memo: e.target.value });
                                  setDirty(true);
                                }}
                              />
                            </label>
                            <label>
                              출처 링크
                              <input
                                type="url"
                                value={draft.sourceUrl}
                                onChange={(e) => {
                                  setDraft({
                                    ...draft,
                                    sourceUrl: e.target.value,
                                  });
                                  setDirty(true);
                                }}
                              />
                            </label>
                            {safeUrl(draft.sourceUrl) && (
                              <a
                                href={safeUrl(draft.sourceUrl)!}
                                target="_blank"
                                rel="noreferrer"
                              >
                                내가 등록한 링크
                              </a>
                            )}
                            <p>
                              대표 이미지:{" "}
                              {draft.coverRelativePath || "지정 없음"}
                            </p>
                            <button
                              className="primary"
                              onClick={() => persist()}
                            >
                              저장{dirty ? " · 변경 있음" : ""}
                            </button>
                          </>
                        ) : (
                          <p>모드 ID를 찾지 못해 메모를 저장할 수 없어요.</p>
                        )}
                      </section>
                    ) : (
                      <section
                        role="tabpanel"
                        id="detail-panel-개요"
                        aria-labelledby="detail-tab-개요"
                      >
                        <dl className="mod-facts">
                          <div>
                            <dt>버전</dt>
                            <dd>{selectedMod.version ?? "정보 없음"}</dd>
                          </div>
                          <div>
                            <dt>상태</dt>
                            <dd>
                              <span
                                className={
                                  "state-dot " +
                                  (selectedMod.status === "로드 성공"
                                    ? "good"
                                    : selectedMod.status === "로드 실패"
                                      ? "error"
                                      : "")
                                }
                              />
                              {label(selectedMod.status)}
                            </dd>
                          </div>
                          {selectedMod.author && (
                            <div>
                              <dt>제작자</dt>
                              <dd>{selectedMod.author}</dd>
                            </div>
                          )}
                        </dl>
                        <details className="file-details">
                          <summary>모드 파일 정보</summary>
                          <code>{selectedMod.id ?? "모드 ID 정보 없음"}</code>
                          <p className="break">{selectedMod.path}</p>
                          {selectedMod.path && (
                            <button onClick={() => copy(selectedMod.path!)}>
                              <Icon name="copy" size={16} />
                              경로 복사
                            </button>
                          )}
                          {evidence(selectedMod.lines)}
                        </details>
                        {deps.some((d) => d.from === selectedMod.key) && (
                          <h3>필요한 선행 모드</h3>
                        )}
                        {deps
                          .filter((d) => d.from === selectedMod.key)
                          .map((d) => (
                            <p key={d.to}>
                              {modButton(d.to)} · {d.kind}
                              {d.minimum ? " · 최소 " + d.minimum : ""}
                            </p>
                          ))}
                        <details>
                          <summary>삭제 전 확인</summary>
                          {(() => {
                            const i = impact(
                              selectedMod.id ?? selectedMod.key,
                              deps,
                            );
                            return (
                              <>
                                <p>
                                  이 선행 모드가 필요한 모드:{" "}
                                  {i.direct.map(nameOf).join(", ") ||
                                    "확인된 모드 없음"}
                                </p>
                                <p>
                                  함께 영향을 받는 모드:{" "}
                                  {i.indirect.map(nameOf).join(", ") || "없음"}
                                </p>
                                <p>
                                  선택 연동 모드:{" "}
                                  {i.optional.map(nameOf).join(", ") || "없음"}
                                </p>
                              </>
                            );
                          })()}
                        </details>
                        {session.events.some((e) => e.modKey === selected) && (
                          <h3>변경 대상</h3>
                        )}
                        {session.events
                          .filter((e) => e.modKey === selected)
                          .map((e) => (
                            <p key={e.line}>
                              {targetLabel(e.target)} · {label(e.action)} ·{" "}
                              {e.line}줄
                            </p>
                          ))}
                        {session.issues.some((i) =>
                          i.affected.includes(selectedMod.key),
                        ) && <h3>관련 문제</h3>}
                        {session.issues
                          .filter((i) => i.affected.includes(selectedMod.key))
                          .map((i) => (
                            <p key={i.id}>{issueTitle(i.title)}</p>
                          ))}
                        {!folder ? (
                          <div className="detail-connect">
                            <Icon name="image" size={28} />
                            <p>
                              Mods 폴더를 연결하면
                              <br />
                              모드 이미지를 볼 수 있어요.
                            </p>
                            <button
                              className="primary"
                              onClick={() => void connect()}
                            >
                              <Icon name="folder" size={18} />
                              Mods 폴더 연결
                            </button>
                          </div>
                        ) : !localMatches.length ? (
                          <p className="notice">
                            연결한 폴더에서 이 모드를 찾지 못했어요.
                          </p>
                        ) : null}
                        {local && local.version !== selectedMod.version && (
                          <p className="notice">
                            버전 차이 · 로그 {selectedMod.version} / 폴더{" "}
                            {local.version}
                          </p>
                        )}
                        {local && !!local.notes.length && (
                          <details>
                            <summary>파일 확인 내용</summary>
                            {local.notes.map((n, i) => (
                              <p key={i}>{imageHint(n)}</p>
                            ))}
                          </details>
                        )}
                      </section>
                    )}
                  </aside>
                </>
              )}
            </div>
          </>
        )}
        <footer>
          다시 접속하면 로그와 Mods 폴더를 불러와 주세요.{" "}
          {offlineReady
            ? " · 오프라인 사용 가능"
            : import.meta.env.DEV
              ? ""
              : " · 오프라인 준비 중"}
        </footer>
      </div>
    </div>
  );
}
