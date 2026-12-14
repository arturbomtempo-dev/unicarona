$failures = 0

function Check($name, $ok, $hint) {
  if ($ok) {
    Write-Host "[ok]      $name" -ForegroundColor Green
  } else {
    Write-Host "[missing] $name. $hint" -ForegroundColor Yellow
    $script:failures++
  }
}

$nodeMajor = 0
try { $nodeMajor = [int]((node -v).TrimStart("v").Split(".")[0]) } catch {}
Check "Node 20 or newer" ($nodeMajor -ge 20) "winget install OpenJS.NodeJS.LTS"

$javaExe = $null
if ($env:JAVA_HOME) { $javaExe = Join-Path $env:JAVA_HOME "bin\java.exe" }
$javaOut = ""
if ($javaExe -and (Test-Path $javaExe)) { $javaOut = cmd /c "`"$javaExe`" -version 2>&1" | Out-String }
Check "JAVA_HOME set and pointing to JDK 17" ($javaOut -match 'version "17') "winget install EclipseAdoptium.Temurin.17.JDK and set JAVA_HOME to the JDK folder, without \bin at the end"
Check "_JAVA_OPTIONS not set" (-not $env:_JAVA_OPTIONS) "Remove the _JAVA_OPTIONS variable"

Check "ANDROID_HOME short and without spaces (C:\Android)" ($env:ANDROID_HOME -and $env:ANDROID_HOME -notmatch " " -and $env:ANDROID_HOME.Length -le 20) "Use C:\Android, or a junction to the SDK: cmd /c mklink /J C:\Android <SDK folder>"
Check "sdkmanager on the PATH" ([bool](Get-Command sdkmanager -ErrorAction SilentlyContinue)) "Add cmdline-tools\latest\bin to the PATH"
Check "adb on the PATH" ([bool](Get-Command adb -ErrorAction SilentlyContinue)) "sdkmanager `"platform-tools`" and add it to the PATH"

Check "CMake 3.31.6 installed in the SDK" ($env:ANDROID_HOME -and (Test-Path "$env:ANDROID_HOME\cmake\3.31.6")) "sdkmanager `"cmake;3.31.6`""

Check "GRADLE_USER_HOME short and without spaces (C:\g)" ($env:GRADLE_USER_HOME -and $env:GRADLE_USER_HOME -notmatch " " -and $env:GRADLE_USER_HOME.Length -le 8) "Set GRADLE_USER_HOME=C:\g"
Check "Project path short and without spaces (up to 45 characters)" ((Get-Location).Path -notmatch " " -and (Get-Location).Path.Length -le 45) "Clone into a short path without spaces, such as C:\u"
$long = (Get-ItemProperty "HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem" -ErrorAction SilentlyContinue).LongPathsEnabled
Check "LongPathsEnabled = 1" ($long -eq 1) "Enable long paths on Windows (required, but not enough)"

$ramGb = [math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB)
Check "8 GB of RAM or more (measured: $ramGb GB)" ($ramGb -ge 8) "16 GB is more comfortable"
$freeGb = [math]::Round((Get-PSDrive C).Free / 1GB)
Check "15 GB free on C: (measured: $freeGb GB)" ($freeGb -ge 15) "Free up space"

if ($env:ANDROID_HOME -and (Test-Path "$env:ANDROID_HOME\cmake")) {
  Get-ChildItem "$env:ANDROID_HOME\cmake" -Recurse -Filter ninja.exe -ErrorAction SilentlyContinue |
    ForEach-Object { Write-Host "[info]    ninja at $($_.FullName): $(& $_.FullName --version)" }
}
if (Get-Command adb -ErrorAction SilentlyContinue) {
  Write-Host "[info]    Devices connected to adb:"
  adb devices
}
Write-Host "[info]    Virtualization enabled (emulator): $((Get-CimInstance Win32_ComputerSystem).HypervisorPresent)"

if ($failures -eq 0) { Write-Host "All good." -ForegroundColor Green }
else { Write-Host "$failures item(s) to fix." -ForegroundColor Yellow }
