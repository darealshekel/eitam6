# Optional rebuild from the creator's local capture. Never copy the source recording into the repo.
param([Parameter(Mandatory=$true)][string]$Source)
$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
New-Item -ItemType Directory -Force -Path sound | Out-Null
function Clip($name,$start,$finish) {
    $seconds=$finish-$start
    $tail=$seconds-.075
    & ffmpeg -v error -y -ss $start -i $Source -t $seconds -vn -map_metadata -1 -ac 1 -ar 44100 -af "highpass=f=58,afade=t=in:d=0.024,afade=t=out:st=${tail}:d=0.075" -codec:a libmp3lame -b:a 144k "sound/$name.mp3"
    if($LASTEXITCODE){throw "Audio conversion failed"}
}
Clip neutral 1.12 4.72
Clip up 6.12 13.21
Clip down 15.71 22.95
