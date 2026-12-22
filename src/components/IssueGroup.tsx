import type { ReactNode } from "react";
import type { Priority } from "../core/issueAdvice";

export function IssueGroup({ priority, count, children }: {
  priority: Priority;
  count: number;
  children: ReactNode;
}) {
  const title = <h2 className="issue-group-title">{priority} <span>{count}</span></h2>;
  if (priority !== "참고사항" && priority !== "자동 보정 완료")
    return <section>{title}{children}</section>;
  return (
    <details className="issue-group-collapsed">
      <summary>
        {title}
        <span className="issue-group-hint">
          {priority === "자동 보정 완료" ? "자동으로 보정된 내용이에요." : "필요할 때 확인해도 돼요."}
        </span>
      </summary>
      <div className="issue-group-content">{children}</div>
    </details>
  );
}
