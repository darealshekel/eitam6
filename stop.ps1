Set-Location $PSScriptRoot
$ErrorActionPreference = 'Stop'
foreach ($entry in 'game','web') {
    if (!(Test-Path "Saved/$entry.pid")) { continue }
    $id = [int](Get-Content "Saved/$entry.pid")
    $p = Get-CimInstance Win32_Process -Filter "ProcessId=$id"
    if (!$p) { continue }
    if (($entry -eq 'game' -and $p.Name -eq 'UnrealEditor.exe' -and $p.CommandLine.Contains("$PSScriptRoot\EilatRun.uproject") -and $p.CommandLine.Contains('-RenderOffscreen')) -or
        ($entry -eq 'web' -and $p.Name -eq 'node.exe' -and $p.CommandLine.Contains("$PSScriptRoot\serve.cjs"))) {
        Stop-Process -Id $id
    }
}
