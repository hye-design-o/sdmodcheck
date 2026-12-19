/** 화면 문구만 변환합니다. 분석 결과와 분류에 쓰는 값은 유지합니다. */
export function label(value: string): string {
  return (
    (
      {
        DLL: "일반 모드",
        팩: "콘텐츠 팩",
        "로드 성공": "정상 로드",
        "로드 실패": "실행 실패",
        발견: "모드 발견",
        "확인 불가": "정보 없음",
        "누락·로드 실패": "누락·실행 실패",
        "자동 보정": "자동 수정",
        "선택 연동": "선택 모드",
        로드: "불러오기",
      } as Record<string, string>
    )[value] ?? value
  );
}

export function prerequisiteCopy(value: string): string {
  const messages: Record<string, string> = {
    "확인 필요 · 중복 ID":
      "같은 모드가 여러 폴더에 있어요. 설치 경로를 확인해 주세요.",
    "로드 실패 · 첫 실패 원인 확인":
      "모드를 불러오지 못했어요. 모드 상세에서 오류를 확인해 주세요.",
    "로그 당시 누락 · 현재 폴더 발견":
      "로그에는 없지만 연결한 폴더에는 있어요. 새 로그로 확인해 주세요.",
    "로그에서 누락 확인": "이 로그에서는 필요한 선행 모드를 찾지 못했어요.",
    "확인 필요 · 버전 비교 불가":
      "버전을 비교하기 어려워요. 모드 배포 글에서 필요한 버전을 확인해 주세요.",
    "확인 필요 · 로그와 폴더 버전 다름":
      "게임 실행 당시와 폴더의 모드 버전이 달라요. 새 로그로 확인해 주세요.",
    "폴더에서 확인": "연결한 폴더에 있어요.",
    "로그 로드 성공 · 연결 범위에서 미확인":
      "게임에서는 불러왔지만, 연결한 폴더에서 찾을 수 없어요.",
    "로그 로드 성공": "게임에서 정상적으로 불러왔어요.",
    "연결 범위에서 미확인": "연결한 폴더에서 찾을 수 없어요.",
    "확인 불가": "로그에 정보가 없어요. Mods 폴더를 연결해 주세요.",
  };
  return (
    messages[value] ??
    value.replace(
      /^확인 필요 · (.+), 최소 (.+)$/,
      "설치 버전은 $1이에요. $2 이상으로 업데이트해 주세요.",
    )
  );
}

export function imageHint(value?: string): string {
  if (!value) return "모드에 포함된 이미지";
  return value
    .replace(/^Load · /, "불러오기 · ")
    .replace(/^EditImage · /, "이미지 수정 · ")
    .replace(/^EditData · /, "데이터 수정 · ")
    .replace("파일 후보 (실제 적용 미확인)", "리텍 이미지 후보")
    .replace("선택형 팩", "AT 리텍")
    .replace("게임 내 선택 미확인", "선택한 리텍은 게임에서 확인해 주세요.")
    .replace(/조건 확인 필요 \{.*\}/, "모드 설정에 따라 적용돼요.");
}

export function issueTitle(value: string): string {
  return value
    .replace("필수 선행 ", "선행 모드 ")
    .replace("로드 실패", "실행 실패")
    .replace("지도 자동 보정", "지도 자동 수정")
    .replace("원본 변경 감지", "게임 파일 변경");
}
