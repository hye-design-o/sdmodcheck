# 오류 해석 규칙

구현: `src/core/issueAdvice.ts`. 원문과 기존 로드 성공·실패 판정은 유지하고, 화면에 보여줄 중요도·설명·다음 행동을 별도로 계산합니다.

## 중요도

| 구분 | 기준 |
| --- | --- |
| 해결 필요 | 모드 실행 실패, 선행 누락·실행 실패, 중복 설치, 버전 불일치, 저장 실패 |
| 확인 필요 | 일부 리텍 실패, 모드 설정 오류, 파일 읽기 실패, 원인을 특정하지 못한 오류·경고 |
| 참고사항 | 원본 파일 변경 안내, 저장 방식 변경 안내, 업데이트 |
| 자동 보정 완료 | 지도 보정 또는 화면 UI 자동 보정이 실제 로그에 기록된 경우 |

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
| map-correction | SMAPI fixed maps loaded by this mod 및 관련 TRACE 보정·로드 기록 | 현재 조치 불필요, 대상과 보정 내용 확인 |
| automatic-correction | 그 밖의 Fixed broken map replacement 또는 정확한 UI 보정 문구 | 정상 표시되면 별도 작업 불필요 |
| original-files | WARN의 modified or corrupted 안내 | 직접 적용한 리텍인지 확인 |
| save-format | WARN의 Changed save serializer / These mods change the save serializer 안내 | 세이브 파일 관련 주의, 현재 조치 불필요 |
| update | 파서의 업데이트 정보 | 배포 글의 변경 사항·호환 버전 확인 |
| invalid-config | 설정 파일·ConfigSchema와 명시적 읽기·값 오류 | 설정 백업 후 배포 글의 예시와 비교 |
| patch-failed | Content Patcher가 남긴 적용·읽기 실패 | 리텍·CP 버전과 빠진 파일 확인 |
| invalid-json | JSON 구문·변환 오류 | 직접 수정한 내용 또는 압축 해제 상태 확인 |
| missing-file | 명시적 파일·폴더 없음 예외 | 배포 파일 누락·압축 해제 상태 확인 |
| unknown | 등록 규칙에 해당하지 않는 오류·경고 | 최근 변경·실제 증상 확인, 필요 시 제작자에게 원문 전달 |

## 맵 자동 보정 근거 연결

구현: `src/core/mapCorrections.ts`.

- WARN의 `SMAPI fixed maps loaded by this mod to prevent errors.`를 인식합니다. 상세 TRACE가 없어도 보정 완료 사실은 표시하되 대상 맵·팩·누락 원인은 알 수 없다고 안내합니다.
- SMAPI TRACE의 `Fixed broken map replacement: 로더 loaded '맵' without a required tilesheet (id: ..., source: ...).`에서 로더·맵·타일시트 ID·이미지 경로를 추출합니다.
- 앞뒤 40줄 이내, 같은 로그 시각, 같은 로더·맵인 SMAPI TRACE `loaded asset ... (for the '팩 이름' content pack)` 기록만 연결 후보로 봅니다. 맵 경로는 대소문자와 슬래시를 정규화합니다.
- 후보의 팩 이름이 하나일 때만 표시합니다. 여러 팩 후보가 있으면 가장 가까운 줄이라는 이유로 하나를 선택하지 않습니다. 팩 이름이 모드 목록에서 유일하게 일치할 때만 관련 모드 키를 연결합니다.
- 같은 로더·대상 맵의 보정은 하나로 묶고 타일시트 목록은 중복 제거합니다. 반복 발생을 포함한 경고·보정·로드 근거 줄 번호를 모두 보존합니다. 관련 없는 ERROR는 유지합니다.
- 이 시간·거리 범위를 벗어난 기록은 확정 연결하지 않습니다. 로그 시각만으로 모든 모드의 인과관계를 판단하지 않습니다.
- 자동 보정 완료는 참고사항과 함께 기본 접힘 상태로 표시합니다.

로그 형식 참고: [Stardew Valley 포럼의 보정 로그 예시](https://forums.stardewvalley.net/threads/modded-map-seemingly-loading-just-fine-but-smapi-warnings-are-telling-me-its-broken.48722/).

## 확장 원칙

- 모드 이름이 비슷하다는 이유로 오류를 연결하지 않습니다. 알려진 ID·발생 위치·명시적 메시지를 사용합니다.
- 같은 주체·WARN 수준에서 제목 뒤에 이어지는 들여쓴 설명·목록·구분선은 한 경고로 묶습니다. 저장 방식 안내의 알려진 후속 문장은 들여쓰기가 없는 발췌도 지원합니다. 새 제목, 다른 주체·수준의 메시지는 분리합니다.
- 구분선과 빈 메시지를 독립 경고로 만들지 않습니다. 경고에 속한 구분선·빈 줄은 원본 줄 번호와 함께 유지합니다.
- 주체·심각도·내용이 같은 반복 경고 및 자동 보정은 하나로 합칩니다. 공백·줄바꿈·구분선 차이만 정규화하며, 대상 파일이나 원인 문장이 다르면 유지합니다. 병합 시 모든 발생 위치의 원본 줄 번호를 보존합니다. ERROR와 GMCM 예외 횟수 집계는 기존 규칙을 유지합니다.
- 저장 방식 안내는 목록의 모드 이름을 제목에 표시하고 삭제 시 불러오지 못할 가능성과 현재 조치가 필요 없음을 안내합니다. 단순히 save serializer라는 단어가 있다는 이유로 실패 메시지를 참고사항으로 내리지 않습니다.
- 자동해결 표시를 ERROR가 사라졌다는 의미로 사용하지 않습니다. 모드 설정 오류 직후 UI가 보정돼도 원래 설정 오류는 확인 필요로 남깁니다.
- 새 규칙에는 식별자, 실제로 확인할 로그 조건, 설명, 다음 행동과 긍정·오탐 방지 테스트를 함께 추가합니다.
- 이 기능은 알려진 메시지 해석입니다. 게임 실행 결과나 모든 오류의 원인을 판정하는 기능은 아닙니다.
- 사용자 원본 파일을 외부로 보내거나 외부 분석 API를 호출하지 않습니다.

참고: [스타듀밸리 모드 문제 해결 안내](https://stardewvalleywiki.com/Modding:Player_Guide/Troubleshooting), [Json Assets 제작자 문서](https://github.com/spacechase0/StardewValleyMods/blob/develop/framework/JsonAssets/docs/author-guide.md). 실제 판정 조건은 위 구현과 저장소 테스트가 기준입니다.
