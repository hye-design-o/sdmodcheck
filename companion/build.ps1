param(
    [Parameter(Mandatory = $true)]
    [string]$GamePath
)
$ErrorActionPreference = 'Stop'
if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) {
    throw '.NET SDK가 필요해요. 설치한 뒤 PowerShell을 다시 열어 주세요.'
}
$gameDirectory = (Resolve-Path -LiteralPath $GamePath).Path
foreach ($name in @('Stardew Valley.dll', 'StardewModdingAPI.dll')) {
    if (-not (Test-Path -LiteralPath (Join-Path $gameDirectory $name))) {
        throw "게임 또는 SMAPI 파일을 찾지 못했어요: $name"
    }
}
$project = Join-Path $PSScriptRoot 'ModGardenBridge/ModGardenBridge.csproj'
& dotnet build $project --configuration Release "-p:GamePath=$gameDirectory"
if ($LASTEXITCODE -ne 0) {
    throw '빌드에 실패했어요. 위 오류 메시지를 확인해 주세요.'
}
$outputDirectory = Join-Path $PSScriptRoot 'ModGardenBridge/bin/Release/net6.0'
foreach ($name in @('ModGardenBridge.dll', 'manifest.json')) {
    if (-not (Test-Path -LiteralPath (Join-Path $outputDirectory $name))) {
        throw "빌드 결과에 필요한 파일이 없어요: $name"
    }
}
Write-Host "빌드 완료: $outputDirectory"
Write-Host 'ModGardenBridge.dll과 manifest.json을 Mods/ModGardenBridge 폴더에 복사해 주세요.'
