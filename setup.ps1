param([string]$UE = "$HOME\Epic Games\UE_5.9")
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$templates = "$UE\Templates"
if (!(Test-Path "$UE\Engine\Binaries\Win64\UnrealEditor.exe")) { throw "Unreal Editor not found at $UE" }
New-Item -ItemType Directory -Force -Path Saved/Logs | Out-Null
function Import-Pack($source,$name) {
    $dest = "Content\$name"
    if (!(Test-Path $dest)) {
        if (!(Test-Path "$templates\$source")) { throw "Missing template $source. Install Templates and Feature Packs." }
        New-Item -ItemType Directory -Force -Path $dest | Out-Null
        Copy-Item "$templates\$source\*" $dest -Recurse
    }
}
Import-Pack "TP_VehicleAdvBP\Content\VehicleTemplate" VehicleTemplate
Import-Pack "TP_FirstPersonBP\Content\FirstPerson" FirstPerson
foreach ($pack in 'Vehicles','Variant_Shooter','Weapons') {
    Import-Pack "TemplateResources\Standard\$pack\Content" $pack
}
foreach ($pack in 'Characters','Input','LevelPrototyping') {
    Import-Pack "TemplateResources\High\$pack\Content" $pack
}

$commit = '3dd2ae8cf07862e4ac488eefe8d709ae15c6d60a'
if (!(Test-Path Infra)) {
    git clone --filter=blob:none --no-checkout https://github.com/EpicGamesExt/PixelStreamingInfrastructure.git Infra
    if ($LASTEXITCODE) { throw 'Cannot clone Epic Pixel Streaming Infrastructure' }
    git -C Infra checkout --detach $commit
    if ($LASTEXITCODE) { throw 'Cannot check out the pinned revision' }
}
if ((git -C Infra rev-parse HEAD) -ne $commit) { throw 'Infra must be at the pinned Epic revision.' }
npm.cmd --prefix Infra ci --ignore-scripts --no-audit --no-fund -w Common -w Signalling -w SignallingWebServer -w Frontend/library
if ($LASTEXITCODE) { throw 'Streaming dependencies failed' }
npm.cmd --prefix Infra run build:cjs -w Common -w Signalling -w Frontend/library
if ($LASTEXITCODE) { throw 'Streaming build failed' }
npm.cmd ci --ignore-scripts --no-audit --no-fund
if ($LASTEXITCODE) { throw 'Client dependencies failed' }
npm.cmd run build
if ($LASTEXITCODE) { throw 'Client build failed' }
