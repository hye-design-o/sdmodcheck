import { type Metadata, normalize } from "./model";
import type { SavedList, SavedNote, GardenSave } from "./saveFile";
interface WorkspaceState {
  revision: number;
  exportedRevision: number;
  lastViewed: SavedList | null;
}
const initial: WorkspaceState = {
  revision: 0,
  exportedRevision: 0,
  lastViewed: null,
};
const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("stardew-mod-library", 2);
    let blocked = false;
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("metadata"))
        request.result.createObjectStore("metadata");
      if (!request.result.objectStoreNames.contains("state"))
        request.result.createObjectStore("state");
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      blocked = true;
      reject(new Error("다른 Mod Garden 탭을 닫고 다시 시도해 주세요."));
    };
    request.onsuccess = () => {
      if (blocked) {
        request.result.close();
        return;
      }
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
export const blank: Metadata = {
  memo: "",
  usageMemo: "",
  sourceUrl: "",
  coverRelativePath: "",
  customCategory: "",
};
export function safeUrl(s: string) {
  try {
    const u = new URL(s);
    return ["http:", "https:"].includes(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
}
export async function readMetadata(id: string): Promise<Metadata> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("metadata");
    const r = tx.objectStore("metadata").get("내 PC:" + normalize(id));
    tx.oncomplete = () => {
      db.close();
      resolve({ ...blank, ...r.result });
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}
async function mutate(
  change: (tx: IDBTransaction, state: WorkspaceState) => WorkspaceState,
): Promise<WorkspaceState> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["metadata", "state"], "readwrite");
    const store = tx.objectStore("state");
    const request = store.get("workspace");
    let next: WorkspaceState;
    request.onsuccess = () => {
      try {
        next = change(tx, { ...initial, ...request.result });
        store.put(next, "workspace");
      } catch {
        tx.abort();
      }
    };
    tx.oncomplete = () => {
      db.close();
      resolve(next);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error("저장하지 못했어요. 다시 시도해 주세요."));
    };
  });
}
export async function saveMetadata(id: string, value: Metadata) {
  if (value.sourceUrl && !safeUrl(value.sourceUrl))
    throw new Error(
      "출처 링크는 http:// 또는 https://로 시작하는 주소를 입력해 주세요.",
    );
  return mutate((tx, state) => {
    tx.objectStore("metadata").put(
      { ...value, updatedAt: new Date().toISOString() },
      "내 PC:" + normalize(id),
    );
    return { ...state, revision: state.revision + 1 };
  });
}
export async function readWorkspace(): Promise<
  WorkspaceState & { notes: SavedNote[] }
> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["metadata", "state"]);
    const state = tx.objectStore("state").get("workspace");
    const notes: SavedNote[] = [];
    const cursor = tx.objectStore("metadata").openCursor();
    cursor.onsuccess = () => {
      const entry = cursor.result;
      if (!entry) return;
      if (typeof entry.key === "string" && entry.key.startsWith("내 PC:"))
        notes.push({
          modId: entry.key.slice("내 PC:".length),
          value: { ...blank, ...entry.value },
        });
      entry.continue();
    };
    tx.oncomplete = () => {
      db.close();
      resolve({ ...initial, ...state.result, notes });
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}
export const saveLastViewed = (lastViewed: SavedList) =>
  mutate((_tx, state) => ({
    ...state,
    lastViewed,
    revision: state.revision + 1,
  }));
export const markExported = (revision: number) =>
  mutate((_tx, state) => ({
    ...state,
    exportedRevision: Math.max(state.exportedRevision, revision),
  }));
/** One transaction: either every imported note and the list are saved, or none are. */
export const importWorkspace = (save: GardenSave) =>
  mutate((tx, state) => {
    for (const note of save.notes)
      tx.objectStore("metadata").put(
        note.value,
        "내 PC:" + normalize(note.modId),
      );
    return {
      ...state,
      revision: state.revision + 1,
      lastViewed: save.lastViewed ?? state.lastViewed,
    };
  });
