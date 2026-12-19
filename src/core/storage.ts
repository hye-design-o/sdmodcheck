import { type Metadata, normalize } from "./model";
const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("stardew-mod-library", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("metadata");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
export const blank: Metadata = {
  memo: "",
  usageMemo: "",
  sourceUrl: "",
  coverRelativePath: "",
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
    r.onsuccess = () => resolve({ ...blank, ...r.result });
    r.onerror = () => reject(r.error);
    tx.oncomplete = () => db.close();
  });
}
export async function saveMetadata(id: string, value: Metadata) {
  if (value.sourceUrl && !safeUrl(value.sourceUrl))
    throw new Error(
      "출처 링크는 http:// 또는 https://로 시작하는 주소를 입력해 주세요.",
    );
  const db = await open();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction("metadata", "readwrite");
    tx.objectStore("metadata").put(
      { ...value, updatedAt: new Date().toISOString() },
      "내 PC:" + normalize(id),
    );
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}
