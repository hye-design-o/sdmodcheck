import type { CSSProperties } from "react";
export type IconName =
  | "folder"
  | "star"
  | "link"
  | "alert"
  | "home"
  | "furniture"
  | "machine"
  | "person"
  | "shirt"
  | "sprout"
  | "search"
  | "grid"
  | "list"
  | "refresh"
  | "close"
  | "image"
  | "history"
  | "chevron"
  | "upload"
  | "copy"
  | "expand"
  | "settings";
const paths: Record<IconName, string> = {
  folder:
    "M3 7V5a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z",
  star: "m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z",
  link: "m10 13 4-4M8 16l-2 2a3.5 3.5 0 0 1-5-5l5-5a3.5 3.5 0 0 1 5 0m2 0 2-2a3.5 3.5 0 0 1 5 5l-5 5a3.5 3.5 0 0 1-5 0",
  alert: "M12 8v5m0 3v.1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  home: "m2 11 10-9 10 9M5 9v12h5v-7h4v7h5V9",
  furniture: "M3 21V4m18 17V4M3 14h18M3 6h18M5 14v-4h14v4M3 18h18",
  machine:
    "m9 3-1 3-3 1v3l-2 2 2 2v3l3 1 1 3h6l1-3 3-1v-3l2-2-2-2V7l-3-1-1-3Zm6 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  person:
    "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-3a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v3Z",
  shirt: "m8 3-6 4 3 5 3-2v11h8V10l3 2 3-5-6-4a4 4 0 0 1-8 0",
  sprout:
    "M12 22V12M12 13C3 14 2 7 3 3c8 0 10 4 9 10Zm0-3c0-6 4-8 9-8 1 6-3 10-9 10",
  search: "m16 16 5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  grid: "M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z",
  list: "M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1",
  refresh: "M20 8a9 9 0 0 0-15-3L2 8m0-6v6h6M4 16a9 9 0 0 0 15 3l3-3m0 6v-6h-6",
  close: "m5 5 14 14M19 5 5 19",
  image: "M3 3h18v18H3Zm0 14 6-6 5 5 3-3 4 4M17 7h.1",
  history: "M3 11a9 9 0 1 1 2 7M3 4v7h7m2-5v6l4 2",
  chevron: "m6 9 6 6 6-6",
  upload: "M12 16V3m-5 5 5-5 5 5M3 14v7h18v-7",
  copy: "M8 8h13v13H8ZM16 4V2H2v14h2",
  expand: "M15 3h6v6m0-6-7 7M9 21H3v-6m0 6 7-7",
  settings: "M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-7 0v6",
};
export function Icon({
  name,
  size = 22,
  style,
}: {
  name: IconName;
  size?: number;
  style?: CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={style}
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function GardenMark() {
  return (
    <svg
      className="garden-mark"
      viewBox="0 0 64 70"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <path fill="#705039" d="M4 41h8v-5h40v5h8v20h-8v5H12v-5H4Z" />
      <path fill="#c79765" d="M8 44h48v15h-8v4H16v-4H8Z" />
      <path fill="#9f704d" d="M8 44h8v4h32v-4h8v9h-8v4H16v-4H8Z" />
      <path fill="#523b2b" d="M12 39h40v7h-8v4H20v-4h-8Z" />
      <path
        fill="#386029"
        d="M29 17h5v27h-5ZM12 10h15v5h6v13H20v-5h-8Zm23-7h16v13h-6v7H33V10h2Z"
      />
      <path
        fill="#99bb56"
        d="M16 14h9v5h5v5h-8v-5h-6Zm23-7h8v7h-6v5h-6v-8h4Z"
      />
      <path fill="#d8ae4e" d="M54 23h4v4h4v4h-4v4h-4v-4h-4v-4h4Z" />
    </svg>
  );
}
