param([string]$Script="district.py",[string]$UE="$HOME\Epic Games\UE_5.9")
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
& "$UE\Engine\Binaries\Win64\UnrealEditor-Cmd.exe" "$PSScriptRoot\EilatRun.uproject" -run=pythonscript "-script=$PSScriptRoot\$Script" -Unattended -NoSplash -nullrhi -log=District.log -nosound -NoP4 -NoAnalytics -NoCrashDialog -stdout -FullStdOutLogOutput | Select-String "EILAT:|: Error:|Fatal error"
exit $LASTEXITCODE
