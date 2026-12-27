param([switch]$WithLocalLibrary, [string]$Editor = 'C:\Program Files\Unity\Hub\Editor\6000.5.3f1\Editor\Unity.exe')
$ErrorActionPreference = 'Stop'
Set-Location "$PSScriptRoot/.."
$folder = if ($WithLocalLibrary) { '.unity-build-reference-local' } else { '.unity-build-reference' }
$root = Join-Path $PWD $folder
New-Item -ItemType Directory -Force $root | Out-Null
$source = (Resolve-Path ../Game-Unity).Path.Replace('\','/')
git -c "safe.directory=$source" -C $source archive -o "$root/source.zip" 326024567da47e438442ee30ffba3dad32d16f58 Assets Packages ProjectSettings
if ($LASTEXITCODE) { throw 'Archive failed' }
Expand-Archive "$root/source.zip" -DestinationPath $root -Force
if ($WithLocalLibrary) {
    $lib = 'Assets/_Project/Scripts/Library'
    New-Item -ItemType Directory -Force "$root/$lib" | Out-Null
    foreach ($name in 'ArteDatabase.cs','SkillData.cs','SkillDatabase.cs') {
        Copy-Item "$source/$lib/$name","$source/$lib/$name.meta" "$root/$lib" -Force
        Write-Output (Get-FileHash "$root/$lib/$name").Hash
    }
} elseif (Test-Path "$root/Assets/_Project/Scripts/Library") { throw 'Unexpected local library in reference' }
$report = Join-Path $root ("tests-" + [guid]::NewGuid() + ".xml")
$process = Start-Process -FilePath $Editor -ArgumentList "-batchmode -nographics -projectPath `"$root`" -runTests -testPlatform EditMode -testResults `"$report`" -logFile `"$root/tests.log`"" -WindowStyle Hidden -PassThru
$process.WaitForExit()
if (!(Test-Path $report)) { Get-Content "$root/tests.log" -Tail 16; throw 'No EditMode results' }
$run = ([xml](Get-Content $report -Encoding UTF8 -Raw)).'test-run'
$run | Select-Object total,passed,failed,skipped,result | Format-List
$run.SelectNodes("//test-case[@result='Failed']") | ForEach-Object { Write-Output $_.fullname; Write-Output $_.failure.message.InnerText }
if ($process.ExitCode -ne 0 -or $run.result -ne 'Passed' -or [int]$run.passed -lt 1) {throw "EditMode failed, see $report"}
