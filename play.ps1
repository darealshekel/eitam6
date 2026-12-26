param([string]$UE="$HOME\Epic Games\UE_5.9",[switch]$Light)
Set-Location $PSScriptRoot
$ErrorActionPreference='Stop'
if (!(Test-Path Saved/client.js)) { throw 'Run setup.ps1 first.' }
if (!(Test-Path "$UE\Engine\Binaries\Win64\UnrealEditor.exe")) { throw 'Check your UE path.' }
$web=Start-Process -FilePath node -ArgumentList ('"' + $PSScriptRoot + '\serve.cjs"') -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -RedirectStandardOutput Saved/web.log -RedirectStandardError Saved/web-err.log -PassThru
Start-Sleep -Seconds 2
if ($web.HasExited) { throw 'Host did not start. See Saved/web-err.log.' }
try {
    Set-Content -Path Saved/web.pid -Value $web.Id
    & "$PSScriptRoot\drive.ps1" -UE $UE -Light:$Light
    Write-Host "PC: http://127.0.0.1:8786/    Phone: see Saved/Phone.txt"
} catch {
    if (!$web.HasExited) { $web.Kill() }
    throw
}
