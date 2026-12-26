Set-Location "$PSScriptRoot\.."
$ErrorActionPreference = 'Stop'
$id=[int](Get-Content Saved/web.pid)
$p=Get-CimInstance Win32_Process -Filter "ProcessId=$id"
if (!$p -or $p.Name -ne 'node.exe' -or !$p.CommandLine.Contains("$PWD\serve.cjs")) { throw 'Unexpected signalling process' }
Stop-Process -Id $id
Start-Sleep 1
$new=Start-Process -FilePath node -ArgumentList ('"' + $PWD + '\serve.cjs"') -WorkingDirectory $PWD -WindowStyle Hidden -RedirectStandardOutput Saved/web.log -RedirectStandardError Saved/web-err.log -PassThru
Set-Content Saved/web.pid $new.Id
