# 진단 화면 수정 요청 · 설정 메뉴에서 발생한 오류

현재 저장소에서 아래 발췌 로그를 파서 회귀 테스트에 사용하고, 기존 UI에 다음 동작을 구현해 줘. 로그는 실제 PC 기록 중 필요한 부분만 골라 소스 경로를 치환했다. 원본 전체 로그에서 확인한 결과는 일반 모드 46개와 콘텐츠 팩 116개 로드, 이 예외 12회, 이후 설정 저장과 게임 진행이다. 발췌본만으로 전체 로드 수를 계산하지 않는다.

## 사용자가 처음 보는 내용

**게임 중 오류 › 모드 설정**  
**크림색 제작 기계의 설정 2개를 열지 못했어요**  
타이틀 화면에서 봄 미니 오벨리스크와 겨울 우편함의 설정을 찾지 못했어요. 리텍 팩은 정상적으로 불러왔어요.

- 미니 오벨리스크 · 봄 — 19:30:45, 6회
- 우편함 · 겨울 — 19:31:52, 6회

**어떻게 하면 되나요?** 두 항목을 건너뛰고 다른 설정을 사용해 보세요. 문제가 계속되면 게임을 종료한 뒤 해당 AT 팩만 Mods 밖으로 잠시 옮겨 다른 설정도 열리는지 확인하세요. 테스트 중에는 농장을 저장하지 마세요.

[관련 모드 보기] [폴더 경로 복사] [로그 원문 보기]

## 판정 규칙 및 테스트

1. 각 ERROR 헤더와 이어지는 호출 기록을 다음 타임스탬프 전까지 하나의 이벤트로 묶는다. 첫 줄의 game은 기록 주체다. KeyNotFoundException, GenericModConfigMenu의 SpecificModConfigMenu 생성과 OpenModMenuNew, TitleMenu.update가 함께 있을 때 타이틀 화면의 모드 설정 열기 오류로 분류한다. 일반 KeyNotFoundException에 이 처방을 일괄 적용하지 않는다.
2. 누락 키에서 등록된 UniqueID 뒤에 점이 붙는 가장 긴 접두사를 찾아 TRACE 발견 정보 및 INFO 로드 목록과 연결한다. 이 사례의 관련 팩은 Wally32.CreamCraftables.AT다. 이름이 비슷한 CP 피뢰침 팩은 제외한다. GMCM은 발생 위치이고 AT 팩은 관련 대상이다. 어느 쪽의 버그인지, 파일이 누락됐는지는 확정하지 않는다. 매칭 실패 시 원래 키를 상세에 보존하고 미확인으로 둔다.
3. 한 로그 안에서 발생 위치·예외·팩 ID를 기준으로 하나의 상위 카드로 모은다. 전체 키별로 하위 항목 2개, 각 6회, 합계 12회를 표시한다. 바로 뒤의 UI 자동 보정 경고는 관련 기록으로 접고 별도 원인 수에 더하지 않는다. 다른 시점의 무관한 경고는 유지한다.
4. 기본 화면에서 원문과 호출 경로를 제거한다. 펼쳤을 때 원문을 한 번만 보여주며 줄 수는 원문 줄 수, 발생 횟수는 이벤트 수로 계산한다. 두 값을 혼용하지 않는다. 실제 모드 로드 실패와 분리한다.
5. 아래 로그 블록을 fixture로 추출하고 분류·개수·다른 팩 오인 방지·일반 예외 처리 테스트를 실행해 줘. 파일 경로와 사례의 고유 ID를 진단 조건에 하드코딩하지 않는다.

```text
[19:27:08 TRACE SMAPI]    (AT) 4가지 크림색 제작 기계 (1.6 Only) (from Mods\[AT] Wally32's Cream Craftables, ID: Wally32.CreamCraftables.AT) [content pack]...
[19:27:08 INFO  SMAPI]    Alternative Textures 8.1.1 by PeacefulEnd | Framework which allows the usage of different textures for placeable items in Stardew Valley.
[19:27:08 INFO  SMAPI]    Generic Mod Config Menu 1.16.0 by kittycatcasey | Adds an in-game UI to edit other mods' config options (for mods which support it).
[19:27:08 INFO  SMAPI]    (AT) 4가지 크림색 제작 기계 (1.6 Only) 1.0.1 by 추억살이 | for Alternative Textures | 4가지 크림색 제작 기계
[19:27:08 INFO  SMAPI]    (CP) Cream Lightning Rod 1.0.0 by 추억살이 (Wally32) / personal edit | for Content Patcher | Lightning rod only from Cream Colors Craftables 2.4.1.
[19:27:15 DEBUG Alternative Textures] Loading textures from pack: (AT) 4가지 크림색 제작 기계 (1.6 Only) 1.0.1 by 추억살이
[19:27:15 TRACE Alternative Textures] [(AT) 4가지 크림색 제작 기계 (1.6 Only)] finished loading in 0.25 seconds
[19:30:45 ERROR game] An error occurred in the base update loop: System.Collections.Generic.KeyNotFoundException: The given key 'Wally32.CreamCraftables.AT.Building_Mini-Obelisk_Spring' was not present in the dictionary.
   at System.Collections.Generic.Dictionary`2.get_Item(TKey key)
   at GenericModConfigMenu.Framework.SpecificModConfigMenu..ctor(ModConfig config, Int32 scrollSpeed, String page, Action`1 openPage, Action returnToList) in source.cs:line 182
   at GenericModConfigMenu.Mod.OpenModMenuNew(IManifest mod, String page, Nullable`1 listScrollRow) in source.cs:line 215
   at SpaceShared.UI.Table.Update(Boolean isOffScreen) in source.cs:line 110
   at SpaceShared.UI.Container.Update(Boolean isOffScreen) in source.cs:line 83
   at SpaceShared.UI.RootElement.Update(Boolean isOffScreen) in source.cs:line 29
   at GenericModConfigMenu.Framework.SpecificModConfigMenu.update(GameTime time) in source.cs:line 498
   at StardewValley.Menus.TitleMenu.update(GameTime time) in source.cs:line 2008
   at StardewValley.Game1.updateActiveMenu(GameTime gameTime) in source.cs:line 5079
   at StardewValley.Game1._update(GameTime gameTime) in source.cs:line 4376
   at StardewValley.Game1.Update(GameTime gameTime) in source.cs:line 3454
   at StardewModdingAPI.Framework.SCore.OnPlayerInstanceUpdating(SGame instance, GameTime gameTime, Action runUpdate) in source.cs:line 1147
[19:30:45 WARN  game] WARNING: Mismatched UI Mode Push/Pop counts. Correcting.
[19:30:45 ERROR game] An error occurred in the base update loop: System.Collections.Generic.KeyNotFoundException: The given key 'Wally32.CreamCraftables.AT.Building_Mini-Obelisk_Spring' was not present in the dictionary.
   at System.Collections.Generic.Dictionary`2.get_Item(TKey key)
   at GenericModConfigMenu.Framework.SpecificModConfigMenu..ctor(ModConfig config, Int32 scrollSpeed, String page, Action`1 openPage, Action returnToList) in source.cs:line 182
   at GenericModConfigMenu.Mod.OpenModMenuNew(IManifest mod, String page, Nullable`1 listScrollRow) in source.cs:line 215
   at SpaceShared.UI.Table.Update(Boolean isOffScreen) in source.cs:line 110
   at SpaceShared.UI.Container.Update(Boolean isOffScreen) in source.cs:line 83
   at SpaceShared.UI.RootElement.Update(Boolean isOffScreen) in source.cs:line 29
   at GenericModConfigMenu.Framework.SpecificModConfigMenu.update(GameTime time) in source.cs:line 498
   at StardewValley.Menus.TitleMenu.update(GameTime time) in source.cs:line 2008
   at StardewValley.Game1.updateActiveMenu(GameTime gameTime) in source.cs:line 5079
   at StardewValley.Game1._update(GameTime gameTime) in source.cs:line 4376
   at StardewValley.Game1.Update(GameTime gameTime) in source.cs:line 3454
   at StardewModdingAPI.Framework.SCore.OnPlayerInstanceUpdating(SGame instance, GameTime gameTime, Action runUpdate) in source.cs:line 1147
[19:30:45 WARN  game] WARNING: Mismatched UI Mode Push/Pop counts. Correcting.
[19:30:45 ERROR game] An error occurred in the base update loop: System.Collections.Generic.KeyNotFoundException: The given key 'Wally32.CreamCraftables.AT.Building_Mini-Obelisk_Spring' was not present in the dictionary.
   at System.Collections.Generic.Dictionary`2.get_Item(TKey key)
   at GenericModConfigMenu.Framework.SpecificModConfigMenu..ctor(ModConfig config, Int32 scrollSpeed, String page, Action`1 openPage, Action returnToList) in source.cs:line 182
   at GenericModConfigMenu.Mod.OpenModMenuNew(IManifest mod, String page, Nullable`1 listScrollRow) in source.cs:line 215
   at SpaceShared.UI.Table.Update(Boolean isOffScreen) in source.cs:line 110
   at SpaceShared.UI.Container.Update(Boolean isOffScreen) in source.cs:line 83
   at SpaceShared.UI.RootElement.Update(Boolean isOffScreen) in source.cs:line 29
   at GenericModConfigMenu.Framework.SpecificModConfigMenu.update(GameTime time) in source.cs:line 498
   at StardewValley.Menus.TitleMenu.update(GameTime time) in source.cs:line 2008
   at StardewValley.Game1.updateActiveMenu(GameTime gameTime) in source.cs:line 5079
   at StardewValley.Game1._update(GameTime gameTime) in source.cs:line 4376
   at StardewValley.Game1.Update(GameTime gameTime) in source.cs:line 3454
   at StardewModdingAPI.Framework.SCore.OnPlayerInstanceUpdating(SGame instance, GameTime gameTime, Action runUpdate) in source.cs:line 1147
[19:30:45 WARN  game] WARNING: Mismatched UI Mode Push/Pop counts. Correcting.
[19:30:45 ERROR game] An error occurred in the base update loop: System.Collections.Generic.KeyNotFoundException: The given key 'Wally32.CreamCraftables.AT.Building_Mini-Obelisk_Spring' was not present in the dictionary.
   at System.Collections.Generic.Dictionary`2.get_Item(TKey key)
   at GenericModConfigMenu.Framework.SpecificModConfigMenu..ctor(ModConfig config, Int32 scrollSpeed, String page, Action`1 openPage, Action returnToList) in source.cs:line 182
   at GenericModConfigMenu.Mod.OpenModMenuNew(IManifest mod, String page, Nullable`1 listScrollRow) in source.cs:line 215
   at SpaceShared.UI.Table.Update(Boolean isOffScreen) in source.cs:line 110
   at SpaceShared.UI.Container.Update(Boolean isOffScreen) in source.cs:line 83
   at SpaceShared.UI.RootElement.Update(Boolean isOffScreen) in source.cs:line 29
   at GenericModConfigMenu.Framework.SpecificModConfigMenu.update(GameTime time) in source.cs:line 498
   at StardewValley.Menus.TitleMenu.update(GameTime time) in source.cs:line 2008
   at StardewValley.Game1.updateActiveMenu(GameTime gameTime) in source.cs:line 5079
   at StardewValley.Game1._update(GameTime gameTime) in source.cs:line 4376
   at StardewValley.Game1.Update(GameTime gameTime) in source.cs:line 3454
   at StardewModdingAPI.Framework.SCore.OnPlayerInstanceUpdating(SGame instance, GameTime gameTime, Action runUpdate) in source.cs:line 1147
[19:30:45 WARN  game] WARNING: Mismatched UI Mode Push/Pop counts. Correcting.
[19:30:45 ERROR game] An error occurred in the base update loop: System.Collections.Generic.KeyNotFoundException: The given key 'Wally32.CreamCraftables.AT.Building_Mini-Obelisk_Spring' was not present in the dictionary.
   at System.Collections.Generic.Dictionary`2.get_Item(TKey key)
   at GenericModConfigMenu.Framework.SpecificModConfigMenu..ctor(ModConfig config, Int32 scrollSpeed, String page, Action`1 openPage, Action returnToList) in source.cs:line 182
   at GenericModConfigMenu.Mod.OpenModMenuNew(IManifest mod, String page, Nullable`1 listScrollRow) in source.cs:line 215
   at SpaceShared.UI.Table.Update(Boolean isOffScreen) in source.cs:line 110
   at SpaceShared.UI.Container.Update(Boolean isOffScreen) in source.cs:line 83
   at SpaceShared.UI.RootElement.Update(Boolean isOffScreen) in source.cs:line 29
   at GenericModConfigMenu.Framework.SpecificModConfigMenu.update(GameTime time) in source.cs:line 498
   at StardewValley.Menus.TitleMenu.update(GameTime time) in source.cs:line 2008
   at StardewValley.Game1.updateActiveMenu(GameTime gameTime) in source.cs:line 5079
   at StardewValley.Game1._update(GameTime gameTime) in source.cs:line 4376
   at StardewValley.Game1.Update(GameTime gameTime) in source.cs:line 3454
   at StardewModdingAPI.Framework.SCore.OnPlayerInstanceUpdating(SGame instance, GameTime gameTime, Action runUpdate) in source.cs:line 1147
[19:30:45 WARN  game] WARNING: Mismatched UI Mode Push/Pop counts. Correcting.
[19:30:45 ERROR game] An error occurred in the base update loop: System.Collections.Generic.KeyNotFoundException: The given key 'Wally32.CreamCraftables.AT.Building_Mini-Obelisk_Spring' was not present in the dictionary.
   at System.Collections.Generic.Dictionary`2.get_Item(TKey key)
   at GenericModConfigMenu.Framework.SpecificModConfigMenu..ctor(ModConfig config, Int32 scrollSpeed, String page, Action`1 openPage, Action returnToList) in source.cs:line 182
   at GenericModConfigMenu.Mod.OpenModMenuNew(IManifest mod, String page, Nullable`1 listScrollRow) in source.cs:line 215
   at SpaceShared.UI.Table.Update(Boolean isOffScreen) in source.cs:line 110
   at SpaceShared.UI.Container.Update(Boolean isOffScreen) in source.cs:line 83
   at SpaceShared.UI.RootElement.Update(Boolean isOffScreen) in source.cs:line 29
   at GenericModConfigMenu.Framework.SpecificModConfigMenu.update(GameTime time) in source.cs:line 498
   at StardewValley.Menus.TitleMenu.update(GameTime time) in source.cs:line 2008
   at StardewValley.Game1.updateActiveMenu(GameTime gameTime) in source.cs:line 5079
   at StardewValley.Game1._update(GameTime gameTime) in source.cs:line 4376
   at StardewValley.Game1.Update(GameTime gameTime) in source.cs:line 3454
   at StardewModdingAPI.Framework.SCore.OnPlayerInstanceUpdating(SGame instance, GameTime gameTime, Action runUpdate) in source.cs:line 1147
[19:30:45 WARN  game] WARNING: Mismatched UI Mode Push/Pop counts. Correcting.
[19:31:52 ERROR game] An error occurred in the base update loop: System.Collections.Generic.KeyNotFoundException: The given key 'Wally32.CreamCraftables.AT.Building_Mailbox_Winter' was not present in the dictionary.
   at System.Collections.Generic.Dictionary`2.get_Item(TKey key)
   at GenericModConfigMenu.Framework.SpecificModConfigMenu..ctor(ModConfig config, Int32 scrollSpeed, String page, Action`1 openPage, Action returnToList) in source.cs:line 182
   at GenericModConfigMenu.Mod.OpenModMenuNew(IManifest mod, String page, Nullable`1 listScrollRow) in source.cs:line 215
   at SpaceShared.UI.Table.Update(Boolean isOffScreen) in source.cs:line 110
   at SpaceShared.UI.Container.Update(Boolean isOffScreen) in source.cs:line 83
   at SpaceShared.UI.RootElement.Update(Boolean isOffScreen) in source.cs:line 29
   at GenericModConfigMenu.Framework.SpecificModConfigMenu.update(GameTime time) in source.cs:line 498
   at StardewValley.Menus.TitleMenu.update(GameTime time) in source.cs:line 2008
   at StardewValley.Game1.updateActiveMenu(GameTime gameTime) in source.cs:line 5079
   at StardewValley.Game1._update(GameTime gameTime) in source.cs:line 4376
   at StardewValley.Game1.Update(GameTime gameTime) in source.cs:line 3454
   at StardewModdingAPI.Framework.SCore.OnPlayerInstanceUpdating(SGame instance, GameTime gameTime, Action runUpdate) in source.cs:line 1147
[19:31:52 WARN  game] WARNING: Mismatched UI Mode Push/Pop counts. Correcting.
[19:31:52 ERROR game] An error occurred in the base update loop: System.Collections.Generic.KeyNotFoundException: The given key 'Wally32.CreamCraftables.AT.Building_Mailbox_Winter' was not present in the dictionary.
   at System.Collections.Generic.Dictionary`2.get_Item(TKey key)
   at GenericModConfigMenu.Framework.SpecificModConfigMenu..ctor(ModConfig config, Int32 scrollSpeed, String page, Action`1 openPage, Action returnToList) in source.cs:line 182
   at GenericModConfigMenu.Mod.OpenModMenuNew(IManifest mod, String page, Nullable`1 listScrollRow) in source.cs:line 215
   at SpaceShared.UI.Table.Update(Boolean isOffScreen) in source.cs:line 110
   at SpaceShared.UI.Container.Update(Boolean isOffScreen) in source.cs:line 83
   at SpaceShared.UI.RootElement.Update(Boolean isOffScreen) in source.cs:line 29
   at GenericModConfigMenu.Framework.SpecificModConfigMenu.update(GameTime time) in source.cs:line 498
   at StardewValley.Menus.TitleMenu.update(GameTime time) in source.cs:line 2008
   at StardewValley.Game1.updateActiveMenu(GameTime gameTime) in source.cs:line 5079
   at StardewValley.Game1._update(GameTime gameTime) in source.cs:line 4376
   at StardewValley.Game1.Update(GameTime gameTime) in source.cs:line 3454
   at StardewModdingAPI.Framework.SCore.OnPlayerInstanceUpdating(SGame instance, GameTime gameTime, Action runUpdate) in source.cs:line 1147
[19:31:52 WARN  game] WARNING: Mismatched UI Mode Push/Pop counts. Correcting.
[19:31:52 ERROR game] An error occurred in the base update loop: System.Collections.Generic.KeyNotFoundException: The given key 'Wally32.CreamCraftables.AT.Building_Mailbox_Winter' was not present in the dictionary.
   at System.Collections.Generic.Dictionary`2.get_Item(TKey key)
   at GenericModConfigMenu.Framework.SpecificModConfigMenu..ctor(ModConfig config, Int32 scrollSpeed, String page, Action`1 openPage, Action returnToList) in source.cs:line 182
   at GenericModConfigMenu.Mod.OpenModMenuNew(IManifest mod, String page, Nullable`1 listScrollRow) in source.cs:line 215
   at SpaceShared.UI.Table.Update(Boolean isOffScreen) in source.cs:line 110
   at SpaceShared.UI.Container.Update(Boolean isOffScreen) in source.cs:line 83
   at SpaceShared.UI.RootElement.Update(Boolean isOffScreen) in source.cs:line 29
   at GenericModConfigMenu.Framework.SpecificModConfigMenu.update(GameTime time) in source.cs:line 498
   at StardewValley.Menus.TitleMenu.update(GameTime time) in source.cs:line 2008
   at StardewValley.Game1.updateActiveMenu(GameTime gameTime) in source.cs:line 5079
   at StardewValley.Game1._update(GameTime gameTime) in source.cs:line 4376
   at StardewValley.Game1.Update(GameTime gameTime) in source.cs:line 3454
   at StardewModdingAPI.Framework.SCore.OnPlayerInstanceUpdating(SGame instance, GameTime gameTime, Action runUpdate) in source.cs:line 1147
[19:31:52 WARN  game] WARNING: Mismatched UI Mode Push/Pop counts. Correcting.
[19:31:52 ERROR game] An error occurred in the base update loop: System.Collections.Generic.KeyNotFoundException: The given key 'Wally32.CreamCraftables.AT.Building_Mailbox_Winter' was not present in the dictionary.
   at System.Collections.Generic.Dictionary`2.get_Item(TKey key)
   at GenericModConfigMenu.Framework.SpecificModConfigMenu..ctor(ModConfig config, Int32 scrollSpeed, String page, Action`1 openPage, Action returnToList) in source.cs:line 182
   at GenericModConfigMenu.Mod.OpenModMenuNew(IManifest mod, String page, Nullable`1 listScrollRow) in source.cs:line 215
   at SpaceShared.UI.Table.Update(Boolean isOffScreen) in source.cs:line 110
   at SpaceShared.UI.Container.Update(Boolean isOffScreen) in source.cs:line 83
   at SpaceShared.UI.RootElement.Update(Boolean isOffScreen) in source.cs:line 29
   at GenericModConfigMenu.Framework.SpecificModConfigMenu.update(GameTime time) in source.cs:line 498
   at StardewValley.Menus.TitleMenu.update(GameTime time) in source.cs:line 2008
   at StardewValley.Game1.updateActiveMenu(GameTime gameTime) in source.cs:line 5079
   at StardewValley.Game1._update(GameTime gameTime) in source.cs:line 4376
   at StardewValley.Game1.Update(GameTime gameTime) in source.cs:line 3454
   at StardewModdingAPI.Framework.SCore.OnPlayerInstanceUpdating(SGame instance, GameTime gameTime, Action runUpdate) in source.cs:line 1147
[19:31:52 WARN  game] WARNING: Mismatched UI Mode Push/Pop counts. Correcting.
[19:31:52 ERROR game] An error occurred in the base update loop: System.Collections.Generic.KeyNotFoundException: The given key 'Wally32.CreamCraftables.AT.Building_Mailbox_Winter' was not present in the dictionary.
   at System.Collections.Generic.Dictionary`2.get_Item(TKey key)
   at GenericModConfigMenu.Framework.SpecificModConfigMenu..ctor(ModConfig config, Int32 scrollSpeed, String page, Action`1 openPage, Action returnToList) in source.cs:line 182
   at GenericModConfigMenu.Mod.OpenModMenuNew(IManifest mod, String page, Nullable`1 listScrollRow) in source.cs:line 215
   at SpaceShared.UI.Table.Update(Boolean isOffScreen) in source.cs:line 110
   at SpaceShared.UI.Container.Update(Boolean isOffScreen) in source.cs:line 83
   at SpaceShared.UI.RootElement.Update(Boolean isOffScreen) in source.cs:line 29
   at GenericModConfigMenu.Framework.SpecificModConfigMenu.update(GameTime time) in source.cs:line 498
   at StardewValley.Menus.TitleMenu.update(GameTime time) in source.cs:line 2008
   at StardewValley.Game1.updateActiveMenu(GameTime gameTime) in source.cs:line 5079
   at StardewValley.Game1._update(GameTime gameTime) in source.cs:line 4376
   at StardewValley.Game1.Update(GameTime gameTime) in source.cs:line 3454
   at StardewModdingAPI.Framework.SCore.OnPlayerInstanceUpdating(SGame instance, GameTime gameTime, Action runUpdate) in source.cs:line 1147
[19:31:52 WARN  game] WARNING: Mismatched UI Mode Push/Pop counts. Correcting.
[19:31:52 ERROR game] An error occurred in the base update loop: System.Collections.Generic.KeyNotFoundException: The given key 'Wally32.CreamCraftables.AT.Building_Mailbox_Winter' was not present in the dictionary.
   at System.Collections.Generic.Dictionary`2.get_Item(TKey key)
   at GenericModConfigMenu.Framework.SpecificModConfigMenu..ctor(ModConfig config, Int32 scrollSpeed, String page, Action`1 openPage, Action returnToList) in source.cs:line 182
   at GenericModConfigMenu.Mod.OpenModMenuNew(IManifest mod, String page, Nullable`1 listScrollRow) in source.cs:line 215
   at SpaceShared.UI.Table.Update(Boolean isOffScreen) in source.cs:line 110
   at SpaceShared.UI.Container.Update(Boolean isOffScreen) in source.cs:line 83
   at SpaceShared.UI.RootElement.Update(Boolean isOffScreen) in source.cs:line 29
   at GenericModConfigMenu.Framework.SpecificModConfigMenu.update(GameTime time) in source.cs:line 498
   at StardewValley.Menus.TitleMenu.update(GameTime time) in source.cs:line 2008
   at StardewValley.Game1.updateActiveMenu(GameTime gameTime) in source.cs:line 5079
   at StardewValley.Game1._update(GameTime gameTime) in source.cs:line 4376
   at StardewValley.Game1.Update(GameTime gameTime) in source.cs:line 3454
   at StardewModdingAPI.Framework.SCore.OnPlayerInstanceUpdating(SGame instance, GameTime gameTime, Action runUpdate) in source.cs:line 1147
[19:31:52 WARN  game] WARNING: Mismatched UI Mode Push/Pop counts. Correcting.
```
