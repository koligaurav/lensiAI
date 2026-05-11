$extensionPath = Resolve-Path ".\dist"
Write-Host "LensAI Extension Loader" 
Write-Host ""

if (-not (Test-Path $extensionPath)) {
    Write-Host "Error: dist folder not found"
    exit 1
}

Write-Host "Path: $extensionPath"

$requiredFiles = @(
    "manifest.json",
    "service-worker-loader.js",
    "popup/popup.html",
    "icons/icon128.png",
    "src/intelligence/ocr-worker.js"
)

foreach ($file in $requiredFiles) {
    $filePath = Join-Path $extensionPath $file
    if (Test-Path $filePath) {
        Write-Host "[OK] $file"
    } else {
        Write-Host "[FAIL] $file"
    }
}

Write-Host ""

$chromePath = "C:\Program Files\Google\Chrome\Application\chrome.exe"
if (-not (Test-Path $chromePath)) {
    $chromePath = "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
}

if (-not (Test-Path $chromePath)) {
    Write-Host "Chrome not found - manual load required"
    Write-Host "1. Open chrome://extensions/"
    Write-Host "2. Enable Developer mode"
    Write-Host "3. Load unpacked: $extensionPath"
    exit 1
}

Write-Host "Starting Chrome..."
& $chromePath --load-extension=$extensionPath
