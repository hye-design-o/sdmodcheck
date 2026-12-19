import { useEffect, useRef, useState } from "react";
import type { LocalAsset } from "../core/model";
import { Icon, type IconName } from "./Icon";
export function AssetThumb({
  asset,
  alt,
  icon = "sprout",
}: {
  asset?: LocalAsset;
  alt: string;
  icon?: IconName;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [url, setUrl] = useState(""),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    setUrl("");
    setFailed(false);
    if (!asset) return;
    let url = "";
    const observer = new IntersectionObserver(
      (items) => {
        if (items.some((i) => i.isIntersecting) && !url) {
          url = URL.createObjectURL(asset.file);
          setUrl(url);
          observer.disconnect();
        }
      },
      { rootMargin: "80px" },
    );
    if (ref.current) observer.observe(ref.current);
    return () => {
      observer.disconnect();
      if (url) URL.revokeObjectURL(url);
    };
  }, [asset]);
  return (
    <span className={"asset-thumb " + (!asset ? "no-art" : "")} ref={ref}>
      {url && !failed ? (
        <img src={url} alt={alt} onError={() => setFailed(true)} />
      ) : (
        <>
          <Icon name={failed ? "image" : icon} size={44} />
          <span>
            {failed
              ? "이미지를 열 수 없어요"
              : asset
                ? "불러오는 중"
                : "미리보기 없음"}
          </span>
        </>
      )}
    </span>
  );
}
