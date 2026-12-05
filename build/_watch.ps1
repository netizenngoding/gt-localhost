$out = Join-Path (Get-Location) 'logs\bench_watch.log'
Remove-Item $out -Force -ErrorAction SilentlyContinue
for ($i = 0; $i -lt 60; $i++) {
  $bp = (Get-NetTCPConnection -LocalPort 3010 -State Listen -ErrorAction SilentlyContinue).OwningProcess
  $line = 't=' + [DateTime]::Now.ToString('HH:mm:ss')
  if ($bp) {
    $p = Get-Process -Id $bp
    $line += ' cpuPct=' + [math]::Round(($p.TotalProcessorTime.TotalMilliseconds) / (([datetime]::Now - $p.StartTime).TotalMilliseconds) * 100, 1)
    $line += ' rssMB=' + [math]::Round($p.WorkingSet64 / 1MB, 0)
  }
  $perf = Select-String -Path (Join-Path (Get-Location) 'logs\bench.out.log') -Pattern '\[perf\]' | Select-Object -Last 1
  if ($perf) { $line += ' | ' + $perf.Line.Trim() }
  Add-Content -Path $out -Value $line
  Start-Sleep -Seconds 10
}