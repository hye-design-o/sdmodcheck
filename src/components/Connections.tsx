import { GardenMark, Icon } from "./Icon";
export function Connections({
  home,
  disabled,
  onLog,
  onMods,
  onImport,
  onDrop,
  onCalculator,
}: {
  home: boolean;
  disabled: boolean;
  onLog: () => void;
  onMods: () => void;
  onImport: () => void;
  onDrop: (file: File) => void;
  onCalculator: () => void;
}) {
  if (!home) return null;
  return (
    <main
      className="empty connection-home"
      aria-label="정보 연결"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const file = e.dataTransfer.files[0];
        if (file) onDrop(file);
      }}
    >
      <div className="welcome-mark">
        <GardenMark />
      </div>
      <h2>내 모드와 농장을 연결해 주세요.</h2>
      <p>확인하고 싶은 정보부터 불러오면 돼요.</p>
      <div className="connection-buttons">
        <button
          className="primary welcome-upload"
          disabled={disabled}
          onClick={onLog}
        >
          <Icon name="upload" />
          SMAPI 로그 불러오기
        </button>
        <button disabled={disabled} onClick={onMods}>
          <Icon name="folder" />
          Mods 폴더 연결
        </button>
        <button disabled={disabled} onClick={onCalculator}>
          <Icon name="sprout" />
          효율 계산기
        </button>
        <button disabled={disabled} onClick={onImport}>
          저장파일 불러오기
        </button>
      </div>
      <small>
        파일은 외부로 전송되지 않아요. 로그 파일은 여기에 끌어다 놓아도 돼요.
      </small>
    </main>
  );
}
