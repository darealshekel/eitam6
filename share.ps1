param([string]$Origin='https://eitam6.vercel.app')
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if ($Origin -notmatch '^https://[a-z0-9-]+\.vercel\.app$') { throw 'Expected an HTTPS Vercel origin.' }
if (!(Test-Path Saved/game.pid) -or !(Get-Process -Id ([int](Get-Content Saved/game.pid)) -ErrorAction SilentlyContinue)) {
    throw 'Start the game using .\play.ps1 first.'
}
for ($attempt=0;$attempt -lt 90;$attempt++) {
    if (Select-String -Path Saved/Logs/EilatRun.log -Pattern 'OnJoined. Local participant joined' -Quiet -ErrorAction SilentlyContinue) { break }
    Start-Sleep -Seconds 2
}
if ($attempt -eq 90) { throw 'Unreal has not connected to the signalling server.' }
Set-Content Saved/Friend.txt 'Starting...'
Start-Sleep -Seconds 3
$p=Start-Process node -WindowStyle Hidden -ArgumentList @('stream/share.cjs',$Origin) -WorkingDirectory $PSScriptRoot -RedirectStandardOutput Saved/share.log -RedirectStandardError Saved/share.err -PassThru
for ($i=0;$i -lt 100;$i++) {
    if ($p.HasExited) { throw (Get-Content Saved/share.err -Raw) }
    if ((Get-Content Saved/Friend.txt -Raw).StartsWith('https://')) { Write-Host 'Invite ready in Saved/Friend.txt'; return }
    Start-Sleep -Seconds 1
}
throw 'Check Saved/share.err for connection errors.'
