param([string]$Editor = 'C:\Program Files\Unity\Hub\Editor\6000.5.3f1\Editor\Unity.exe')
$ErrorActionPreference = 'Stop'
Set-Location "$PSScriptRoot/.."
$root = Join-Path $PWD '.unity-build'
New-Item -ItemType Directory -Force "$root/Assets","$root/Packages","$root/ProjectSettings","dist/Player" | Out-Null
Copy-Item apps/unity/* "$root/Assets" -Recurse -Force
'{"dependencies":{"com.unity.modules.imgui":"1.0.0","com.unity.modules.jsonserialize":"1.0.0"}}' | Set-Content "$root/Packages/manifest.json" -Encoding ASCII
'm_EditorVersion: 6000.5.3f1' | Set-Content "$root/ProjectSettings/ProjectVersion.txt" -Encoding ASCII
$process = Start-Process -FilePath $Editor -ArgumentList "-batchmode -nographics -quit -projectPath `"$root`" -executeMethod PlayerBuild.Build -logFile `"$root/build.log`"" -WindowStyle Hidden -PassThru
$process.WaitForExit()
if ($process.ExitCode -ne 0 -or !(Test-Path dist/Player/Surface.exe)) { Get-Content "$root/build.log" -Tail 30; throw 'Unity build failed' }
