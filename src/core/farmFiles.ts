interface Directory {
  kind: "directory";
  name: string;
  values(): AsyncIterable<
    Directory | { kind: "file"; name: string; getFile(): Promise<File> }
  >;
}
/** Discover new exports too, without loading unrelated mod assets again. */
export async function readFarmExports(root: Directory): Promise<File[]> {
  const result: File[] = [];
  let entries = 0;
  async function visit(directory: Directory, depth: number) {
    if (depth > 30) throw new Error("모드 폴더가 너무 깊어요.");
    for await (const entry of directory.values()) {
      if (++entries > 200000) throw new Error("모드 폴더가 너무 커요.");
      if (entry.kind === "directory") await visit(entry, depth + 1);
      else if (/\.modgarden-farm\.json$/i.test(entry.name)) {
        if (result.length >= 50)
          throw new Error(
            "추출 파일이 많아요. 사용할 파일을 직접 선택해 주세요.",
          );
        result.push(await entry.getFile());
      }
    }
  }
  await visit(root, 0);
  return result;
}
