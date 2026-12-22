import { useEffect, useRef, useState } from "react";
import { GardenMark, Icon } from "./Icon";
import { readFarmSave, type FarmSaveSummary } from "../core/farmSave";

// Only enumerate Saves and its immediate farm folders, not unrelated directories.
interface SaveDirectory {
  name: string;
  kind: "directory";
  values(): AsyncIterable<SaveDirectory | { name: string; kind: "file"; getFile(): Promise<File> }>;
}
async function saveFiles(directory: SaveDirectory, depth = 0, prefix = ""): Promise<{ file: File; key: string }[]> {
  const entries: { file: File; key: string }[] = [];
  for await (const entry of directory.values()) {
    const key = prefix + entry.name;
    if (entry.kind === "file" && /_\d+$/.test(entry.name))
      entries.push({ file: await entry.getFile(), key });
    else if (entry.kind === "directory" && depth === 0 && /_\d+$/.test(entry.name))
      entries.push(...await saveFiles(entry, depth + 1, key + "/"));
  }
  return entries;
}
export function Connections({ home, disabled, onLog, onMods, onImport, onDrop, onFarmConnection }: {
  home: boolean;
  disabled: boolean;
  onLog: () => void;
  onMods: () => void;
  onImport: () => void;
  onDrop: (file: File) => void;
  onFarmConnection: (connected: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileMode, setFileMode] = useState(false);
  const [showFileHelp, setShowFileHelp] = useState(false);
  const handle = useRef<SaveDirectory>();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [farms, setFarms] = useState<FarmSaveSummary[]>([]);
  const [selected, setSelected] = useState("");
  const [message, setMessage] = useState("");
  const farm = farms.find((f) => f.key === selected) ?? farms[0];
  useEffect(() => { onFarmConnection(!!farm); }, [!!farm, onFarmConnection]);
  async function connect(files?: File[], refresh = false, individual = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      if (refresh && fileMode && !files) {
        fileInput.current?.click();
        return;
      }
      let directory = refresh ? handle.current : undefined;
      if (!files && !directory) {
        if (!("showDirectoryPicker" in window)) {
          input.current?.click();
          return;
        }
        directory = await (window as any).showDirectoryPicker({ mode: "read", id: "mod-garden-saves" });
      }
      const entries = files
        ? files.filter((file) => /_\d+$/.test(file.name)).map((file) => ({ file, key: file.webkitRelativePath || file.name }))
        : await saveFiles(directory!);
      const next: FarmSaveSummary[] = [];
      let failed = 0;
      for (const { file, key } of entries) {
        try { next.push(await readFarmSave(file, key)); }
        catch { failed++; }
      }
      if (!next.length) throw new Error(individual
        ? "농장 세이브를 읽지 못했어요. SaveGameInfo 대신 캐릭터이름_숫자 형태의 확장자 없는 파일을 선택해 주세요."
        : "농장 세이브를 읽지 못했어요. 게임 저장이 끝난 뒤 Saves 폴더를 선택해 주세요.");
      next.sort((a, b) => b.modifiedAt - a.modifiedAt);
      setFarms(next);
      setSelected((previous) => next.some((f) => f.key === previous) ? previous : next[0].key);
      handle.current = directory;
      setFileMode(individual);
      setShowFileHelp(false);
      setMessage(failed ? `${next.length}개 농장을 연결했어요. ${failed}개 파일은 읽지 못했어요.` : "마지막 저장 정보를 불러왔어요.");
    } catch (error) {
      const name = (error as Error).name;
      if (["AbortError", "SecurityError", "NotAllowedError", "NotReadableError"].includes(name)) {
        setShowFileHelp(true);
        setMessage(name === "AbortError"
          ? "폴더 연결이 완료되지 않았어요. 연결이 막히면 세이브 파일을 직접 선택해 주세요."
          : "브라우저에서 폴더 접근을 허용하지 않았어요. 세이브 파일을 직접 선택해 주세요.");
      } else {
        setMessage(error instanceof Error ? error.message : "세이브 폴더를 열지 못했어요. 다시 연결해 주세요.");
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const Container = home ? "main" : "section";
  return (
    <Container className={home ? "empty connection-home" : "farm-connection"}
      aria-label={home ? "정보 연결" : "농장 연결"}
      onDragOver={home ? (e) => e.preventDefault() : undefined}
      onDrop={home ? (e) => { e.preventDefault(); const file = e.dataTransfer.files[0]; if (file) onDrop(file); } : undefined}>
      {home && <>
        <div className="welcome-mark"><GardenMark /></div>
        <h2>내 모드와 농장을 연결해 주세요.</h2>
        <p>확인하고 싶은 정보부터 불러오면 돼요.</p>
      </>}
      <div className="connection-buttons">
        {home && <>
          <button className="primary welcome-upload" disabled={disabled} onClick={onLog}><Icon name="upload" />SMAPI 로그 불러오기</button>
          <button disabled={disabled} onClick={onMods}><Icon name="folder" />Mods 폴더 연결</button>
        </>}
        <button disabled={disabled || busy} onClick={() => void connect()}><Icon name="folder" />{busy ? "세이브 확인 중" : farms.length ? "Saves 폴더 다시 연결" : "Saves 폴더 연결"}</button>
        {home && <button disabled={disabled} onClick={onImport}>저장파일 불러오기</button>}
      </div>
      {home && <small>파일은 외부로 전송되지 않아요. 로그 파일은 여기에 끌어다 놓아도 돼요.</small>}
      <input ref={input} type="file" hidden multiple {...{ webkitdirectory: "" }} onChange={(e) => {
        const files = Array.from(e.target.files ?? []);
        e.target.value = "";
        if (files.length) void connect(files);
      }} />
      <input ref={fileInput} aria-label="농장 세이브 파일" type="file" hidden multiple onChange={(e) => {
        const files = Array.from(e.target.files ?? []);
        e.target.value = "";
        if (files.length) void connect(files, false, true);
      }} />
      <details className="save-file-help" open={showFileHelp} onToggle={(e) => setShowFileHelp(e.currentTarget.open)}>
        <summary>세이브 폴더가 연결되지 않나요?</summary>
        <p>폴더 접근이 막히면 세이브 파일만 직접 선택할 수 있어요.</p>
        <p>Saves 안의 캐릭터별 폴더에서 <strong>캐릭터이름_숫자</strong> 형태의 확장자 없는 파일을 골라 주세요. SaveGameInfo와 _old 파일은 제외해 주세요.</p>
        <button disabled={disabled || busy} onClick={() => fileInput.current?.click()}>세이브 파일 직접 선택</button>
      </details>
      <div aria-live="polite">{message && <p>{message}</p>}</div>
      {farm && <div className="farm-summary">
        {farms.length > 1 && <label>농장 선택 <select value={farm.key} onChange={(e) => setSelected(e.target.value)}>
          {farms.map((f) => <option key={f.key} value={f.key}>{f.name} · {f.year}년 {f.season} {f.day}일</option>)}
        </select></label>}
        <h3>{farm.name}</h3>
        <p>{farm.year}년 {farm.season} {farm.day}일 · {farm.money.toLocaleString()}G · 마지막 저장 기준</p>
        {fileMode && <p>파일로 불러온 정보예요. 갱신할 때 최신 세이브 파일을 다시 선택해 주세요.</p>}
        <p>효율 계산은 준비 중이에요. 지금은 저장된 날짜와 소지금을 확인할 수 있어요.</p>
        <div className="toolbar">
          <button disabled={busy || disabled} onClick={() => void connect(undefined, true)}>농장 정보 갱신</button>
          <button disabled={busy} onClick={() => { handle.current = undefined; setFileMode(false); setFarms([]); setSelected(""); setMessage(""); }}>세이브 연결 해제</button>
        </div>
      </div>}
    </Container>
  );
}
