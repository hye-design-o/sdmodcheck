# Mod Garden Bridge

**2026-12-22: 웹 계산기의 JSON 연동 요청에 따라 Data/Machines·아이콘·문맥 태그 내보내기 소스를 확장했습니다. C# 빌드·게임 내 실행은 여전히 미검증이며 DLL 배포 상태가 아닙니다.**

Mod Garden과 별도로 Mods 폴더에 설치하는 농장 정보 수집 모드입니다.

**현재 상태: 0.1.0 소스 초안. 게임·SMAPI와 .NET SDK가 없는 개발 환경에서 작성했으며 C# 빌드와 실제 게임 실행은 아직 검증하지 않았습니다. 설치 가능한 DLL을 제공하는 상태가 아닙니다.**

## 첫 버전의 동작

- 농장을 불러오거나 새날이 시작되면 다음 업데이트 틱에 정보를 수집합니다. 같은 틱의 요청은 한 번으로 합칩니다.
- SMAPI 콘솔에서 `modgarden_export`를 입력하면 현재 상태를 다시 저장합니다.
- `Mods/ModGardenBridge/exports/farm-농장ID.modgarden-farm.json`에 저장합니다. 농장별로 파일을 나눠 다른 세이브를 덮어쓰지 않습니다.
- JSON을 끝까지 만든 뒤 임시 파일을 작성하고 기존 파일과 교체합니다. 수집·직렬화·임시 파일 쓰기에 실패하면 기존 정상 파일을 유지합니다.
- 서버 연결이나 세이브·아이템·게임 데이터 수정은 하지 않습니다. 생성 시점 이후의 상태가 실시간으로 계속 반영되는 것은 아닙니다.
- 멀티플레이는 호스트만 내보냅니다. 모든 플레이어의 자산을 합친 정보가 아닙니다.

## 포함 정보

| 항목 | 범위 |
| --- | --- |
| 날짜 | 년·계절·일·게임 시각, 내보낸 실제 시각 |
| 플레이어 | 호스트의 소지금·농업 레벨·직업 ID·가방 안 Object 아이템 |
| 모드 | SMAPI가 불러온 모드 ID·이름·버전 |
| 밭 | 위치·좌표·비료·급수 상태·작물 성장 단계·수확물 ID |
| 기계 | 위치·좌표·기계 ID·출력물·남은 처리 분·수확 가능 여부 |
| 작물 정의 | 실행 중 읽은 Data/Crops의 계절·성장 단계·재수확·수확량 |
| 아이템 정의 | 실행 중 읽은 Data/Objects의 이름·기본 가격·분류·문맥 태그·로컬 PNG 아이콘 |
| 가공 규칙 | 실행 중 읽은 Data/Machines와 기계 표시명 |

게임 오브젝트 자체를 직렬화하지 않고 필요한 값만 선택합니다. 사용자 이름, 농장 이름, PC 경로, 세이브 원문은 넣지 않습니다. 농장 ID는 파일을 구분하는 로컬 식별자이며 같은 농장을 연결할 때 사용합니다.

## 아직 포함하지 않는 정보

상자 내용, 화분 작물, 상점의 실제 씨앗 구매가·구매 가능 조건, 숙성통의 정확한 숙성 진행도, 코드로 계산되는 기계 가공 보정, 활성 버프, 코드 모드의 가격·성장·가공 보정, 경작하지 않은 땅의 사용 가능 면적, 작물을 추가한 원본 모드 추적은 아직 구현하지 않았습니다.

`basePrice`는 구매가나 직업 보너스가 적용된 판매가가 아닙니다. `minutesUntilReady`로 숙성 완료 시간을 계산하면 안 됩니다. `fullyGrown`만으로 오늘 수확 가능 여부를 판단하면 안 됩니다. 출력의 `coverage.recommendationsReady`는 현재 항상 `false`입니다. 웹 계산기는 정보가 충분한 정적 규칙만 계산하며 나머지는 사유를 표시합니다.

기존 Mod Garden 저장파일(`format: mod-garden`)과 농장 정보 파일(`format: mod-garden-farm`)은 별개입니다. 웹 계산기의 ‘모드 포함 정보 업데이트’에서 농장 정보 파일을 읽을 수 있습니다. 다만 이 연동 모드는 아직 미빌드 초안입니다.

현재는 별도 연동 모드 설치 없이 Content Patcher의 `patch export Data/Objects`, `patch export Data/Machines`, `patch export Data/Crops`로 내보낸 JSON을 웹 계산기에 함께 선택하는 경로도 제공합니다. 실제 농장을 연 상태에서 내보내며 가방·농장 날짜는 연결한 세이브를 사용합니다. [Content Patcher 공식 export 안내](https://github.com/Pathoschild/StardewMods/blob/develop/ContentPatcher/docs/author-guide/troubleshooting.md#export)를 참고하세요.

## 데스크탑에서 빌드

필요한 환경: Stardew Valley 1.6.9 이상, SMAPI 4.1 이상, .NET SDK(이 프로젝트의 `net6.0` 타깃 빌드 지원).

PowerShell에서 저장소 루트 기준으로 실행합니다. 아래 게임 경로는 예시이며 실제 설치 위치로 바꿔 주세요.

```powershell
.\companion\build.ps1 -GamePath 'C:\Program Files (x86)\Steam\steamapps\common\Stardew Valley'
```

직접 실행할 수도 있습니다.

```powershell
dotnet build .\companion\ModGardenBridge\ModGardenBridge.csproj -c Release '-p:GamePath=C:\Program Files (x86)\Steam\steamapps\common\Stardew Valley'
```

개발 PC에서 필요한 NuGet 패키지를 복원합니다. 빌드 시 게임을 실행하거나 설치 폴더에 자동 복사하거나 ZIP을 만들지 않습니다. 빌드 성공 후 `bin/Release/net6.0/`의 `ModGardenBridge.dll`과 `manifest.json`을 게임의 `Mods/ModGardenBridge/`에 복사합니다. 게임·SMAPI 원본 DLL은 배포하거나 저장소에 넣지 않습니다.

## 실제 게임 확인 순서

1. 빌드 성공 여부와 SMAPI의 모드 로드 메시지를 확인합니다.
2. 테스트용 농장을 불러온 뒤 `exports` 파일이 생성되고 날짜·소지금이 일치하는지 확인합니다.
3. 작물 성장 단계와 창고·온실·지하실 등 내부 공간의 기계 목록을 실제 게임과 비교합니다.
4. 하루가 지나면 날짜가 갱신되는지, 콘솔 명령으로 현재 가방·기계 상태를 다시 가져오는지 확인합니다.
5. 다른 농장을 열어 별도 파일이 생기는지 확인합니다.
6. 테스트용 exports 폴더를 쓰기 불가 상태로 만든 뒤 기존 JSON이 손상되지 않고 게임을 계속 사용할 수 있는지 확인합니다.
7. 모드가 많은 농장에서 내보내기 시간과 일시 정지를 측정합니다. 첫 버전은 메인 스레드에서 수집하므로 규모에 따른 성능 확인이 필요합니다.

작물·가공 데이터는 일단 수집 대상입니다. 웹은 정적 데이터만 해석하고 조건식이나 모드의 C# 메서드를 실행하지 않습니다. 새 JSON을 생성하려면 데스크탑에서 빌드·게임 내 검증이 먼저 필요합니다.

## 개발 참고

- [SMAPI 모드 시작하기](https://stardewvalleywiki.com/Modding:Modder_Guide/Get_Started)
- [SMAPI 이벤트](https://stardewvalleywiki.com/Modding:Modder_Guide/APIs/Events)
- [작물 데이터](https://stardewvalleywiki.com/Modding:Crop_data)
- [내부 공간을 포함한 위치 순회](https://stardewvalleywiki.com/Modding:Common_tasks#Get_all_locations)
- [ModBuildConfig 빌드 설정](https://www.nuget.org/packages/Pathoschild.Stardew.ModBuildConfig)
