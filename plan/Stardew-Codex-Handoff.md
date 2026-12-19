# 스타듀밸리 모드 라이브러리 · Codex 인수인계

이 파일에는 대화에서 나온 개발 배경과 기획서 v1.2 전문이 함께 들어 있다. 원본 대화와 첨부 파일은 별도로 필요할 때 사용자가 제공한다. 사용자의 현재 요청에 맞춰 검토 또는 구현을 진행한다. 프로젝트 폴더에서 이 문서를 읽는 것만으로 배포나 개발 시작을 요청한 것으로 해석하지 않는다.

## 이 앱을 만들려는 이유

스타듀밸리를 플레이하다가 “이 울타리 무슨 모드였지?”라는 질문이 반복됐다. 폴더명만 봐서는 디자인이 기억나지 않고, 검색하려면 모드의 영문 이름부터 알아야 했다. 그때마다 SMAPI 로그를 ChatGPT에 올려서 모드명과 설치 경로를 찾고, 실제 디자인은 압축 파일과 assets 폴더를 열어 대조했다. 이 과정을 줄이는 것이 목표다.

## 다음 개발자가 알아야 하는 실제 사례

- **울타리** — 한 세션에서 Ali's Lattice Fences가 Fence1을 불러온 뒤 대확장이 같은 대상을 수정했다. Fence5도 Ali's 팩이 불러왔다. 사용자는 이후 두 이미지를 교체할 별도 CP 팩을 요청했다. 과거 로그는 그때의 기록이다. 새 팩이 적용됐는지는 새 실행에서 확인한다.
- **피뢰침** — 전체 제작 기계는 Elegant Craftables로 쓰고, 피뢰침 기본 디자인만 크림색 팩에서 가져오고 싶었다. 꽃잎 디자인은 AT 선택지였다. 같은 물건을 검색해도 기본 외형을 바꾸는 팩과 개별로 칠할 수 있는 디자인을 구분해야 한다. 폴더에 색상 네 가지가 들어 있어도 실제 선택은 한 가지일 수 있다.
- **창문** — Dynamic Windows를 지우려다 이름이 비슷한 DynamicItemSpriteCompositor의 용도를 물었다. 로그에는 Cornucopia 두 팩이 이를 사용하는 흔적이 있었다. 이름 유사도, 사용 흔적, 필수 의존 관계를 구분한다. 사용자에게 실제 설치 경로를 보여주는 이유다.
- **농가** — Seasonal Garden Farmhouse V2의 CP와 DLL이 함께 실패했다. 원하는 답은 빨간 로그 줄 수보다 처음에 무엇이 빠졌고 어디에서 받을 수 있는지였다. 실제 로그 예시는 아래 10장에 있다.
- **꾸미기** — 제작자가 모드를 소개한 카페 글이나 Nexus 주소와 대표 이미지를 직접 저장하고 싶어 했다. 사용자가 선택한 이미지, 폴더에 포함된 이미지, 게임에서 확인된 적용 기록을 구분한다.

## 우선순위와 협업 방식

1. 맥에서 게임 설치 없이 로그 한 개만 열어도 검색과 오류 진단이 가능해야 한다. Mods 폴더 접근은 별도 버튼으로 시작한다.
2. 사용자가 Figma에서 UI/UX를 직접 설계한다. 디자인 결정이 필요한 부분은 실제 제약과 선택지를 짧게 제시하고, 확정된 기능 범위와 구분한다.
3. 윈도우 게임 PC에서 실제 테스트한다. 맥 로컬 개발은 GitHub 연결 전에도 가능하다. GitHub와 Vercel은 계획한 작업 흐름이며 연결 완료 여부는 새 작업 환경에서 확인한다.
4. 확인한 사실과 추정을 구분한다. 먼저 제공된 로그·문서·코드를 확인하고, 같은 확인을 위해 사용자에게 캡처를 반복 요청하지 않는다. 실행 결과와 미검증 항목을 짧게 공유한다.
5. 아래 기획서에 있는 개발 지시는 사용자가 구현을 요청한 시점에 적용한다. 이후 별도 최신 기획서를 받으면 그 버전을 우선한다.

---

# 스타듀밸리 모드 라이브러리 개발 기획서

v1.2 · 2026-12-18 · Codex 구현용 · 한국어 데스크톱 웹앱

## 1. Codex에게 전달할 작업

> 이 문서를 기준으로 1차 버전을 구현해 줘. 저장소의 AGENTS.md, 기존 코드와 실행 방법부터 확인하고 기존 스택과 디자인 시스템을 우선해. 빈 저장소라면 React, TypeScript, Vite로 시작해. 아래 10장의 테스트 데이터를 사용해서 로그 분석부터 선택적 이미지 연결까지 실제로 작동하게 만들어 줘. 구현 후 파서 테스트와 프로덕션 빌드를 실행하고 가능한 브라우저 검증까지 진행해. 완료 시 맥에서 실행하는 명령, 윈도우에서 확인하는 방법, 검증하지 못한 항목을 알려 줘. 배포와 외부 서비스 연결은 별도 요청이 있을 때 진행해.

**사용자가 가장 자주 묻는 질문은 “지금 보이는 이 울타리가 무슨 모드였지?”다.** 모드 이름을 몰라도 게임 속 물건 이름으로 검색하고, 어떤 팩이 어떤 파일에 관여했는지 확인한 뒤 원할 때 실제 이미지를 열어 볼 수 있어야 한다.

### 사용 환경

| 환경 | 사용 방식 |
|---|---|
| Windows 게임 PC | SMAPI 실행 후 로그 선택, 필요할 때 실제 Mods 폴더 연결 |
| 개발용 MacBook | PC에서 가져온 로그로 분석 화면 개발, 일부 모드만 복사한 폴더로 이미지 연결 검증 |
| RG406V | 추후 Android 로그를 PC나 맥으로 옮겨 별도 라이브러리에서 분석. 실제 샘플 확보 후 호환성 확정 |

맥에 게임 설치가 없어도 모든 1차 검증이 가능해야 한다. 브라우저는 실행 중인 기기에서 사용자가 선택한 파일만 읽는다. PC 경로 문자열은 표시용이다. 맥에서 PC 이미지를 보려면 복사한 폴더 또는 맥에 마운트한 공유 폴더를 선택한다. 두 기기의 메모와 설정은 각 브라우저에 별도로 저장된다.

### GitHub와 Vercel을 이용한 작업 흐름

1. GitHub 비공개 저장소를 맥북에 복제하고 이 문서를 docs/Stardew-Mod-Library-Spec.md에 둔다. 디자인은 사용자가 Figma에서 담당한다. Codex는 파서·데이터 모델과 화면 컴포넌트를 분리하고 디자인이 확정되면 해당 컴포넌트에 반영한다.
2. main에서 기능별 브랜치를 만든다. 예를 들어 feat/dependencies에서 선행 관계 분석과 화면을 함께 구현한다. 파서 테스트와 빌드를 통과한 변경을 커밋한 뒤 푸시하고 PR에 변경 내용과 검증 방법을 적는다.
3. 저장소와 Vercel을 연결할 때 main을 운영 브랜치로 지정하고 브랜치별 미리보기 배포를 설정한다. 윈도우 게임 PC에서 PR의 미리보기 URL을 열어 로컬 로그와 Mods 폴더를 직접 선택한다.
4. PC에서 기능 검증 후 main에 병합하고 운영 URL에서 다시 확인한다. 평소 메모와 대표 이미지는 고정 운영 URL에서 관리한다. 미리보기와 운영 URL의 출처가 다르면 브라우저 저장소도 분리된다.
5. 저장소에는 소스, 기획서, 비식별 테스트 예시만 포함한다. 실제 로그 전체, Saves, Mods, 개인 이미지와 환경 변수 파일은 작업 폴더 밖에 두거나 .gitignore에 등록한다. 파일 선택 후 분석은 배포된 앱에서도 기기 안에서 진행한다.

## 2. 출시 범위

| 단계 | 완료 기준 |
|---|---|
| 1차 A | 로그 한 개로 검색, 선행 모드 그룹, 누락 원인과 설치 안내, 모드 상세, 리텍 기록, 문제 진단이 작동 |
| 1차 B | 사용자가 버튼을 누른 뒤 폴더를 연결하고 manifest 기반 선행 관계를 보강하고 실제 PNG를 모드별로 탐색. 연결 해제와 재연결 지원 |
| 1차 C | 메모, 출처 URL, 대표 이미지 경로 보존. 오류 복구, 접근성 및 오프라인 검증 |
| 이후 | PC·406 프로필, 기록 비교, 메타데이터 내보내기·가져오기, XNB 디코딩, 도트 시트 분할, 계절·색상 비교, SMAPI 실시간 연동 |

**이번 구현은 A부터 C까지다.** 1차는 읽기 전용이다. 모드 설치·삭제, 파일 쓰기, 실행 파일 로딩, 계정, 서버 저장, 자동 업데이트 조회는 범위 밖이다.

## 3. 화면과 동선

첫 진입에서 가장 눈에 띄는 동작은 **SMAPI 로그 불러오기**다. 파일 선택과 드래그 앤 드롭을 지원한다. 폴더 권한은 이때 요청하지 않는다.

| 위치 | 화면 구성 및 동작 |
|---|---|
| 상단 | 현재 로그 파일명, 게임·SMAPI 버전, 기록 시각, 로그 교체, 보조 버튼 **Mods 폴더 연결** |
| 탐색 탭 | **모드 목록** · **선행 모드** · **리텍 기록** · **이미지 갤러리** · **오류 및 경고** |
| 모드 목록 | 상단에 일반 모드, 콘텐츠 팩, 로드 실패, 업데이트 수를 각각 클릭 가능한 필터로 표시. 표에는 이름·방식·버전·상태·폴더 표시 |
| 상세 패널 | 행을 클릭하면 우측에 열림. 개요·수정한 대상·이미지·관련 문제·메모 및 출처 표시. 경로 복사와 근거 로그 펼치기 지원 |
| 선행 모드 | 선행 모드별로 사용하는 팩을 묶고 필수·선택 관계와 누락 원인을 표시. 개별 팩 상세에서는 필요한 선행 목록으로 역탐색 |
| 리텍 기록 | 게임 대상별로 묶고 펼치면 모드명, 동작, 시각, 원문 줄 번호를 시간순 표시. 모드명으로 상세 패널 이동 |
| 이미지 갤러리 | 미연결 시 연결 안내. 연결 후 모드별 이미지 카드, 카테고리·방식·연결 상태 필터와 확대 보기 제공 |
| 오류 및 경고 | 실행 실패 → 주의 → 자동 보정 → 업데이트 순. 원인과 영향, 권장 행동, 원문을 한 묶음으로 표시 |

1280px 이상에서는 목록과 상세 패널을 함께 볼 수 있게 한다. 좁은 화면은 상세 패널을 오버레이로 전환한다. 탭 전환 시 검색어를 유지하고, 상세 패널을 닫으면 기존 행과 스크롤 위치로 돌아간다. 색과 텍스트로 상태를 함께 전달한다. 키보드로 행 선택, Esc 닫기, 포커스 복귀를 지원한다. 도트 이미지는 원래 색상으로 보여주고 장식은 최소화한다.

### 대표 시나리오

1. 로그를 불러오면 기본 탭에 모드 목록이 열린다. 오류가 있어도 성공한 항목을 탐색할 수 있다.
2. 검색창에 ‘울타리’를 치면 관련 모드와 대상이 나타난다. ‘리텍 기록’에서 나무 울타리를 선택한다.
3. Ali's Lattice Fences가 이미지를 로드하고 Stardew Valley Expanded가 뒤이어 수정한 기록을 본다.
4. 상세의 **이미지 보기**를 누르면 미연결 상태에서 **Mods 폴더 연결** 버튼을 보여준다. 사용자가 연결을 선택하면 해당 모드의 이미지부터 표시한다.
5. 이미지 하나를 대표로 지정하고 출처 URL과 메모를 저장한다. 다음 로그에서 같은 ID를 찾으면 해당 메모를 다시 보여준다.
6. 연결을 해제하면 이미지 접근을 종료하고 검색 결과와 로그 분석은 유지한다.

## 4. 로그 분석 규칙

- UTF-8 BOM, CRLF/LF, 경로의 역슬래시, 한글, 공백, 대괄호, 작은따옴표를 처리한다. 원문과 줄 번호를 보존한다. 여러 줄에 걸친 오류는 다음 로그 헤더 전까지 연결한다.
- 파일 시작의 게임 버전, SMAPI 버전, OS, 로그 시작 시각, Mods 경로를 읽는다. 기록 시각과 가져온 시각을 구분한다.
- TRACE의 발견 기록에서 고유 ID, 상대 경로, DLL 또는 콘텐츠 팩 구분을 추출한다. 발견만으로 로드 성공을 표시하지 않는다.
- INFO의 Loaded 목록에서 실제 로드된 모드와 콘텐츠 팩을 구분한다. 선언 개수와 파싱 개수가 다르면 두 값을 표시하고 부분 분석으로 안내한다. 제목, 구분선, 중복 줄은 별도 모드로 세지 않는다.
- 같은 이름의 모드가 여러 개면 경로·형식·버전·전후 문맥을 확인한다. 고유 ID가 다르면 별도 항목으로 유지한다. 모호한 연결은 사용자 확인 대상으로 남긴다.
- 프레임워크는 콘텐츠 팩 대상 또는 확인 가능한 로그 정보로 분류한다. CP, AT, FS, 기타, 미확인을 제공한다. 이름의 접두사만으로 확정하지 않는다.
- ERROR의 Skipped mods와 TRACE의 Failed를 연결한다. 누락된 선행 ID와 그 영향으로 실패한 다른 모드를 구분한다. UPDATE는 해당 로그가 기록한 시점의 정보다.
- WARN의 원본 XNB 변경은 ‘원본 변경 감지’, SMAPI가 수정한 지도는 ‘자동 보정’, 저장 형식 변경은 ‘주의’로 분류한다. 사용자가 의도한 리텍일 수 있으므로 원본 복원을 자동 실행하지 않는다.
- 마지막 줄에서 예외가 끝나지 않거나 TRACE가 없는 경우에도 읽힌 정보는 제공한다. 빈 파일, 잘못된 파일, 불완전한 로그를 구분한다. 기록이 없는 항목에는 ‘확인 불가’를 표시한다.

### 4.1 선행 모드 탭

사용자가 “이걸 빼면 어떤 모드가 영향을 받지?”와 “이 모드를 쓰려면 뭘 더 깔아야 하지?”를 양방향으로 확인할 수 있게 한다. 그룹은 화면에서만 구성하며 폴더 구조는 유지한다.

| 기본 그룹 | 분류 기준 | 펼쳤을 때 보이는 정보 |
|---|---|---|
| 누락·로드 실패 | 로그에 선행 누락 또는 로드 실패가 명시된 경우 | 원인 ID, 직접 실패한 팩, 연쇄 실패 항목, 근거 줄 |
| 확인 필요 | 버전 부족, 중복 ID, 폴더와 로그 불일치 또는 연결 근거 부족 | 판정 보류 사유와 필요한 자료 |
| 공통 선행 | 직접 필수로 쓰는 고유 ID가 2개 이상 | 선행 이름별로 묶인 팩 목록과 필수·선택 개수 |
| 개별 선행 | 직접 필수로 쓰는 고유 ID가 1개 | 해당 팩과 관련 선택 연동 |
| 선택 연동 | 확인된 선택 관계만 있는 경우 | 연동하는 모드, 설치·로드 상태 |

- 표의 위에서부터 처음 충족하는 그룹에 배정한다. 선행 ID당 한 번만 집계한다. 선행 근거가 전혀 없는 일반 모드는 모드 목록에서만 보여준다.
- 각 그룹 안에서 선행 이름을 기준으로 접고 펼친다. 예를 들어 Content Patcher 아래에 CP 팩, Alternative Textures 아래에 AT 팩, Fashion Sense 아래에 FS 팩을 모은다. 선행 자체가 다른 모드에 의존하면 상세에서 상위 관계를 계속 탐색한다.
- 헤더 예시 — **Content Patcher · 필수 12 · 선택 2**. 숫자는 예시이며 실제 값은 중복 제거한 직접 관계 수다. 한 팩이 여러 선행을 쓰면 각 선행 아래에 나타나되 전체 모드 수는 한 번만 센다.
- **선행별 보기**가 기본이다. **모드별 보기**에서는 선택한 모드가 요구하는 선행을 필수와 선택으로 나눈다. 이름·ID 검색은 하위 항목도 찾고 일치한 행의 상위 그룹을 펼친다.
- 상세의 **제거 시 영향 보기**는 직접 필수, 연쇄 영향, 선택 기능을 나눠 표시한다. 실제 삭제 동작은 제공하지 않는다. 확인된 관계가 0개면 ‘확인된 사용처 없음’으로 표기한다.

### 4.2 판단 근거와 예외

1. 로그만 읽으면 INFO의 for Content Patcher 등 명시된 팩 대상과 오류에 나온 선행 관계부터 묶는다. 상단에 ‘로그에서 확인된 관계만 표시 중’을 노출한다. TRACE의 API 접근이나 에셋 참조는 ‘사용 흔적’으로 표시하고 필수 개수에서는 제외한다.
2. 폴더 연결 시 manifest.json의 ContentPackFor.UniqueID를 필수로 읽는다. Dependencies 배열에서 IsRequired가 false면 선택, 생략 또는 true면 필수로 분류한다. MinimumVersion이 있으면 설치 버전과 비교한다. 비교 불가능한 버전은 확인 필요로 둔다.
3. 선택 선행 부재는 오류로 세지 않는다. 일부 폴더만 선택했을 때 발견되지 않은 선행은 ‘연결 범위에서 미확인’으로 표시한다. 로그의 실행 당시 상태와 현재 폴더 상태를 구분한다.
4. 관계는 사용하는 모드 ID에서 선행 ID 방향으로 저장하고 역방향 색인을 만든다. 같은 관계의 여러 근거는 보존하고 집계는 한 번만 한다. 연쇄 영향은 필수 관계만 따라가며 순환과 중복 방문을 막는다.
5. 선행 관계 분석에는 JSON 정보만 사용한다. 탭을 열거나 그룹을 펼칠 때 이미지 디코딩을 시작하지 않는다.

### 4.3 누락된 선행 모드 찾기 · 1차 A

**목표** — 로그를 한 번 불러오면 “어떤 모드가 왜 실행되지 않았고, 무엇을 설치하거나 고치면 되는지”를 한국어로 안내한다. 선행 모드 탭과 오류 및 경고 탭은 같은 진단 결과를 공유한다.

#### 화면 예시 · 실제 로그 기반

> **필수 선행 모드 1개 누락 · 구성 요소 2개 영향**
>
> Seasonal Garden Farmhouse V2를 실행하려면 CF.FarmhouseFixes가 필요해요.
>
> 설치 후보 — Farmhouse Fixes · CyanFire  
> 직접 영향 — 집 리텍 CP 팩  
> 연쇄 영향 — 같은 팩에 의존하는 DLL  
> 최소 버전 — 로그에 정보 없음
>
> [배포 페이지 확인] [ID 복사] [근거 로그 보기]

표시는 모드 이름을 우선하며 ID도 복사할 수 있게 제공한다. 같은 선행 ID를 여러 팩이 요구하면 설치 안내는 한 번만 표시하고 영향받는 팩을 펼쳐 본다. 필수 항목이 여러 개면 각각 추적한다.

#### 진단 및 행동 규칙

| 감지한 근거 | 사용자에게 보여 줄 행동 |
|---|---|
| SMAPI가 필수 선행 누락을 명시 | 요구 ID를 추출하고 알려진 이름과 배포처 조회 |
| 대상 ID가 폴더에 있으나 로드 실패 | 해당 모드의 첫 실패 원인으로 이동. 중복 설치 권유 억제 |
| 최소 버전 미달 | 설치 버전과 요구 최소 버전을 병기하고 업데이트 안내 |
| 중복 설치·게임 또는 SMAPI 호환 문제 | 충돌 경로나 요구 버전을 표시하고 해당 문제 해결 안내 |
| 선택 선행 부재, 부분 폴더 스캔, 원인 불명 예외 | 확인된 정보만 제시. 필수 설치 목록에서 제외 |

#### 이름과 링크를 찾는 순서

1. 로그에서 누락 ID와 명시된 모드명을 추출한다. 연결된 manifest가 있으면 요구 조건과 비교한다. 여러 요구 버전 중 비교 가능한 최댓값을 사용하고 출처별 원문도 남긴다.
2. 앱에 포함한 로컬 목록에서 UniqueID를 대소문자 무시로 정확히 대조한다. 항목은 uniqueId, displayName, author, pageUrl, evidenceUrl, checkedAt, verification을 가진다. 배포 파일 manifest와 ID를 검증한 경우에만 ‘ID 일치’로 표시한다. 배포처 확인과 현재 버전 호환성은 별도로 표시한다.
3. 최초 예시 데이터 — CF.FarmhouseFixes / Farmhouse Fixes / CyanFire / https://www.nexusmods.com/stardewvalley/mods/16507 / 요구 팩 https://www.nexusmods.com/stardewvalley/mods/17386 / 2026-12-18 / 후보. 배포 파일의 ID 확인 전에는 후보 상태를 유지한다.
4. 미등록 ID는 ‘배포처 확인 필요’로 표시한다. [ID 복사]와 [웹에서 찾기]를 제공한다. 후자는 사용자가 클릭할 때만 검색어에 Stardew Valley와 안전하게 인코딩한 모드 ID를 넣는다. ID가 불명확하면 검색어를 직접 확인하도록 한다. 사용자가 저장한 URL은 ‘내가 등록한 링크’로 구분한다.
5. 외부 링크는 사용자 선택 시 기본 브라우저에서 연다. 오프라인에서도 원인, ID, 저장된 이름과 URL 복사는 가능하다. 분석 중 외부 요청은 보내지 않는다. 검색 결과의 첫 항목을 확정하거나 임의의 다운로드 주소를 생성하지 않는다.

#### 해결 확인

설치 안내 하단에 “설치 후 SMAPI로 게임을 다시 실행하고 새 로그를 불러오세요.”를 표시한다. [새 로그로 확인]은 같은 세션에서 이전 누락 ID와 영향받은 ID만 임시 보관하고 로그 교체 흐름을 연다. 새 실행에서 대상과 영향받은 팩의 정상 로드가 확인되면 ‘해결 확인’, 누락이 반복되면 ‘미해결’, 일부만 복구되면 ‘일부 해결’로 표시한다. 같은 로그, 삭제된 팩, 잘린 기록은 ‘확인 불가’로 둔다.

## 5. 검색과 적용 근거

이름·제작자·ID·경로·에셋명·사용자 메모를 통합 검색한다. 영문 대소문자와 한글 조합형 차이를 정규화한다. 게임 용어 사전은 데이터 파일로 분리한다.

| 검색어 예시 | 매칭할 단서 | 표시 범위 |
|---|---|---|
| 울타리, 나무 울타리 | Fence, LooseSprites/Fence1 | Fence1은 나무 울타리 |
| 단단한 나무 울타리, 단단한나무 | LooseSprites/Fence5 | 해당 울타리 기록 |
| 피뢰침 | Lightning Rod, LightningRod | 이름·에셋 또는 확인 가능한 패치 영역 |
| 초상화 | Portraits/ | 대화 초상화 |
| 제작 기계 | TileSheets/Craftables, Data/BigCraftables | 이미지와 데이터 변경 구분 |

**근거를 섞지 않는다.** 같은 조회 결과에서도 아래 상태를 구분한다.

| 표시 | 필요한 근거 |
|---|---|
| 로드 기록 | 로그에 해당 팩이 에셋을 loaded asset 한 줄이 있음 |
| 수정 기록 | 해당 대상에 edited 기록이 있음 |
| 적용 대상 중복 | 둘 이상의 팩이 동일 대상에 관여. 정상적인 부분 수정도 가능 |
| 선택형 팩 | AT 팩 로드 확인. 특정 디자인은 관련 texture.json과 이미지 확인 후 표시 |
| 폴더에서 발견 | 디스크에 파일이 존재함. 해당 세션 사용 여부는 별도 표시 |
| 확인 불가 | 로그가 없거나 조건, 선택 상태, 버전이 불명확함 |

로그 마지막 수정자를 최종 디자인으로 단정하지 않는다. Data/Fences 수정만으로 외형 변경을 추론하지 않는다. Craftables 전체 시트를 편집했다는 기록만으로 피뢰침 변경을 확정하지 않는다. 텍스처 전체가 같은 경우에도 실제 충돌은 명시적인 오류나 추가 근거가 있을 때 표시한다.

## 6. 선택적 이미지 연결

**연결 버튼을 누르기 전에는 폴더 탐색, 이미지 읽기, 권한 요청을 모두 생략한다.** 불러온 로그를 유지한 채 연결 상태만 바뀐다.

1. 지원 환경은 showDirectoryPicker의 read 모드를 사용한다. 대체 방식은 input type=file의 webkitdirectory와 webkitRelativePath를 사용한다. 대체 방식에서는 ‘다시 선택’으로 갱신한다.
2. 하위 폴더를 재귀 탐색해 manifest.json을 찾는다. 이 파일이 있는 디렉터리를 모드 루트로 설정한다. 중첩된 모드 경계에서 상위 모드 이미지 수집을 멈춘다.
3. manifest의 UniqueID를 로그 ID와 대조한다. 대소문자를 정규화하고 원래 표기를 보관한다. 버전이 다르면 ‘로그와 폴더 버전 다름’을 표시한다. 중복 ID는 경로 선택 전까지 자동 병합하지 않는다.
4. 연결 직후 파일 경로와 메타데이터를 먼저 수집한다. assets 외의 이미지도 포함한다. CP의 content.json·config.json과 AT의 texture.json은 가능한 범위에서 읽는다. 주석과 마지막 쉼표를 처리하고 파싱 오류는 해당 파일에 한정한다. 임의 코드를 실행하지 않는다.
5. CP의 Target, FromFile, When, ToArea와 AT의 대상명·변형 정보를 표시한다. 단순 설정값이 명확할 때만 파일 후보를 연결한다. 복잡한 토큰이나 조건이 남으면 ‘조건 확인 필요’로 둔다.
6. 실제 이미지 디코딩은 현재 보이는 카드와 열린 상세 화면부터 진행한다. PNG·WebP·JPEG 지원. XNB는 ‘XNB 미리보기 미지원’과 파일 경로를 표시한다. 한 시트에 여러 디자인이 있으면 우선 전체 시트를 표시한다.
7. 이미지 확대는 1·2·4·8배, 픽셀 보간 끄기, 투명 배경은 체크·흰색·검은색 전환을 제공한다. 카드에 모드명, 파일명, 원본 크기, 근거 상태를 표시한다. 대표 이미지 선택은 상대 경로만 저장한다.
8. 연결 해제 시 진행 중인 작업을 취소하고 Object URL, 핸들, 메모리 캐시를 해제한다. 로그를 교체하면 이전 폴더 연결도 해제한다. 이전 작업 결과가 새 화면에 섞이지 않도록 세션 ID를 검사한다.

### 예외 상황과 화면 문구

| 상황 | 문구 및 동작 |
|---|---|
| 폴더 미연결 | “Mods 폴더를 연결하면 모드에 포함된 이미지를 볼 수 있어요.” 아래에 연결 버튼 |
| 선택 취소 | 기존 분석과 연결 유지 |
| 일부 폴더만 복사 | “이 모드의 폴더를 찾지 못했어요.” 미연결 목록 및 다시 선택 제공 |
| 권한 만료 | “이미지를 보려면 폴더를 다시 연결해 주세요.” |
| 파일 손상 | 해당 카드에 경로와 오류를 표시하고 다음 카드 처리 |
| 로그 교체 실패 | 새 파일의 문제를 안내하고 기존 분석과 메모 유지 |

## 7. 로컬 데이터와 오프라인

- 분석 세션과 원본 로그, 절대 경로, 이미지 바이트, 폴더 접근 권한은 메모리에서만 관리한다. 브라우저를 새로 열면 로그와 폴더를 다시 선택한다.
- IndexedDB에 라이브러리 ID와 정규화한 모드 ID를 키로 메모, 사용자 URL, 대표 이미지 상대 경로, 수정 시각을 저장한다. 초기 라이브러리는 ‘내 PC’ 하나로 시작한다. ID가 없는 항목은 영구 연결을 보류한다.
- 저장 실패 시 편집 내용을 유지하고 재시도 버튼을 제공한다. 로그에 모드가 사라져도 메모를 지우지 않는다. URL은 http/https만 허용하고 새 탭에서 열 때 사용자 동작을 요구한다.
- 모든 분석은 브라우저 안에서 수행한다. 로그, 모드 파일, 경로, 사용자 입력을 서버로 전송하지 않는다. 외부 폰트, 추적 도구, 자동 썸네일 요청은 사용하지 않는다.
- 앱 셸과 정적 리소스를 서비스 워커에 캐시한다. HTTPS 또는 localhost에서 최초 캐시 완료 후 오프라인 재실행을 지원한다. 파일을 직접 더블클릭하는 방식은 지원 환경에서 제외한다. 업데이트 적용은 미저장 편집을 보호한 뒤 진행한다.
- 맥에서만 개발 서버를 띄운 경우 윈도우의 localhost는 별도 기기를 가리킨다. PC에서는 빌드 결과를 복사해 PC 자체의 localhost로 제공하거나 Vercel HTTPS 배포본에 접속한다. 네트워크 공유는 앱 설치와 별개의 선택 사항이다.

## 8. 구현 구조 제안

로그 파서, 폴더 색인, 매칭, 화면 상태, 영구 저장을 분리한다. 로그 파싱은 순수 함수로 작성해 브라우저 없이 단위 검증할 수 있게 한다. 대용량 분석은 Web Worker 또는 분할 처리로 진행하고 목록은 가시 범위 중심으로 렌더링한다.

| 모델 | 주요 필드 |
|---|---|
| Session | id, sourceName, gameVersion, smapiVersion, loggedAt, importedAt, counts |
| ModRecord | sessionId, uniqueId, name, version, author, framework, relativePath, status, lines |
| Dependency | sessionId, dependentId, prerequisiteId, kind, minimumVersion, source, evidenceLines, status |
| AssetEvent | sessionId, target, action, modId, sourceName, time, line |
| Issue | severity, cause, affectedIds, missingId, evidenceLines, suggestedAction |
| AssetFile | modId, relativePath, kind, width, height, matchState |
| UserMetadata | libraryId, uniqueId, memo, sourceUrl, coverRelativePath, updatedAt |

## 9. 인수 조건

- [ ] 맥에서 게임과 Mods 폴더 없이 로그 파일 하나로 목록, 검색, 기록, 오류 탭을 사용한다.
- [ ] 연결 전 폴더 접근 요청과 이미지 디코딩 횟수는 모두 0이다.
- [ ] 로그에서 ‘울타리’ 검색 시 Fence1과 Fence5 기록이 구분된다. Fence1은 두 팩이 관여한 순서를 보여준다.
- [ ] 동일한 표시 이름의 CP와 DLL이 각각 실패해도 누락된 선행 하나에 연결된 두 항목으로 보인다.
- [ ] 일부만 복사한 Mods 폴더에서 연결된 항목만 이미지를 보여주고 나머지 로그 결과도 유지한다.
- [ ] 미리보기와 대표 이미지 선택, 폴더 해제, 로그 교체, 재연결을 순서대로 검증한다. 같은 ID의 메모와 대표 경로가 복원된다.
- [ ] 폴더 선택 취소, 중복 ID, 버전 불일치, 깨진 JSON, XNB, 잘린 로그에서 앱이 멈추지 않는다.
- [ ] 한글 파일명, 작은따옴표, Windows 경로, macOS 경로를 확인한다.
- [ ] 프로덕션 빌드에서 최초 캐시 후 네트워크를 끄고 새로고침해 로그 분석과 로컬 이미지 미리보기를 수행한다.
- [ ] 사용자 파일이 네트워크 요청에 포함되지 않으며 원본 폴더의 변경이 없다.
- [ ] 실제 발췌 로그에서 CF.FarmhouseFixes 하나를 펼치면 Seasonal Garden Farmhouse V2의 CP 직접 실패와 DLL 연쇄 실패가 구별된다.
- [ ] 합성 팩 두 개가 CP를 필수로 쓰면 공통 선행 하나에 두 팩이 표시된다. 한 팩만 남기면 개별 선행으로 이동한다. 선택 연동 누락은 빨간 오류로 표시하지 않는다.
- [ ] A와 B가 서로를 참조하는 예시에서 탐색이 종료된다. 중복 선언, 최소 버전 부족, 로그만 불러온 경우와 일부 폴더 연결도 각각 검증한다.
- [ ] Vercel 연결 후 Windows 미리보기에서 실제 로그와 폴더를 연결한다. 운영 배포 후 같은 운영 URL에서 기존 메모가 유지되는지 확인한다.
- [ ] 발췌 로그만으로 CF.FarmhouseFixes 설치 안내 1건과 직접·연쇄 영향 2건을 표시한다. Mods 폴더 권한 요청 없이 작동한다.
- [ ] 미등록 ID는 복사와 검색이 가능하고 임의 다운로드 링크가 없다. 오프라인에서도 로컬 후보가 표시된다.
- [ ] 이미 존재하는 선행의 로드 실패와 단순 누락을 구별한다. 같은 로그를 다시 열어도 해결로 표시하지 않는다.

## 10. 구현 테스트 데이터

아래는 실제 PC 로그에서 발췌한 **부분 로그**다. 이 문서만 있는 저장소에서도 테스트할 수 있게 포함했다. 실제 전체 로그는 일반 모드 44개, 콘텐츠 팩 113개, 로드 실패 2개, 업데이트 안내 2개였다. 발췌본의 누락된 행을 임의로 생성하거나 숫자를 앱에 고정하지 않는다.

```text
[19:48:31 INFO  SMAPI] SMAPI 4.5.2 with Stardew Valley 1.6.15 build 24356 on Windows 11 (10.0.26300.0)
[19:48:35 TRACE SMAPI]    Content Patcher (from Mods\ContentPatcher\ContentPatcher.dll, ID: Pathoschild.ContentPatcher, assembly version: 2.9.1)...
[19:48:37 TRACE SMAPI]    (CP) Ali's Lattice Fences (from Mods\[CP] Ali's Lattice Fences, ID: Novaphene.LatticeFence) [content pack]...
[19:48:37 TRACE SMAPI]    Seasonal Garden Farmhouse V2 (from Mods\[CP] Seasonal Garden Farmhouse V2\[CP] Seasonal Garden Farmhouse V2, ID: DustBeauty.SeasonalGardernFarmhouse.v2) [content pack]...
[19:48:37 TRACE SMAPI]       Failed: it requires mods which aren't installed (CF.FarmhouseFixes).
[19:48:37 TRACE SMAPI]    Seasonal Garden Farmhouse V2 (from Mods\[CP] Seasonal Garden Farmhouse V2\SeasonalGardenFarmhouseV2\SeasonalGardenFarmhouseV2.dll, ID: CF.SeasonalGardenFarmhouseV2.SMAPI, assembly version: 1.7.35)...
[19:48:37 TRACE SMAPI]       Failed: it needs the 'Seasonal Garden Farmhouse V2' mod, which couldn't be loaded.
[19:48:37 INFO  SMAPI] Loaded 44 mods:
[19:48:37 INFO  SMAPI]    Content Patcher 2.9.1 by Pathoschild | Loads content packs which edit game data, images, and maps without changing the game files.
[19:48:37 INFO  SMAPI] Loaded 113 content packs:
[19:48:37 INFO  SMAPI]    (CP) Ali's Lattice Fences 3.0.0 by Novaphene | for Content Patcher | Simple bus recolor to something a bit more modern.
[19:48:37 ERROR SMAPI]    Skipped mods
[19:48:37 ERROR SMAPI]       - Seasonal Garden Farmhouse V2 1.7.35 because it requires mods which aren't installed (CF.FarmhouseFixes).
[19:48:37 ERROR SMAPI]       - Seasonal Garden Farmhouse V2 1.7.35 because it needs the 'Seasonal Garden Farmhouse V2' mod, which couldn't be loaded.
[19:48:42 ALERT SMAPI] You can update 2 mods:
[19:48:42 ALERT SMAPI]    (AT)Vivian's Seasonal Fish Pond 1.0.1: https://www.nexusmods.com/stardewvalley/mods/42502 (you have 1.0.0)
[19:48:42 ALERT SMAPI]    Cornucopia More Flowers Cometkins Style 1.1.2: https://www.nexusmods.com/stardewvalley/mods/39269 (you have 1.1.1)
[19:54:18 TRACE SMAPI] Fixed broken map replacement: Content Patcher loaded 'Maps/Farm_Combat' without a required tilesheet (id: extra, source: Maps\spring_outdoorTileSheet_extra).
[19:54:18 TRACE SMAPI] Fixed broken map replacement: Content Patcher loaded 'Maps/Farm_Combat' without a required tilesheet (id: v16_Outdoors2, source: Maps\spring_outdoorsTileSheet2).
[19:56:06 TRACE SMAPI] Content Patcher loaded asset 'LooseSprites/Fence1' (for the '(CP) Ali's Lattice Fences' content pack).
[19:56:06 TRACE SMAPI] Content Patcher edited LooseSprites/Fence1 (for the 'Stardew Valley Expanded' content pack).
[19:56:28 TRACE SMAPI] Content Patcher loaded asset 'LooseSprites/Fence5' (for the '(CP) Ali's Lattice Fences' content pack).
```

### 폴더 연결용 합성 데이터

테스트 임시 폴더 아래에 '분류/울타리/manifest.json'을 만들고 아래 JSON을 넣는다. 같은 모드 아래 'assets/봄/Fence1.png'에는 테스트용 작은 투명 PNG를 둔다. 실제 배포 모드의 그림이나 사용자의 전체 로그를 저장소에 포함할 필요가 없다.

```json
{
  "Name": "(CP) Ali's Lattice Fences",
  "Author": "Test",
  "Version": "3.0.0",
  "Description": "Local test fixture",
  "UniqueID": "Novaphene.LatticeFence",
  "ContentPackFor": { "UniqueID": "Pathoschild.ContentPatcher" }
}
```

content.json이 비어 있어도 ID와 이미지 탐색은 성공해야 한다. 이미지 한 장을 표시하고 근거는 ‘폴더에서 발견’으로 둔다. 이후 동일 ID로 다른 경로를 추가하면 중복 경고가 떠야 한다.

### 구현 참고

- [폴더 선택 API와 지원 조건](https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker)
- [폴더 선택 대체 방식](https://developer.mozilla.org/en-US/docs/Web/API/HTMLInputElement/webkitdirectory)
- [서비스 워커와 캐시](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers)
- [Content Patcher 제작자 문서](https://github.com/Pathoschild/StardewMods/tree/develop/ContentPatcher/docs)
