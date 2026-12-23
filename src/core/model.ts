export type Framework = "CP" | "AT" | "FS" | "JA" | "기타" | "미확인";
export interface Mod {
  key: string;
  id?: string;
  name: string;
  version?: string;
  author?: string;
  path?: string;
  type: "DLL" | "팩" | "미확인";
  framework: Framework;
  status: "로드 성공" | "로드 실패" | "발견" | "확인 불가";
  lines: number[];
  targetName?: string;
}
export interface Dependency {
  from: string;
  to: string;
  kind: "필수" | "선택";
  minimum?: string;
  source: "로그" | "폴더";
  lines: number[];
}
export interface AssetEvent {
  target: string;
  action: "로드" | "수정";
  modKey?: string;
  name: string;
  time: string;
  line: number;
}
export interface Issue {
  id: string;
  severity: "실행 실패" | "게임 중 오류" | "주의" | "자동 보정" | "업데이트";
  title: string;
  detail: string;
  lines: number[];
  affected: string[];
  missingId?: string;
  runtime?: RuntimeDiagnosis;
  mapCorrection?: {
    target?: string;
    loader: string;
    packs: string[];
    tilesheets: { id: string; source: string }[];
    count: number;
  };
  source?: string;
  url?: string;
}
export interface Session {
  id: string;
  fingerprint: string;
  name: string;
  raw: string;
  lines: string[];
  importedAt: string;
  loggedAt?: string;
  gameVersion?: string;
  smapiVersion?: string;
  os?: string;
  modsPath?: string;
  mods: Mod[];
  dependencies: Dependency[];
  events: AssetEvent[];
  issues: Issue[];
  declaredMods?: number;
  declaredPacks?: number;
  parsedMods: number;
  parsedPacks: number;
  partial: boolean;
  hasTrace: boolean;
  snapshot?: boolean;
  folderOnly?: boolean;
}
export interface Metadata {
  memo: string;
  sourceUrl: string;
  coverRelativePath: string;
  usageMemo?: string;
  favorite?: boolean;
  customCategory?: string;
  updatedAt?: string;
}
export interface LocalAsset {
  path: string;
  file: File;
  kind: "image" | "xnb";
  hint?: string;
}
export interface FolderMod {
  id: string;
  name: string;
  version: string;
  root: string;
  framework: Framework;
  dependencies: Dependency[];
  assets: LocalAsset[];
  notes: string[];
  usage?: UsageInfo;
  preview?: LocalAsset;
}
export interface FolderIndex {
  calculator?: import("./efficiency").Dataset;
  mods: FolderMod[];
  errors: string[];
  count: number;
  mode: "選択" | "picker" | "fallback";
}
export const normalize = (s: string) =>
  s.normalize("NFC").toLocaleLowerCase().trim();
export const framework = (id: string): Framework =>
  (
    ({
      "pathoschild.contentpatcher": "CP",
      "peacefulend.alternativetextures": "AT",
      "peacefulend.fashionsense": "FS",
      "spacechase0.jsonassets": "JA",
    }) as Record<string, Framework>
  )[normalize(id)] ?? "기타";

export interface UsageSetting {
  key: string;
  label: string;
  description?: string;
  value: string;
  choices?: string[];
  isShortcut: boolean;
  isDefault: boolean;
}
export interface UsageInfo {
  documents: { path: string; text: string }[];
  settings: UsageSetting[];
  links: { label: string; url: string }[];
  raw: { path: string; text: string }[];
  warnings: string[];
}

export interface RuntimeDiagnosis {
  location: "모드 설정";
  exception: string;
  packId?: string;
  modKey?: string;
  count: number;
  items: { key: string; label: string; times: string[]; count: number }[];
  relatedLines: number[];
  errorLines: number[];
}
