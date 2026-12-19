import type { Issue, Mod } from "../core/model";
import type { ReactNode } from "react";
export function RuntimeIssue({
  issue,
  mod,
  onOpen,
  onCopy,
  evidence,
}: {
  issue: Issue;
  mod?: Mod;
  onOpen: (key: string) => void;
  onCopy: (value: string) => void;
  evidence: (lines: number[]) => ReactNode;
}) {
  const r = issue.runtime!;
  return (
    <article className="panel runtime-issue">
      <span className="issue-priority" data-priority="확인 필요">
        확인 필요
      </span>
      <small>모드 설정</small>
      <h3>{issue.title}</h3>
      <p>{issue.detail}</p>
      <p>
        설정 {r.items.length}개 · 오류 {r.count}회
      </p>
      <ul>
        {r.items.map((item) => (
          <li key={item.key}>
            {item.label} — {item.times.join(", ")}, {item.count}회
          </li>
        ))}
      </ul>
      <h4>어떻게 하면 되나요?</h4>
      {mod?.framework === "AT" ? (
        <p>
          문제가 생긴 항목을 건너뛰고 다른 설정을 사용해 보세요. 문제가 계속되면
          게임을 종료한 뒤 이 AT 팩만 Mods 밖으로 잠시 옮겨 다른 설정도 열리는지
          확인해 주세요. 테스트 중에는 농장을 저장하지 마세요.
        </p>
      ) : (
        <p>
          문제가 생긴 항목을 건너뛰고 다른 설정을 사용해 보세요. 최근 바꾼
          모드의 설정과 업데이트를 확인해 주세요.
        </p>
      )}
      <div className="toolbar">
        {mod && <button onClick={() => onOpen(mod.key)}>관련 모드 보기</button>}
        {mod?.path && (
          <button onClick={() => onCopy(mod.path!)}>폴더 경로 복사</button>
        )}
      </div>
      {!!r.relatedLines.length && (
        <details>
          <summary>관련 기록 · 화면 자동 수정</summary>
          <p>
            오류 직후 화면을 자동으로 수정한 경고가 함께 기록됐어요. 로그
            원문에서 확인할 수 있어요.
          </p>
        </details>
      )}
      {evidence(issue.lines)}
    </article>
  );
}
