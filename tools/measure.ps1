param([ValidateRange(1,1000)][int]$Runs=20)
$ErrorActionPreference = 'Stop'
$root = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
[void][IO.Directory]::CreateDirectory($root)
$times = @{read=@(); write=@()}
$peaks = @()
try {
    foreach ($run in 1..$Runs) {
        $save = Join-Path $root "$run.save"
        $engine = New-Object System.Diagnostics.Process
        $engine.StartInfo.FileName = (Resolve-Path "$PSScriptRoot/../dist/helliyard.exe").Path
        $engine.StartInfo.Arguments = "-save `"$save`""
        $engine.StartInfo.UseShellExecute = $false
        $engine.StartInfo.CreateNoWindow = $true
        $engine.StartInfo.RedirectStandardInput = $true
        $engine.StartInfo.RedirectStandardOutput = $true
        [void]$engine.Start()
        try {
            foreach ($revision in 0..16) {
                if ($revision -eq 0) {
                    $line = '{"v":1,"type":"read"}'
                    $kind = 'read'
                } else {
                    $to = if ($revision % 2) { 'city' } else { 'helliyard' }
                    $line = @{v=1; type='travel'; id="t$revision"; revision=($revision-1); to=$to} | ConvertTo-Json -Compress
                    $kind = 'write'
                }
                $watch = [Diagnostics.Stopwatch]::StartNew()
                $engine.StandardInput.WriteLine($line)
                $reply = $engine.StandardOutput.ReadLineAsync()
                if (!$reply.Wait(10000)) { throw 'Timeout' }
                $watch.Stop()
                if (($reply.Result | ConvertFrom-Json).revision -ne $revision) { throw $reply.Result }
                $times[$kind] += $watch.Elapsed.TotalMilliseconds
            }
            $engine.Refresh()
            $peaks += $engine.PeakWorkingSet64
            $engine.StandardInput.Close()
            if (!$engine.WaitForExit(5000) -or $engine.ExitCode -ne 0) { throw 'Engine failed' }
        } finally {
            if (!$engine.HasExited) { $engine.Kill(); $engine.WaitForExit() }
            $engine.Dispose()
        }
        Remove-Item -LiteralPath $save
        Remove-Item -LiteralPath "$save.lock"
    }
} finally {
    [IO.Directory]::Delete($root)
}
foreach ($kind in 'read','write') {
    $sorted = @($times[$kind] | Sort-Object)
    "$kind n=$($sorted.Count) p50=$($sorted[[math]::Ceiling($sorted.Count*.50)-1]) ms p95=$($sorted[[math]::Ceiling($sorted.Count*.95)-1]) ms"
}
"Max peak working set (MiB): $([Math]::Round(($peaks | Measure-Object -Maximum).Maximum / 1MB, 2))"
