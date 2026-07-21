Add-Type -AssemblyName System.Drawing

$iconPath = "C:\Users\mkkni\OneDrive\Desktop\project\frontend\assets\icon.png"
$splashPath = "C:\Users\mkkni\OneDrive\Desktop\project\frontend\assets\splash.png"

# Convert Icon
if (Test-Path $iconPath) {
    Write-Host "Converting icon to true PNG format..."
    $img = [System.Drawing.Image]::FromFile($iconPath)
    $tempIcon = "C:\Users\mkkni\OneDrive\Desktop\project\frontend\assets\icon_temp.png"
    $img.Save($tempIcon, [System.Drawing.Imaging.ImageFormat]::Png)
    $img.Dispose()
    Remove-Item $iconPath
    Rename-Item $tempIcon "icon.png"
    Write-Host "Icon converted successfully."
}

# Convert Splash
if (Test-Path $splashPath) {
    Write-Host "Converting splash to true PNG format..."
    $img = [System.Drawing.Image]::FromFile($splashPath)
    $tempSplash = "C:\Users\mkkni\OneDrive\Desktop\project\frontend\assets\splash_temp.png"
    $img.Save($tempSplash, [System.Drawing.Imaging.ImageFormat]::Png)
    $img.Dispose()
    Remove-Item $splashPath
    Rename-Item $tempSplash "splash.png"
    Write-Host "Splash converted successfully."
}
