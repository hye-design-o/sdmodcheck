# 스타듀 모드 라이브러리

한국어 개인용 모드 탐색 앱입니다. 로그 분석과 폴더 읽기는 브라우저 안에서 실행되며 서버로 사용자 파일을 보내지 않습니다. 현재 화면은 기능 검증용이며 디자인은 `src/components`, `src/App.tsx`, `src/styles.css`에서 교체할 수 있습니다.

## Mac에서 실행

Node.js 20 이상이 필요합니다. 프로젝트 폴더에서:

```sh
npm ci --legacy-peer-deps
npm run dev
```

터미널에 표시된 `http://127.0.0.1:5173`에 접속합니다. `reference/SMAPI-latest.txt`를 선택하고 필요할 때 **Mods 폴더 연결**로 `reference` 폴더를 선택하세요. 일반 모드와 CP·AT·FS 콘텐츠 팩을 고유 ID로 연결합니다. 처음에는 이미지 접근을 하지 않습니다.

## 사용 순서

1. 로그를 선택하거나 첫 화면에 끌어 놓습니다.
2. 모드 이름·ID·경로·메모 또는 ‘울타리’, ‘피뢰침’으로 검색합니다.
3. 선행 모드 탭에서 필수/선택 관계를 확인하고 오류 및 경고 탭에서 원인과 근거 줄을 확인합니다.
4. 폴더 연결 후 모드 상세에서 이미지 확대, 대표 이미지 지정, 메모와 출처 저장을 사용할 수 있습니다.
5. 폴더 해제 시 로그 분석과 메모는 유지합니다. 새 로그를 정상적으로 가져오면 이전 폴더 연결은 해제합니다.

`reference`에는 개인 원본 자료가 있으며 Git 제외 대상입니다. 앱 정적 리소스에 포함되지 않습니다. 실제 모드의 DLL을 실행하지 않으며 JSON과 이미지 파일만 읽습니다. 메모·출처·대표 이미지의 상대 경로만 IndexedDB에 저장합니다. 원본 로그와 폴더 접근은 새로고침 후 다시 선택해야 합니다.

## 빌드와 오프라인

```sh
npm run build
npm run preview
```

`http://127.0.0.1:4173`에서 하단의 **오프라인 사용 준비 완료**를 확인한 뒤 오프라인으로 새로고침할 수 있습니다. 개발 서버에서는 서비스 워커를 등록하지 않습니다. 새 빌드의 서비스 워커는 기존 탭이 닫힌 뒤 적용되어 미저장 메모를 강제로 새로고침하지 않습니다.

## Windows에서 확인

프로젝트 소스를 복사한 Windows PC에서 Node.js를 설치하고 위 명령을 동일하게 실행합니다. 또는 Mac의 `dist` 폴더를 PC로 복사한 뒤 PC에 Python이 있다면 `dist` 안에서 `python -m http.server 4173 --bind 127.0.0.1`을 실행하고 `http://127.0.0.1:4173`에 접속합니다. HTML 더블클릭은 지원하지 않습니다. Mac의 localhost 주소는 Windows PC의 서버 주소가 아닙니다.

브라우저는 Chrome/Edge로 테스트를 시작하는 것이 편합니다. 폴더 선택 API가 없는 환경에서는 폴더 업로드 입력을 사용하며 갱신은 다시 선택합니다. 메모는 브라우저와 접속 주소별로 별도 저장됩니다.

## 검증

```sh
npm test
npm run build
npm run test:browser
```

브라우저 테스트는 현재 Mac의 Google Chrome 실행 경로를 사용합니다. 다른 환경에서는 `playwright.config.ts`의 `launchOptions.executablePath`를 해당 Chrome 경로로 바꾸거나 Playwright 브라우저를 설치해 사용하세요. 개인 레퍼런스가 없으면 해당 검증만 건너뜁니다. 합성/발췌 데이터 테스트는 기획서의 예시를 사용합니다.

## 코드 구조

- `src/core/parser.ts`: 순수 로그 파서, 원문·줄 번호 보존
- `src/core/parse.worker.ts`: 백그라운드 로그 분석
- `src/core/dependencies.ts`: 선행 관계 병합·역탐색·버전 판단
- `src/core/folders.ts`: 폴더 색인·JSON5·CP Include·AT 정보
- `src/core/search.ts`: 한국어 검색 사전
- `src/core/storage.ts`: 메모와 URL 저장
- `src/components/Images.tsx`: 가시 이미지 디코딩·확대
- `public/sw.js`, `scripts/build-sw.mjs`: 빌드별 정적 리소스 캐시

## 현재 제약

복잡한 CP 토큰/When 조건을 게임처럼 평가하지 않습니다. 전체 이미지 시트를 보여주며 XNB 디코딩과 도트 시트 분할은 제공하지 않습니다. 이름 연결이 모호하거나 TRACE가 없는 로그는 ID를 확정하지 않습니다. 이미지 파일 존재와 실제 게임에서 선택된 디자인은 구분합니다. 모든 설치 안내는 로그 당시의 정보이며 배포 후보의 현재 호환성까지 보장하지 않습니다.

실제 Windows PC, 권한 만료, 저장 공간 부족, 대규모 폴더의 성능은 별도 실기 검증이 필요합니다. GitHub/Vercel 연결 및 배포는 수행하지 않았습니다.

## 모드 사용법 (0.2.0)

Mods 폴더를 연결한 뒤 모드 상세의 **사용법** 탭을 열면 설명서와 단축키, 현재 설정을 볼 수 있습니다.

- README.md/txt, 설명서.txt, 사용법.txt 등 설명 파일을 자동으로 읽습니다. 한국어 설명서를 먼저 표시합니다.
- config.json의 설정값과 content.json의 ConfigSchema를 함께 표시합니다. config에 없는 항목은 기본 설정으로 구분합니다.
- i18n/ko.json의 이름과 설명을 우선하며, 대응하는 키가 분명할 때만 연결합니다. 임의로 설정 의미를 추측하지 않습니다.
- manifest의 UpdateKeys 등에 등록된 넥서스·GitHub 링크를 제공합니다. 링크는 클릭할 때만 열립니다.
- **내 사용법**은 모드 ID별로 저장되며 기존 메모와 별개입니다. 다시 접속하거나 폴더 연결을 해제해도 저장한 사용법은 남습니다.
- 설정 파일과 원본 번역은 **원본 데이터 상세 보기**에서 확인합니다. 가져온 원문은 저장하지 않습니다.
- 설명서의 외부 이미지를 자동으로 불러오거나 HTML을 실행하지 않습니다. 파일별 2MB까지 읽고 UTF-8, BOM이 있는 UTF-16 및 한국어 레거시 인코딩을 처리합니다.

설정값을 보는 기능이며 모드의 config.json을 수정하지는 않습니다. 자료가 없는 설명서·설정·배포처 영역은 표시하지 않습니다.

### Windows 패키지 다시 만들기

`npm run build` 후 공식 Node.js v22.24.0 Windows x64 ZIP 경로를 전달합니다. 패키징 스크립트가 공식 체크섬과 대조합니다.

```sh
python3 scripts/package-windows.py /path/to/node-v22.24.0-win-x64.zip
```

`release/Stardew-Mod-Library-Windows-x64.zip`을 옮겨 전체 압축을 풀고 `실행.cmd`를 실행합니다. 개인 reference 자료는 포함하지 않습니다.
