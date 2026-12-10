$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ScriptDir
$PublicDir = Join-Path $RepoRoot "public"
$OutApkDir = Join-Path $PublicDir "downloads"
$OutApk = Join-Path $OutApkDir "sonic-beat.apk"
$BuildDir = Join-Path $ScriptDir "build"
$AssetsStageDir = Join-Path $BuildDir "assets"
$WwwStageDir = Join-Path $AssetsStageDir "www"
$ResDir = Join-Path $ScriptDir "res"
$SrcDir = Join-Path $ScriptDir "src"
$GenDir = Join-Path $BuildDir "gen"
$ClassesDir = Join-Path $BuildDir "classes"
$DexDir = Join-Path $BuildDir "dex"
$KeystorePath = Join-Path $ScriptDir "sonicbeat.keystore"

# Locate Android SDK
$SdkRoot = @($env:ANDROID_HOME, $env:ANDROID_SDK_ROOT, (Join-Path $env:LOCALAPPDATA "Android\Sdk")) |
  Where-Object { $_ -and (Test-Path $_) } |
  Select-Object -First 1

if (-not $SdkRoot) {
  throw "Android SDK not found. Set ANDROID_HOME or install Android SDK."
}

$BuildToolsDir = Get-ChildItem (Join-Path $SdkRoot "build-tools") -Directory |
  Sort-Object Name -Descending |
  Select-Object -First 1
if (-not $BuildToolsDir) {
  throw "No Android build-tools found under $SdkRoot\build-tools"
}

$PlatformDir = Get-ChildItem (Join-Path $SdkRoot "platforms") -Directory |
  Where-Object { Test-Path (Join-Path $_.FullName "android.jar") } |
  Sort-Object Name -Descending |
  Select-Object -First 1
if (-not $PlatformDir) {
  throw "No Android platform android.jar found under $SdkRoot\platforms"
}

$Aapt2 = Join-Path $BuildToolsDir.FullName "aapt2.exe"
$D8 = Join-Path $BuildToolsDir.FullName "d8.bat"
$ZipAlign = Join-Path $BuildToolsDir.FullName "zipalign.exe"
$ApkSigner = Join-Path $BuildToolsDir.FullName "apksigner.bat"
$AndroidJar = Join-Path $PlatformDir.FullName "android.jar"

Write-Host "Using Android SDK: $SdkRoot"
Write-Host "Using build-tools: $($BuildToolsDir.Name), platform: $($PlatformDir.Name)"

# Clean build directory
if (Test-Path $BuildDir) {
  Remove-Item -Recurse -Force $BuildDir
}
New-Item -ItemType Directory -Force -Path $WwwStageDir, $GenDir, $ClassesDir, $DexDir, $OutApkDir | Out-Null

# Stage web assets (exclude downloads/ so APK does not embed itself)
Copy-Item (Join-Path $PublicDir "index.html") (Join-Path $WwwStageDir "index.html")
Copy-Item (Join-Path $PublicDir "styles.css") (Join-Path $WwwStageDir "styles.css")
Copy-Item (Join-Path $PublicDir "app.js") (Join-Path $WwwStageDir "app.js")
Copy-Item -Recurse -Force (Join-Path $PublicDir "assets") (Join-Path $WwwStageDir "assets")

# Generate Android launcher icons from sonic-beat-logo.jpg
Add-Type -AssemblyName System.Drawing
$LogoPath = Join-Path $PublicDir "assets\sonic-beat-logo.jpg"
if (-not (Test-Path $LogoPath)) {
  throw "Logo image not found at $LogoPath"
}

$SrcImg = [System.Drawing.Image]::FromFile($LogoPath)
try {
  $Densities = @(
    @{ Name = "mipmap-mdpi"; Size = 48 },
    @{ Name = "mipmap-hdpi"; Size = 72 },
    @{ Name = "mipmap-xhdpi"; Size = 96 },
    @{ Name = "mipmap-xxhdpi"; Size = 144 },
    @{ Name = "mipmap-xxxhdpi"; Size = 192 }
  )

  foreach ($d in $Densities) {
    $MipDir = Join-Path $ResDir $d.Name
    New-Item -ItemType Directory -Force -Path $MipDir | Out-Null
    $sz = $d.Size

    # Square with subtle rounded look
    $bmpSquare = New-Object System.Drawing.Bitmap($sz, $sz)
    $gSq = [System.Drawing.Graphics]::FromImage($bmpSquare)
    $gSq.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $gSq.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $gSq.Clear([System.Drawing.Color]::Transparent)
    $gSq.DrawImage($SrcImg, 0, 0, $sz, $sz)
    $bmpSquare.Save((Join-Path $MipDir "ic_launcher.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $gSq.Dispose()
    $bmpSquare.Dispose()

    # Circular round icon
    $bmpRound = New-Object System.Drawing.Bitmap($sz, $sz)
    $gRd = [System.Drawing.Graphics]::FromImage($bmpRound)
    $gRd.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $gRd.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $gRd.Clear([System.Drawing.Color]::Transparent)
    $clipPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $clipPath.AddEllipse(0, 0, $sz, $sz)
    $gRd.SetClip($clipPath)
    $gRd.DrawImage($SrcImg, 0, 0, $sz, $sz)
    $clipPath.Dispose()
    $bmpRound.Save((Join-Path $MipDir "ic_launcher_round.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $gRd.Dispose()
    $bmpRound.Dispose()
  }
} finally {
  $SrcImg.Dispose()
}

# Compile resources with aapt2
$CompiledResZip = Join-Path $BuildDir "compiled_res.zip"
& $Aapt2 compile --dir $ResDir -o $CompiledResZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed." }

# Link resources + manifest (assets added below with guaranteed POSIX '/' separators)
$BaseApk = Join-Path $BuildDir "base.apk"
$ManifestPath = Join-Path $ScriptDir "AndroidManifest.xml"
& $Aapt2 link `
  -I $AndroidJar `
  --manifest $ManifestPath `
  --java $GenDir `
  -o $BaseApk `
  $CompiledResZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed." }

# Compile Java sources
$JavaFiles = @(Get-ChildItem -Path $GenDir, $SrcDir -Recurse -Filter "*.java" | ForEach-Object { $_.FullName })
& javac -source 1.8 -target 1.8 -encoding UTF-8 -bootclasspath $AndroidJar -d $ClassesDir @JavaFiles
if ($LASTEXITCODE -ne 0) { throw "javac compilation failed." }

# Convert class files to classes.dex with d8
$ClassFiles = @(Get-ChildItem -Path $ClassesDir -Recurse -Filter "*.class" | ForEach-Object { $_.FullName })
$QuotedClasses = ($ClassFiles | ForEach-Object { '"' + $_ + '"' }) -join ' '
& cmd /c "`"$D8`" --min-api 24 --lib `"$AndroidJar`" --output `"$DexDir`" $QuotedClasses"
if ($LASTEXITCODE -ne 0) { throw "d8 dexing failed." }

# Check classes.dex exists
$DexFile = Join-Path $DexDir "classes.dex"
if (-not (Test-Path $DexFile)) {
  throw "classes.dex not generated at $DexFile"
}

# Add classes.dex and assets/www/... into base.apk with forward slashes
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open($BaseApk, [System.IO.Compression.ZipArchiveMode]::Update)
try {
  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $DexFile, "classes.dex", [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
  $assetFiles = Get-ChildItem -Path $AssetsStageDir -Recurse -File
  $baseLen = $AssetsStageDir.Length + 1
  foreach ($f in $assetFiles) {
    $rel = $f.FullName.Substring($baseLen).Replace('\', '/')
    $entryName = "assets/$rel"
    $level = if ($f.Extension -match '\.(jpg|jpeg|png|webp)$') {
      [System.IO.Compression.CompressionLevel]::NoCompression
    } else {
      [System.IO.Compression.CompressionLevel]::Optimal
    }
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $f.FullName, $entryName, $level) | Out-Null
  }
} finally {
  $zip.Dispose()
}

# Align APK
$AlignedApk = Join-Path $BuildDir "aligned.apk"
& $ZipAlign -p -f 4 $BaseApk $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "zipalign failed." }

# Ensure signing keystore exists
if (-not (Test-Path $KeystorePath)) {
  Write-Host "Generating signing keystore..."
  & keytool -genkeypair -v `
    -keystore $KeystorePath `
    -storepass sonicbeat123 `
    -alias sonicbeat `
    -keypass sonicbeat123 `
    -keyalg RSA `
    -keysize 2048 `
    -validity 10000 `
    -dname "CN=Sonic Beat, OU=Studio, O=SonicBeat, L=Local, ST=NA, C=US"
  if ($LASTEXITCODE -ne 0) { throw "keytool failed." }
}

# Sign APK (v1 + v2 + v3)
& $ApkSigner sign `
  --ks $KeystorePath `
  --ks-key-alias sonicbeat `
  --ks-pass pass:sonicbeat123 `
  --key-pass pass:sonicbeat123 `
  --out $OutApk `
  $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed." }

# Verify APK
& $ApkSigner verify --verbose --print-certs $OutApk
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed." }

$ApkInfo = Get-Item $OutApk
Write-Host "Successfully built signed APK: $($ApkInfo.FullName) ($([Math]::Round($ApkInfo.Length / 1KB, 1)) KB)"
