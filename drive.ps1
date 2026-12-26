param([string]$UE="$HOME\Epic Games\UE_5.9",[switch]$Light)
Set-Location $PSScriptRoot
$ErrorActionPreference='Stop'
$Game = "$UE\Engine\Binaries\Win64\UnrealEditor.exe"
if (!(Test-Path 'Saved/client.js')) { throw 'Run setup.ps1 first.' }
if (Get-CimInstance Win32_Process -Filter "Name='UnrealEditor.exe'" | Where-Object { $_.CommandLine -like "*$PSScriptRoot\EilatRun.uproject* -game *" }) {
    throw 'The offscreen game is already running.'
}
$fps = if ($Light) {30} else {60}
$resolution = if ($Light) {'-ResX=960 -ResY=480'} else {'-ResX=1280 -ResY=640'}
$gameArgs = @(
    ('"' + $PSScriptRoot + '\EilatRun.uproject"'),
    '/Game/Run/Neviot', '-game','-Unattended','-NoSplash','-NoP4','-NoAnalytics','-NoCrashDialog',
    '-RenderOffscreen','-Windowed',$resolution,'-ForceRes','-AudioMixer','-NoScreenMessages',
    '-PixelStreamingURL=ws://127.0.0.1:8898','-PixelStreamingEncoderCodec=H264',"-PixelStreamingWebRTCFps=$fps",
    '-PixelStreamingDisableLatencyTester','-PixelStreamingIgnoreKeys=Tilde,F1,F2,F3,F4,F5,F6,F7,F8,F9,F10,F11,F12',
    '-PixelStreamingDecoupleFramerate','-PixelStreamingWebRTCMaxBitrate=12000000',
    ('-ExecCmds="t.MaxFPS ' + $fps + ',DisableAllScreenMessages"')
)
if ($Light) { $gameArgs += '-corelimit=4' }
$process = Start-Process -FilePath $Game -WorkingDirectory $PSScriptRoot -ArgumentList $gameArgs -WindowStyle Hidden -PassThru
Set-Content -Path Saved/game.pid -Value $process.Id
$process.Id
