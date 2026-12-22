import type { Result } from "./efficiency";

export function allocateCasks(
  rows: Result[],
  inventory: Record<string, number> | undefined,
  capacity: number,
) {
  let remaining = Number.isFinite(capacity)
    ? Math.max(0, Math.floor(capacity))
    : 0;
  const ranked = rows
    .filter(
      (row) =>
        !row.reason &&
        (row.perDay ?? 0) > 0 &&
        typeof row.cells.extra === "number",
    )
    .sort(
      (a, b) =>
        b.perDay! - a.perDay! || a.item.name.localeCompare(b.item.name, "ko"),
    );
  const assignments = ranked.map((row) => {
    const rawStock = inventory?.[row.item.id];
    const stock =
      rawStock === undefined
        ? inventory
          ? 0
          : null
        : Number.isFinite(rawStock)
          ? Math.max(0, Math.floor(rawStock))
          : 0;
    const count = Math.min(remaining, stock ?? 0);
    remaining -= count;
    return {
      row,
      stock,
      count,
      left: stock === null ? null : stock - count,
      extra: count * Number(row.cells.extra),
      daily: count * row.perDay!,
    };
  });
  return {
    assignments,
    remaining,
    filled: assignments.reduce((n, a) => n + a.count, 0),
    extra: assignments.reduce((n, a) => n + a.extra, 0),
  };
}
