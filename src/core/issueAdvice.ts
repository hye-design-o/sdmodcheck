import type { Issue } from "./model";
import { issueTitle } from "./copy";

export const priorities = [
  "해결 필요",
  "확인 필요",
  "참고사항",
  "자동 보정 완료",
] as const;
export type Priority = (typeof priorities)[number];
export interface IssueAdvice {
  rule: string;
  priority: Priority;
  title: string;
  summary: string;
  action: string;
}
/** Interpret explicit evidence only. Keep the original issue and log unchanged. */
export function explainIssue(issue: Issue): IssueAdvice {
  const text = issue.detail;
  const failed = issue.severity === "실행 실패";
  const result = (
    rule: string,
    priority: Priority,
    title: string,
    summary: string,
    action: string,
  ): IssueAdvice => ({ rule, priority, title, summary, action });
  if (issue.mapCorrection) {
    const correction = issue.mapCorrection;
    return result(
      "map-correction", "자동 보정 완료",
      `${correction.packs.length ? correction.packs.join(", ") + " — " : ""}맵 자동 보정`,
      correction.tilesheets.length
        ? "맵에 필요한 타일시트가 빠져 있어 SMAPI가 보완했어요."
        : "SMAPI가 맵을 자동으로 보정했어요. 이 로그에서는 대상 맵과 보정 내용을 확인할 수 없어요.",
      "현재 조치할 필요가 없어요.",
    );
  }
  if (issue.missingId)
    return result(
      "missing-dependency",
      "해결 필요",
      issueTitle(issue.title),
      "이 모드에 필요한 선행 모드가 없어 실행하지 못했어요.",
      "아래 선행 모드를 설치한 뒤 SMAPI로 게임을 다시 실행해 주세요.",
    );
  if (
    /multiple copies of (?:this |the )?mod installed|duplicate (?:mod|unique ?id)|same unique ?id/i.test(
      text,
    )
  )
    return result(
      "duplicate-install",
      "해결 필요",
      "같은 모드가 여러 번 설치됐어요",
      "같은 모드가 여러 폴더에 있어서 정상적으로 불러올 수 없어요.",
      "Mods 폴더에서 중복된 모드를 확인하고, 사용할 버전 하나만 남겨 주세요. 다른 사본은 Mods 밖에 보관해도 돼요.",
    );
  if (
    failed &&
    /no longer compatible|isn't compatible|not compatible|requires (?:SMAPI|Stardew Valley)|needs a newer version|outdated/i.test(
      text,
    )
  )
    return result(
      "incompatible-version",
      "해결 필요",
      "모드 버전이 맞지 않아요",
      "현재 게임이나 SMAPI 버전에서 이 모드를 실행할 수 없어요.",
      "모드 배포 글에서 현재 게임 버전에 맞는 파일과 필요한 SMAPI 버전을 확인해 주세요.",
    );
  if (failed && /needs the '.+' mod, which couldn't be loaded/i.test(text))
    return result(
      "dependency-failed",
      "해결 필요",
      "선행 모드가 실행되지 않았어요",
      "필요한 선행 모드를 불러오지 못해 이 모드도 실행되지 않았어요.",
      "선행 모드의 오류를 먼저 해결한 뒤 게임을 다시 실행해 주세요.",
    );
  if (
    /failed to save|error (?:while )?saving|could not save|couldn't save/i.test(
      text,
    )
  )
    return result(
      "save-failed",
      "해결 필요",
      "게임을 저장하지 못했어요",
      "저장 중 오류가 기록됐어요. 최근 진행 내용이 저장되지 않았을 수 있어요.",
      "세이브를 백업하고 저장 공간과 파일 접근 권한을 확인해 주세요. 최근 추가한 모드의 공지에서 저장 관련 문제가 있는지도 확인해 주세요.",
    );
  if (issue.runtime)
    return result(
      "mod-settings",
      "확인 필요",
      issue.title,
      issue.detail,
      "문제가 생긴 항목을 건너뛰고 다른 설정을 사용해 보세요. 관련 모드와 선행 모드의 업데이트를 확인해 주세요.",
    );
  if (failed)
    return result(
      "load-failed",
      "해결 필요",
      issueTitle(issue.title),
      "이번 실행에서는 이 모드를 불러오지 못했어요.",
      "모드 배포 글의 설치 방법, 필요한 선행 모드와 지원 버전을 확인해 주세요. 재설치 전에는 기존 설정을 백업해 주세요.",
    );
  if (
    issue.severity === "자동 보정" ||
    /^WARNING: Mismatched UI Mode Push\/Pop counts\. Correcting\.?$/i.test(
      text.trim(),
    )
  )
    return result(
      "automatic-correction",
      "자동 보정 완료",
      "화면·지도 자동 보정",
      "화면이나 지도에서 발견한 문제를 게임 또는 SMAPI가 자동으로 보정했어요.",
      "정상적으로 보인다면 별도로 할 일은 없어요. 같은 문제가 반복되면 관련 모드의 업데이트를 확인해 주세요.",
    );
  if (issue.severity === "주의" && /modified or corrupted/i.test(text))
    return result(
      "original-files",
      "참고사항",
      "게임 원본 파일이 바뀌었어요",
      "설치된 게임 파일이 원본과 달라요. 직접 덮어쓴 리텍도 여기에 포함돼요.",
      "직접 변경한 리텍이라면 그대로 사용해도 돼요. 의도한 변경이 아니고 게임에 문제가 있다면 게임 파일 복구를 확인해 주세요.",
    );
  if (issue.severity === "주의" && /(?:Changed save serializer|These mods change the save serializer)/i.test(text)) {
    const names = [...new Set(text.split("\n").flatMap((line) => {
      const match = line.trim().match(/^-\s+(.+)$/);
      return match ? [match[1]] : [];
    }))];
    return result(
      "save-format",
      "참고사항",
      `${names.length ? names.join(", ") + " — " : ""}세이브 파일 관련 주의`,
      "이 모드는 게임의 저장 방식을 변경해요. 사용 중인 세이브에서 모드를 삭제하면 저장 파일을 불러오지 못할 수 있어요.",
      "현재 조치할 필요가 없어요.",
    );
  }
  if (issue.severity === "업데이트")
    return result(
      "update",
      "참고사항",
      issueTitle(issue.title),
      issue.detail,
      "모드 배포 글에서 변경 사항과 호환 버전을 확인한 뒤 업데이트해 주세요.",
    );
  if (
    /config(?:\.json|uration)|ConfigSchema/i.test(text) &&
    /invalid|failed|could not|couldn't|error|exception/i.test(text)
  )
    return result(
      "invalid-config",
      "확인 필요",
      "모드 설정을 읽지 못했어요",
      "설정 파일의 내용이나 값이 모드에서 기대하는 형식과 달라요.",
      "게임을 종료하고 설정 파일을 백업한 뒤, 배포 글의 설정 예시와 비교해 주세요. 직접 수정했다면 최근 변경을 먼저 확인해 주세요.",
    );
  const cp =
    issue.source === "Content Patcher" ||
    issue.title.startsWith("Content Patcher ");
  if (
    cp &&
    /could not apply|couldn't apply|can't apply|failed to apply|error (?:loading|applying)|invalid (?:patch|token)|could not load/i.test(
      text,
    )
  )
    return result(
      "patch-failed",
      "확인 필요",
      "일부 리텍을 적용하지 못했어요",
      "Content Patcher가 리텍의 일부 변경을 적용하지 못했어요. 모드 전체가 실행되지 않았다는 뜻은 아니에요.",
      "해당 리텍과 Content Patcher의 지원 버전을 확인해 주세요. 파일을 직접 수정했다면 최근 변경과 빠진 이미지 파일도 확인해 주세요.",
    );
  if (
    /JsonReaderException|JsonSerializationException|invalid JSON|not valid JSON|error parsing JSON/i.test(
      text,
    )
  )
    return result(
      "invalid-json",
      "확인 필요",
      "모드 파일 내용을 읽지 못했어요",
      "모드 파일의 문장 형식이 맞지 않아 내용을 읽을 수 없어요.",
      "직접 수정한 파일은 백업본과 비교해 주세요. 수정하지 않았다면 배포 파일의 압축을 다시 풀어 누락된 파일이 없는지 확인해 주세요.",
    );
  if (
    /FileNotFoundException|DirectoryNotFoundException|could not find (?:file|a part of the path)/i.test(
      text,
    )
  )
    return result(
      "missing-file",
      "확인 필요",
      "모드에 필요한 파일을 찾지 못했어요",
      "모드가 읽으려는 파일이나 폴더가 없어요.",
      "모드 압축을 모두 풀었는지 확인해 주세요. 기존 설정은 백업하고 같은 버전의 배포 파일과 비교해 주세요.",
    );
  return result(
    "unknown",
    "확인 필요",
    issueTitle(issue.title),
    issue.severity === "게임 중 오류"
      ? "게임 실행 중 오류가 기록됐어요. 이 기록만으로 정확한 원인은 아직 알 수 없어요."
      : "모드가 확인할 내용을 남겼어요. 이 기록만으로 게임에 어떤 영향이 있는지 알기 어려워요.",
    "문제가 생긴 화면이나 동작을 확인하고 최근 추가·수정한 모드의 지원 버전과 공지를 살펴보세요. 해결되지 않으면 로그 원문을 모드 제작자에게 전달해 주세요.",
  );
}
