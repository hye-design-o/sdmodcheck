import { AssetThumb } from "./AssetThumb";
import { Icon } from "./Icon";
import { imageHint } from "../core/copy";
import { useEffect, useRef, useState } from "react";
import { type LocalAsset, type FolderMod } from "../core/model";
function Preview({
  asset,
  onOpen,
  showSize = true,
}: {
  asset: LocalAsset;
  onOpen: () => void;
  showSize?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState(""),
    [size, setSize] = useState(""),
    [error, setError] = useState("");
  useEffect(() => {
    let objectUrl = "";
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !objectUrl) {
          objectUrl = URL.createObjectURL(asset.file);
          setUrl(objectUrl);
          observer.disconnect();
        }
      },
      { rootMargin: "120px" },
    );
    if (ref.current) observer.observe(ref.current);
    return () => {
      observer.disconnect();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [asset]);
  return (
    <div ref={ref}>
      <button
        className="image-button"
        onClick={onOpen}
        aria-label={asset.path + " 확대"}
      >
        {url ? (
          <img
            src={url}
            alt={asset.path}
            onLoad={(e) =>
              setSize(
                `${e.currentTarget.naturalWidth} × ${e.currentTarget.naturalHeight}`,
              )
            }
            onError={() =>
              setError("이미지를 열 수 없어요. 폴더를 다시 연결해 주세요.")
            }
          />
        ) : (
          <span>이미지 불러오는 중</span>
        )}
      </button>
      {error ? <small>{error}</small> : showSize && <small>{size}</small>}
    </div>
  );
}
export function Images({
  mod,
  onCover,
  cover,
  compact = false,
}: {
  mod: FolderMod;
  onCover?: (path: string) => void;
  cover?: string;
  compact?: boolean;
}) {
  const [activePath, setActivePath] = useState(cover);
  const imageAssets = mod.assets.filter((a) => a.kind === "image");
  const active =
    imageAssets.find((a) => a.path === activePath) ??
    imageAssets.find((a) => a.path === cover) ??
    imageAssets[0];
  const [opened, setOpened] = useState<LocalAsset>(),
    [zoom, setZoom] = useState(2),
    [bg, setBg] = useState("check"),
    [url, setUrl] = useState(""),
    [limit, setLimit] = useState(36);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!opened) return;
    const u = URL.createObjectURL(opened.file);
    setUrl(u);
    dialog.current?.showModal();
    return () => URL.revokeObjectURL(u);
  }, [opened]);
  const close = () => {
    dialog.current?.close();
    setOpened(undefined);
    trigger.current?.focus();
  };
  return (
    <div className={compact ? "compact-images" : "full-images"}>
      {!compact && (
        <p>
          {mod.assets.length}개 파일 · {mod.root}
        </p>
      )}
      {!mod.assets.length && <p>이 폴더에는 볼 수 있는 이미지가 없어요.</p>}
      <div className="image-grid">
        {(compact ? (active ? [active] : []) : mod.assets.slice(0, limit)).map(
          (a) => (
            <article className="image-card" key={a.path}>
              {!compact && <strong>{mod.name}</strong>}
              {a.kind === "xnb" ? (
                <p>XNB 파일은 미리 볼 수 없어요.</p>
              ) : (
                <Preview
                  asset={a}
                  showSize={!compact}
                  onOpen={() => {
                    trigger.current = document.activeElement as HTMLElement;
                    setOpened(a);
                  }}
                />
              )}
              {!compact && (
                <>
                  <code>{a.path}</code>
                  <small>{imageHint(a.hint)}</small>
                </>
              )}
              {onCover && a.kind === "image" && (
                <button onClick={() => onCover(a.path)}>
                  {cover === a.path ? "대표 이미지" : "대표 이미지 지정"}
                </button>
              )}
            </article>
          ),
        )}
      </div>
      {compact && imageAssets.length > 1 && (
        <div className="image-thumbnails">
          {imageAssets.slice(0, 12).map((a) => (
            <button
              key={a.path}
              aria-label={a.path + " 이미지 선택"}
              aria-pressed={active?.path === a.path}
              onClick={() => setActivePath(a.path)}
            >
              <AssetThumb asset={a} alt="" />
            </button>
          ))}
        </div>
      )}
      {compact && (
        <details className="all-images">
          <summary>모든 이미지 · {mod.assets.length}개</summary>
          <Images mod={mod} onCover={onCover} cover={cover} />
        </details>
      )}
      {!compact && limit < mod.assets.length && (
        <button onClick={() => setLimit((n) => n + 36)}>이미지 더 보기</button>
      )}
      <dialog
        ref={dialog}
        onKeyDown={(e) => e.stopPropagation()}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        <div className="toolbar">
          <strong>{opened?.path}</strong>
          <button onClick={close}>닫기</button>
        </div>
        <div className="toolbar">
          {[1, 2, 4, 8].map((n) => (
            <button
              key={n}
              aria-pressed={zoom === n}
              onClick={() => setZoom(n)}
            >
              {n}배
            </button>
          ))}
          <label>
            배경{" "}
            <select value={bg} onChange={(e) => setBg(e.target.value)}>
              <option value="check">체크</option>
              <option value="white">흰색</option>
              <option value="black">검은색</option>
            </select>
          </label>
        </div>
        <div className={"zoom-view " + bg}>
          {url && <ZoomImage url={url} zoom={zoom} />}
        </div>
      </dialog>
    </div>
  );
}
function ZoomImage({ url, zoom }: { url: string; zoom: number }) {
  const [width, setWidth] = useState(0);
  return (
    <img
      src={url}
      alt="모드 이미지 원본 확대"
      onLoad={(e) => setWidth(e.currentTarget.naturalWidth)}
      style={{
        width: width ? width * zoom : undefined,
        maxWidth: "none",
        imageRendering: "pixelated",
      }}
    />
  );
}
