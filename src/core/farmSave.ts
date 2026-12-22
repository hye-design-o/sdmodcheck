export interface FarmSaveSummary {
  key: string;
  name: string;
  year: number;
  season: string;
  day: number;
  money: number;
  modifiedAt: number;
}
export const MAX_FARM_SAVE_BYTES = 20 * 1024 * 1024;
export async function readFarmSave(file: File, key: string): Promise<FarmSaveSummary> {
  if (file.size > MAX_FARM_SAVE_BYTES) throw new Error("세이브 파일이 너무 커서 읽지 못했어요.");
  const raw = await file.text();
  if (/<!DOCTYPE|<!ENTITY/i.test(raw)) throw new Error("지원하지 않는 세이브 형식이에요.");
  const document = new DOMParser().parseFromString(raw, "application/xml");
  const root = document.documentElement;
  if (root.tagName !== "SaveGame" || document.querySelector("parsererror"))
    throw new Error("농장 세이브 파일을 찾지 못했어요. Saves 폴더를 선택해 주세요.");
  const child = (parent: Element, name: string) => Array.from(parent.children).find((el) => el.tagName === name);
  const number = (parent: Element, name: string, minimum: number, maximum: number) => {
    const text = child(parent, name)?.textContent ?? "";
    const value = Number(text);
    if (!text.trim() || !Number.isInteger(value) || value < minimum || value > maximum)
      throw new Error("세이브 내용을 확인하지 못했어요. 게임 저장이 끝난 뒤 다시 연결해 주세요.");
    return value;
  };
  const player = child(root, "player");
  const season = child(root, "currentSeason")?.textContent ?? "";
  const seasons: Record<string, string> = { spring: "봄", summer: "여름", fall: "가을", winter: "겨울" };
  if (!player || !seasons[season]) throw new Error("지원하지 않는 세이브 형식이에요.");
  return {
    key,
    name: (child(player, "farmName")?.textContent || "내 농장").slice(0, 100),
    year: number(root, "year", 1, 10000),
    season: seasons[season],
    day: number(root, "dayOfMonth", 1, 28),
    money: number(player, "money", 0, 2147483647),
    modifiedAt: file.lastModified,
  };
}
