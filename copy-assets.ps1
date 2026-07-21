$src = "C:\Users\mkkni\.gemini\antigravity-ide\brain\2f348d80-e2d3-4b2b-a6c7-eeae5a023d32\smart_mess_splash_1784129880395.png"
$iconSrc = "C:\Users\mkkni\.gemini\antigravity-ide\brain\2f348d80-e2d3-4b2b-a6c7-eeae5a023d32\smart_mess_icon_1784130032947.png"
$resBase = "C:\Users\mkkni\OneDrive\Desktop\project\frontend\android\app\src\main\res"

$densities = @("drawable-hdpi","drawable-mdpi","drawable-xhdpi","drawable-xxhdpi","drawable-xxxhdpi")

foreach ($d in $densities) {
    $targetDir = Join-Path $resBase $d
    if (Test-Path $targetDir) {
        $targetFile = Join-Path $targetDir "splashscreen_logo.png"
        Copy-Item -Path $src -Destination $targetFile -Force
        Write-Host "Copied splash to $d"
    } else {
        Write-Host "Skipped $d (does not exist)"
    }
}

# Also copy to mipmap folders for icon
$mipmapDensities = @("mipmap-hdpi","mipmap-mdpi","mipmap-xhdpi","mipmap-xxhdpi","mipmap-xxxhdpi")
foreach ($d in $mipmapDensities) {
    $targetDir = Join-Path $resBase $d
    if (Test-Path $targetDir) {
        $targetFile = Join-Path $targetDir "ic_launcher.png"
        $targetFileRound = Join-Path $targetDir "ic_launcher_round.png"
        Copy-Item -Path $iconSrc -Destination $targetFile -Force
        Copy-Item -Path $iconSrc -Destination $targetFileRound -Force
        Write-Host "Copied icon to $d"
    }
}

Write-Host "Done!"
