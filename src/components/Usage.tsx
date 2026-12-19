import type { ReactNode } from "react";
import type { UsageInfo, UsageSetting } from "../core/model";
import { safeUrl } from "../core/storage";
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const pattern = /!?\[([^\]]*)\]\(([^)]+)\)/g;
  let end = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index!;
    out.push(text.slice(end, index));
    const url = safeUrl(match[2]);
    out.push(
      match[0].startsWith("!") ? (
        <span key={index}>{match[1] || "설명 이미지"}</span>
      ) : url ? (
        <a key={index} href={url} target="_blank" rel="noreferrer">
          {match[1] || url}
        </a>
      ) : (
        match[1]
      ),
    );
    end = index + match[0].length;
  }
  out.push(text.slice(end));
  return out;
}
function Document({ text }: { text: string }) {
  return (
    <div className="usage-document">
      {text.split(/\r?\n/).map((line, i) => {
        if (/^#{1,6}\s/.test(line))
          return <h4 key={i}>{inline(line.replace(/^#{1,6}\s+/, ""))}</h4>;
        if (/^\s*[-*+]\s+/.test(line))
          return <p key={i}>• {inline(line.replace(/^\s*[-*+]\s+/, ""))}</p>;
        if (/^```/.test(line)) return null;
        return line.trim() ? <p key={i}>{inline(line)}</p> : null;
      })}
    </div>
  );
}
function SettingList({ settings }: { settings: UsageSetting[] }) {
  return (
    <dl className="usage-settings">
      {settings.map((setting) => (
        <div key={setting.key}>
          <dt>
            {setting.label}
            {setting.isDefault && <small>기본 설정</small>}
          </dt>
          <dd>
            {setting.isShortcut ? (
              <kbd>{setting.value}</kbd>
            ) : (
              <strong>{setting.value}</strong>
            )}
            {setting.description && <p>{setting.description}</p>}
            {!!setting.choices?.length && (
              <small>선택 가능: {setting.choices.join(" · ")}</small>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
export function Usage({
  info,
  memo,
  canSave,
  dirty,
  onChange,
  onSave,
  connected,
  onConnect,
}: {
  info?: UsageInfo;
  memo: string;
  canSave: boolean;
  dirty: boolean;
  onChange: (value: string) => void;
  onSave: () => void;
  connected: boolean;
  onConnect: () => void;
}) {
  const keys = info?.settings.filter((s) => s.isShortcut) ?? [];
  const settings = info?.settings.filter((s) => !s.isShortcut) ?? [];
  return (
    <div className="usage">
      {!connected && (
        <div className="notice">
          <p>Mods 폴더를 연결하면 설명서와 단축키를 볼 수 있어요.</p>
          <button onClick={onConnect}>Mods 폴더 연결</button>
        </div>
      )}
      {!!info?.documents.length && (
        <section aria-label="모드 설명서">
          <h3>모드 설명서</h3>
          {info.documents.map((doc, i) => (
            <details key={doc.path} open={i === 0}>
              <summary>{doc.path}</summary>
              <Document text={doc.text} />
            </details>
          ))}
        </section>
      )}
      {!!keys.length && (
        <section>
          <h3>단축키</h3>
          <SettingList settings={keys} />
        </section>
      )}
      {!!settings.length && (
        <section>
          <h3>현재 설정</h3>
          <SettingList settings={settings} />
        </section>
      )}
      {!!info?.settings.length && (
        <p className="usage-help">
          연결한 폴더의 설정이에요. 바꾸려면 게임의 모드 설정이나 해당 모드의
          설정 파일을 수정해 주세요.
        </p>
      )}
      {!!info?.links.length && (
        <section>
          <h3>모드 배포처</h3>
          <div className="toolbar">
            {info.links.map((link) => (
              <a
                href={link.url}
                key={link.url}
                target="_blank"
                rel="noreferrer"
              >
                {link.label}
              </a>
            ))}
          </div>
        </section>
      )}
      {info?.warnings.map((w) => (
        <p className="notice" key={w}>
          {w}
        </p>
      ))}
      {canSave && (
        <section>
          <h3>내 사용법</h3>
          <label htmlFor="usage-memo">
            기억할 사용법
            <textarea
              id="usage-memo"
              value={memo}
              placeholder="자주 쓰는 단축키나 사용 팁을 적어 두세요."
              onChange={(e) => onChange(e.target.value)}
            />
          </label>
          <button className="primary" onClick={onSave}>
            사용법 저장하고 파일 내보내기{dirty ? " · 변경 있음" : ""}
          </button>
        </section>
      )}
      {!!info?.raw.length && (
        <details className="usage-raw">
          <summary>원본 데이터 상세 보기</summary>
          {info.raw.map((file) => (
            <details key={file.path}>
              <summary>{file.path}</summary>
              <pre>{file.text}</pre>
            </details>
          ))}
        </details>
      )}
    </div>
  );
}
