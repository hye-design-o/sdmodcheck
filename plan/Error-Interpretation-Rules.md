# 오류 해석 규칙

구현: `src/core/issueAdvice.ts`. 원문과 기존 로드 성공·실패 판정은 유지하고, 화면에 보여줄 중요도·설명·다음 행동을 별도로 계산합니다.

## 중요도

| 구분 | 기준 |
| --- | --- |
| 해결 필요 | 모드 실행 실패, 선행 누락·실행 실패, 중복 설치, 버전 불일치, 저장 실패 |
| 확인 필요 | 일부 리텍 실패, 모드 설정 오류, 파일 읽기 실패, 원인을 특정하지 못한 오류·경고 |
| 참고사항 | 원본 파일 변경 안내, 저장 방식 변경 안내, 업데이트 |
| 자동해결 | 지도 보정 또는 화면 UI 자동 보정이 실제 로그에 기록된 경우 |

저장 방식 변경 안내와 저장 실패는 다릅니다. 원본 변경·저장 방식 안내도 ERROR이면 단순 참고사항으로 내리지 않습니다. 모드 전체의 로드 실패는 설정 파일 문제라는 이유로 중요도를 낮추지 않습니다.

## 등록한 유형

| 규칙 | 확인하는 근거 | 사용자에게 안내할 행동 |
| --- | --- | --- |
| missing-dependency | 파서가 확인한 선행 모드 누락 ID | 필요한 선행 모드 설치 후 재실행 |
| duplicate-install | multiple copies, duplicate mod/UniqueID 등 명시적 중복 기록 | 사용할 사본 하나만 Mods에 남기기 |
| incompatible-version | 실행 실패와 호환 불가·필요 버전 기록 | 게임·SMAPI·모드 지원 버전 확인 |
| dependency-failed | 필요한 모드를 불러오지 못했다는 기록 | 선행 모드 오류부터 해결 |
| save-failed | 저장 실패를 명시한 기록 | 세이브 백업, 공간·권한·관련 모드 공지 확인 |
| mod-settings | 기존 GMCM 설정 메뉴 오류 진단 | 해당 설정을 건너뛰고 관련 모드 확인 |
| load-failed | 그 밖의 모드 로드 실패 | 설치 방법·선행·지원 버전 확인 |
| automatic-correction | Fixed broken map replacement 또는 정확한 UI 보정 문구 | 정상 표시되면 별도 작업 불필요 |
| original-files | WARN의 modified or corrupted 안내 | 직접 적용한 리텍인지 확인 |
| save-format | WARN의 save serializer 안내 | 모드 삭제 전 세이브 백업·삭제 안내 확인 |
| update | 파서의 업데이트 정보 | 배포 글의 변경 사항·호환 버전 확인 |
| invalid-config | 설정 파일·ConfigSchema와 명시적 읽기·값 오류 | 설정 백업 후 배포 글의 예시와 비교 |
| patch-failed | Content Patcher가 남긴 적용·읽기 실패 | 리텍·CP 버전과 빠진 파일 확인 |
| invalid-json | JSON 구문·변환 오류 | 직접 수정한 내용 또는 압축 해제 상태 확인 |
| missing-file | 명시적 파일·폴더 없음 예외 | 배포 파일 누락·압축 해제 상태 확인 |
| unknown | 등록 규칙에 해당하지 않는 오류·경고 | 최근 변경·실제 증상 확인, 필요 시 제작자에게 원문 전달 |

## 확장 원칙

- 모드 이름이 비슷하다는 이유로 오류를 연결하지 않습니다. 알려진 ID·발생 위치·명시적 메시지를 사용합니다.
- 각 타임스탬프의 경고는 별도 항목으로 유지합니다. 서로 다른 내용이 합쳐져 중요도가 낮아지지 않게 합니다. 한 오류에 이어지는 호출 기록은 같은 원문에 보존합니다.
- 자동해결 표시를 ERROR가 사라졌다는 의미로 사용하지 않습니다. 모드 설정 오류 직후 UI가 보정돼도 원래 설정 오류는 확인 필요로 남깁니다.
- 새 규칙에는 식별자, 실제로 확인할 로그 조건, 설명, 다음 행동과 긍정·오탐 방지 테스트를 함께 추가합니다.
- 이 기능은 알려진 메시지 해석입니다. 게임 실행 결과나 모든 오류의 원인을 판정하는 기능은 아닙니다.
- 사용자 원본 파일을 외부로 보내거나 외부 분석 API를 호출하지 않습니다.

참고: [스타듀밸리 모드 문제 해결 안내](https://stardewvalleywiki.com/Modding:Player_Guide/Troubleshooting), [Json Assets 제작자 문서](https://github.com/spacechase0/StardewValleyMods/blob/develop/framework/JsonAssets/docs/author-guide.md). 실제 판정 조건은 위 구현과 저장소 테스트가 기준입니다.
