import { useEffect, useRef } from "react";
import type { GardenSave } from "../core/saveFile";
export function ImportSaveDialog({
  save,
  conflicts,
  busy,
  onConfirm,
  onClose,
}: {
  save: GardenSave;
  conflicts: number;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="save-import-dialog"
      aria-labelledby="save-import-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <h2 id="save-import-title">저장파일 불러오기</h2>
      <p>
        {new Date(save.exportedAt).toLocaleString("ko-KR")}에 내보낸 파일이에요.
      </p>
      <dl className="mod-facts">
        <div>
          <dt>모드 목록</dt>
          <dd>{save.lastViewed?.mods.length ?? 0}개</dd>
        </div>
        <div>
          <dt>모드별 기록</dt>
          <dd>{save.notes.length}개</dd>
        </div>
        <div>
          <dt>즐겨찾기</dt>
          <dd>{save.notes.filter((n) => n.value.favorite).length}개</dd>
        </div>
        <div>
          <dt>카테고리</dt>
          <dd>
            {
              new Set(
                save.notes.map((n) => n.value.customCategory).filter(Boolean),
              ).size
            }
            개
          </dd>
        </div>
      </dl>
      <p>
        {conflicts
          ? `이미 기록이 있는 모드 ${conflicts}개의 메모·사용법·출처·대표 이미지·카테고리·즐겨찾기를 이 파일의 내용으로 바꿔요.`
          : "이 파일에 담긴 모드별 기록을 추가해요."}{" "}
        파일에 없는 모드의 기록은 유지해요.
      </p>
      {save.lastViewed && (
        <p>
          현재 목록은 저장파일의 모드 목록으로 바뀌어요. 이미지를 보려면 Mods
          폴더를 다시 연결해 주세요.
        </p>
      )}
      <div className="toolbar">
        <button disabled={busy} onClick={onClose}>
          취소
        </button>
        <button className="primary" disabled={busy} onClick={onConfirm}>
          {busy ? "불러오는 중" : "불러오기"}
        </button>
      </div>
    </dialog>
  );
}
