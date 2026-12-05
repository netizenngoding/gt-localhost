$ErrorActionPreference = "Stop"
$dest = Join-Path (Get-Location) "data\cache\audio\notes"
New-Item -ItemType Directory -Force -Path $dest | Out-Null
$insts = @("piano","bass","drum","sax","flute","lyre","violin","electric_guitar","spanish_guitar","mexican_trumpet")
$ok = 0; $fail = @()
foreach ($i in $insts) {
  foreach ($n in 0..25) {
    $name = "{0}_{1}.wav" -f $i, $n
    $p = Join-Path $dest $name
    if ((Test-Path $p) -and ((Get-Item $p).Length -gt 0)) { $ok++; continue }
    try {
      Invoke-WebRequest -Uri ("https://play.creativeps.eu/cache/audio/notes/" + $name) -OutFile $p -TimeoutSec 30 -UseBasicParsing
      $ok++
    } catch { $fail += $name }
  }
}
foreach ($n in @(20,22)) {
  $name = "spooky_{0}.wav" -f $n
  $p = Join-Path $dest $name
  try { Invoke-WebRequest -Uri ("https://play.creativeps.eu/cache/audio/notes/" + $name) -OutFile $p -TimeoutSec 30 -UseBasicParsing; $ok++ } catch { $fail += $name }
}
"downloaded: $ok"
"failed: " + ($fail -join ",")
"files: " + (Get-ChildItem $dest -File | Measure-Object).Count
"bytes: " + ((Get-ChildItem $dest -File | Measure-Object -Property Length -Sum).Sum)