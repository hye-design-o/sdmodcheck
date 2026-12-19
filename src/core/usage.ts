import JSON5 from "json5";
import type { UsageInfo, UsageSetting } from "./model";
import type { FileEntry } from "./folders";
import { safeUrl } from "./storage";
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const compact = (s: string) =>
  s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\s_.-]/g, "");
const words = (s: string) =>
  s.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_.-]/g, " ");
const common: Record<string, string> = {
  Toggle: "열기 / 닫기",
  ToggleKey: "열기 / 닫기",
  Enabled: "사용 여부",
  EnableMod: "모드 사용",
  Keybind: "단축키",
  Hotkey: "단축키",
  QuickMenuKey: "빠른 메뉴 단축키",
  RequireHandMirrorInInventory: "가방에 손거울 필요",
  AllowMannequinAnimations: "마네킹 애니메이션",
  KeepHairWhenLoadingOutfits: "의상을 불러올 때 머리 유지",
  EnableDebugFeatures: "디버그 기능",
  ToggleDebug: "디버그 화면 열기 / 닫기",
  DebugPrevTexture: "이전 텍스처",
  DebugNextTexture: "다음 텍스처",
};
// Explicit aliases for names that cannot be linked safely by spelling alone.
const chestAliases: Record<string, string> = {
  "Controls.Toggle": "toggle-ui-key",
  "Controls.PrevChest": "navigate-prev-chest",
  "Controls.NextChest": "navigate-next-chest",
  "Controls.PrevCategory": "navigate-prev-category",
  "Controls.NextCategory": "navigate-next-category",
  "Controls.HoldToMouseWheelScrollChests": "hold-to-scroll-chests",
  "Controls.HoldToMouseWheelScrollCategories": "hold-to-scroll-categories",
  "Controls.SearchMenuPreviewChest": "search-menu-preview",
  AddOrganizePlayerInventoryButton: "add-organize-player-items",
  DisabledInLocations: "disable-custom-names",
};
const keyNames: Record<string, string> = {
  None: "미지정",
  Left: "←",
  Right: "→",
  Up: "↑",
  Down: "↓",
  LeftControl: "왼쪽 Ctrl",
  RightControl: "오른쪽 Ctrl",
  LeftAlt: "왼쪽 Alt",
  RightAlt: "오른쪽 Alt",
  LeftShift: "왼쪽 Shift",
  RightShift: "오른쪽 Shift",
  LeftShoulder: "패드 LB",
  RightShoulder: "패드 RB",
  LeftTrigger: "패드 LT",
  RightTrigger: "패드 RT",
  LeftStick: "패드 왼쪽 스틱 누르기",
  RightStick: "패드 오른쪽 스틱 누르기",
  Escape: "Esc",
  Space: "스페이스",
};
function shortcutValue(v: unknown): string {
  if (record(v) && Array.isArray(v.Keybinds))
    return v.Keybinds.map(shortcutValue).join(" 또는 ") || "미지정";
  if (record(v) && Array.isArray(v.Buttons))
    return v.Buttons.map(shortcutValue).join(" + ") || "미지정";
  if (Array.isArray(v)) return v.map(shortcutValue).join(" 또는 ") || "미지정";
  if (typeof v !== "string") return valueText(v);
  return (
    v
      .split(",")
      .map((part) =>
        part
          .split("+")
          .map((k) => keyNames[k.trim()] ?? k.trim())
          .join(" + "),
      )
      .join(" 또는 ") || "미지정"
  );
}
function valueText(v: unknown): string {
  if (v === true || v === "true") return "켜짐";
  if (v === false || v === "false") return "꺼짐";
  if (v === null || v === undefined || v === "") return "미설정";
  if (Array.isArray(v)) return v.length ? v.map(valueText).join(", ") : "없음";
  if (record(v))
    return Object.entries(v)
      .map(([k, x]) => `${words(k)}: ${valueText(x)}`)
      .join(" · ");
  return String(v);
}
export async function extractUsage(
  entries: FileEntry[],
  manifest: Record<string, unknown>,
  signal: AbortSignal,
): Promise<UsageInfo> {
  const info: UsageInfo = {
    documents: [],
    settings: [],
    links: [],
    raw: [],
    warnings: [],
  };
  const check = () => {
    if (signal.aborted) throw new DOMException("연결 해제됨", "AbortError");
  };
  const raw = async (entry: FileEntry) => {
    check();
    if (entry.file.size > 2 * 1024 * 1024) {
      info.warnings.push(`${entry.path} 파일이 커서 불러오지 못했어요.`);
      return undefined;
    }
    const bytes = new Uint8Array(await entry.file.arrayBuffer());
    let text: string;
    if (bytes[0] === 0xff && bytes[1] === 0xfe)
      text = new TextDecoder("utf-16le").decode(bytes);
    else if (bytes[0] === 0xfe && bytes[1] === 0xff)
      text = new TextDecoder("utf-16be").decode(bytes);
    else {
      try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      } catch {
        text = new TextDecoder("euc-kr", { fatal: true }).decode(bytes);
      }
    }
    check();
    info.raw.push({ path: entry.path, text });
    return text;
  };
  const find = (name: string) =>
    entries.find((e) => e.path.toLowerCase() === name);
  const read = async (name: string): Promise<Record<string, unknown>> => {
    const e = find(name);
    if (!e) return {};
    try {
      const text = await raw(e);
      if (text === undefined) return {};
      const data = JSON5.parse(text.replace(/^\uFEFF/, ""));
      if (!record(data)) throw Error();
      return data;
    } catch (e) {
      check();
      info.warnings.push(`${name} 파일을 읽지 못했어요.`);
      return {};
    }
  };
  const config = await read("config.json"),
    content = await read("content.json");
  const ko = await read("i18n/ko.json"),
    fallback = await read("i18n/default.json");
  const schema = record(content.ConfigSchema) ? content.ConfigSchema : {};
  const resolve = (v: unknown): string | undefined =>
    typeof v === "string"
      ? v.replace(/\{\{\s*i18n:([^}]+)\}\}/g, (_, k: string) =>
          String(ko[k.trim()] ?? fallback[k.trim()] ?? `{{i18n:${k.trim()}}}`),
        )
      : undefined;
  function translation(
    key: string,
    suffixes: string[],
    value?: string,
  ): string | undefined {
    const leaf = key.split(".").at(-1)!;
    const alias =
      String(manifest.UniqueID).toLowerCase() === "pathoschild.chestsanywhere"
        ? chestAliases[key]
        : undefined;
    const stems = [alias, key, leaf]
      .filter((x): x is string => !!x)
      .map(compact);
    for (const dict of [ko, fallback])
      for (const stem of stems) {
        const candidates = Object.entries(dict).filter(
          ([k, v]) =>
            typeof v === "string" &&
            suffixes.some(
              (suffix) =>
                compact(k) ===
                  compact("config" + stem + (value ?? "") + suffix) ||
                compact(k) === compact(stem + (value ?? "") + suffix),
            ),
        );
        if (candidates.length === 1) return resolve(candidates[0][1]);
      }
  }
  const leaves = new Map<string, unknown>();
  function flatten(obj: Record<string, unknown>, prefix = "") {
    for (const [k, v] of Object.entries(obj)) {
      const key = prefix + k;
      if (record(v) && !("Keybinds" in v) && !("Buttons" in v))
        flatten(v, key + ".");
      else leaves.set(key, v);
    }
  }
  flatten(config);
  for (const key of Object.keys(schema))
    if (!leaves.has(key))
      leaves.set(key, record(schema[key]) ? schema[key].Default : undefined);
  for (const [key, value] of leaves) {
    const leaf = key.split(".").at(-1)!;
    const rule = record(schema[key]) ? schema[key] : {};
    const isShortcut =
      /(^|\.)(controls|keybinds|hotkeys)(\.|$)/i.test(key) ||
      (/(?:key|keys|keybind|hotkey|button|buttons)$/i.test(leaf) &&
        !/(enable|show|add).*button/i.test(leaf)) ||
      (record(value) && ("Keybinds" in value || "Buttons" in value));
    const text =
      translation(key, ["name", "label", "title"]) ??
      resolve(rule.Name ?? rule.DisplayName) ??
      common[leaf] ??
      words(key);
    const description =
      translation(key, ["desc", "description", "tooltip"]) ??
      resolve(rule.Description ?? rule.Tooltip);
    const fromConfig =
      key
        .split(".")
        .reduce<unknown>((o, k) => (record(o) ? o[k] : undefined), config) !==
      undefined;
    const choices =
      typeof rule.AllowValues === "string"
        ? rule.AllowValues.split(",").map((v) => v.trim())
        : Array.isArray(rule.AllowValues)
          ? rule.AllowValues
          : undefined;
    const setting: UsageSetting = {
      key,
      label: text,
      description,
      value: isShortcut
        ? shortcutValue(value)
        : typeof value === "string"
          ? (translation(key, [""], value) ??
            resolve(value) ??
            valueText(value))
          : valueText(value),
      isShortcut,
      isDefault: !fromConfig,
      choices: choices?.map(
        (v) => translation(key, [""], String(v)) ?? valueText(v),
      ),
    };
    // CP boolean settings may be stored as strings.
    if (!isShortcut && (value === "true" || value === "false"))
      setting.value = valueText(value);
    info.settings.push(setting);
  }
  const docPattern =
    /^(read[ _-]?me(?:[._ -].*)?|설명서|사용법|사용[ _-]?설명서|instructions|usage|guide)\.(md|txt)$/i;
  for (const e of entries
    .filter((e) => docPattern.test(e.path.split("/").at(-1)!))
    .sort(
      (a, b) =>
        Number(/(?:ko|korean|한국|설명|사용)/i.test(b.path)) -
        Number(/(?:ko|korean|한국|설명|사용)/i.test(a.path)),
    )) {
    try {
      const text = await raw(e);
      if (text?.trim()) info.documents.push({ path: e.path, text });
    } catch {
      check();
      info.warnings.push(`${e.path} 파일을 읽지 못했어요.`);
    }
  }
  const add = (label: string, url: string) => {
    const safe = safeUrl(url);
    if (safe && !info.links.some((l) => l.url === safe))
      info.links.push({ label, url: safe });
  };
  if (Array.isArray(manifest.UpdateKeys))
    for (const key of manifest.UpdateKeys) {
      if (typeof key !== "string") continue;
      const nexus = key.match(/^Nexus:(\d+)$/i);
      if (nexus)
        add(
          "넥서스 모드",
          `https://www.nexusmods.com/stardewvalley/mods/${nexus[1]}`,
        );
      const github = key.match(/^GitHub:([\w.-]+)\/([\w.-]+)$/i);
      if (github)
        add("GitHub 배포처", `https://github.com/${github[1]}/${github[2]}`);
    }
  for (const key of ["Website", "Homepage", "Url"])
    if (typeof manifest[key] === "string")
      add("제작자 등록 링크", manifest[key]);
  const manifestEntry = find("manifest.json");
  if (manifestEntry) await raw(manifestEntry);
  check();
  return info;
}
