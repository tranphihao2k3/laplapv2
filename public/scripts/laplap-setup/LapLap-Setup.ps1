#Requires -Version 5.1
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

[System.Windows.Forms.Application]::EnableVisualStyles()

$ScriptDir     = Split-Path -Parent $MyInvocation.MyCommand.Path
$WallpaperDir  = Join-Path $ScriptDir "Wallpapers"
$DriverWifiDir = Join-Path $ScriptDir "Drivers_WiFi"
$InstallerDir  = Join-Path $ScriptDir "Installers"

foreach ($dir in @($WallpaperDir, $DriverWifiDir, $InstallerDir)) {
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
}

# P/Invoke de doi hinh nen ngay lap tuc
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class WinWallpaper {
    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    public static extern int SystemParametersInfo(int uAction, int uParam, string lpvParam, int fuWinIni);
}
"@

# ================== GIAO DIEN WINFORMS ==================
$form = New-Object System.Windows.Forms.Form
$form.Text = "LapLap - Setup Windows Nhanh"
$form.Size = New-Object System.Drawing.Size(680, 680)
$form.StartPosition = "CenterScreen"
$form.FormBorderStyle = "FixedDialog"
$form.MaximizeBox = $false
$form.BackColor = [System.Drawing.Color]::FromArgb(248, 250, 252)
$form.Font = New-Object System.Drawing.Font("Segoe UI", 9.5)

$lblTitle = New-Object System.Windows.Forms.Label
$lblTitle.Text = "TOOL CÀI ĐẶT WINDOWS TRẮNG - LAPLAP"
$lblTitle.Font = New-Object System.Drawing.Font("Segoe UI", 13, [System.Drawing.FontStyle]::Bold)
$lblTitle.ForeColor = [System.Drawing.Color]::FromArgb(15, 23, 42)
$lblTitle.Location = New-Object System.Drawing.Point(20, 15)
$lblTitle.AutoSize = $true
$form.Controls.Add($lblTitle)

$lblSub = New-Object System.Windows.Forms.Label
$lblSub.Text = "Tự động cài phần mềm ngầm, chỉnh thiết lập Windows, đổi hình nền & cài Driver WiFi offline."
$lblSub.ForeColor = [System.Drawing.Color]::FromArgb(100, 116, 139)
$lblSub.Location = New-Object System.Drawing.Point(20, 44)
$lblSub.AutoSize = $true
$form.Controls.Add($lblSub)

# --- Group 1: Driver WiFi ---
$grpWifi = New-Object System.Windows.Forms.GroupBox
$grpWifi.Text = "1. Driver WiFi (Chạy trước nếu máy chưa có mạng)"
$grpWifi.Location = New-Object System.Drawing.Point(20, 75)
$grpWifi.Size = New-Object System.Drawing.Size(625, 65)
$grpWifi.Font = New-Object System.Drawing.Font("Segoe UI", 9.5, [System.Drawing.FontStyle]::Bold)
$form.Controls.Add($grpWifi)

$chkWifi = New-Object System.Windows.Forms.CheckBox
$chkWifi.Text = "Tự động quét và cài toàn bộ Driver WiFi trong thư mục .\Drivers_WiFi\"
$chkWifi.Font = New-Object System.Drawing.Font("Segoe UI", 9.5)
$chkWifi.Location = New-Object System.Drawing.Point(15, 28)
$chkWifi.AutoSize = $true
$chkWifi.Checked = $true
$grpWifi.Controls.Add($chkWifi)

# --- Group 2: Phan mem co ban ---
$grpApps = New-Object System.Windows.Forms.GroupBox
$grpApps.Text = "2. Phần mềm cơ bản (Cài ngầm - Không hiện cửa sổ cài đặt)"
$grpApps.Location = New-Object System.Drawing.Point(20, 150)
$grpApps.Size = New-Object System.Drawing.Size(625, 165)
$grpApps.Font = New-Object System.Drawing.Font("Segoe UI", 9.5, [System.Drawing.FontStyle]::Bold)
$form.Controls.Add($grpApps)

$script:CancelRequested = $false

function Test-AppInstalled([string]$key) {
    $pathsByKey = @{
        unikey    = @("C:\Program Files\UniKey\UniKey*.exe", "$env:LOCALAPPDATA\UniKey\UniKey*.exe")
        libre     = @("C:\Program Files\LibreOffice\program\soffice.exe", "C:\Program Files (x86)\LibreOffice\program\soffice.exe")
        ultraview = @("C:\Program Files (x86)\UltraViewer\UltraViewer_Desktop.exe", "C:\Program Files\UltraViewer\UltraViewer_Desktop.exe")
        foxit     = @("C:\Program Files (x86)\Foxit Software\Foxit PDF Reader\FoxitPDFReader.exe", "C:\Program Files\Foxit Software\Foxit PDF Reader\FoxitPDFReader.exe")
        chrome    = @("C:\Program Files\Google\Chrome\Application\chrome.exe", "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe")
        vlc       = @("C:\Program Files\VideoLAN\VLC\vlc.exe", "C:\Program Files (x86)\VideoLAN\VLC\vlc.exe")
        winrar    = @("C:\Program Files\WinRAR\WinRAR.exe", "C:\Program Files (x86)\WinRAR\WinRAR.exe")
    }
    if ($pathsByKey.ContainsKey($key)) {
        foreach ($p in $pathsByKey[$key]) {
            if (Test-Path $p) { return $true }
        }
    }
    return $false
}

$appItems = @(
    @{ Key = "unikey";     Text = "UniKey (Gõ tiếng Việt)";                          X = 15;  Y = 28 },
    @{ Key = "libre";      Text = "LibreOffice + Kéo Writer/Impress/Calc ra Desktop"; X = 240; Y = 28 },
    @{ Key = "ultraview";  Text = "UltraViewer (Điều khiển từ xa)";                  X = 15;  Y = 60 },
    @{ Key = "foxit";      Text = "Foxit PDF Reader";                                X = 240; Y = 60 },
    @{ Key = "chrome";     Text = "Google Chrome";                                   X = 15;  Y = 92 },
    @{ Key = "vlc";        Text = "VLC Media Player";                                X = 240; Y = 92 },
    @{ Key = "winrar";     Text = "WinRAR";                                          X = 15;  Y = 124 }
)

$appCheckboxes = @{}
foreach ($item in $appItems) {
    $installed = Test-AppInstalled $item.Key
    $cb = New-Object System.Windows.Forms.CheckBox
    $cb.Text = if ($installed) { "$($item.Text) (Đã cài)" } else { $item.Text }
    $cb.Font = New-Object System.Drawing.Font("Segoe UI", 9.5)
    if ($installed) { $cb.ForeColor = [System.Drawing.Color]::FromArgb(100, 116, 139) }
    $cb.Location = New-Object System.Drawing.Point($item.X, $item.Y)
    $cb.AutoSize = $true
    $cb.Checked = -not $installed
    $grpApps.Controls.Add($cb)
    $appCheckboxes[$item.Key] = $cb
}

# --- Group 3: Cai dat Windows ---
$grpSettings = New-Object System.Windows.Forms.GroupBox
$grpSettings.Text = "3. Thiết lập Windows"
$grpSettings.Location = New-Object System.Drawing.Point(20, 325)
$grpSettings.Size = New-Object System.Drawing.Size(625, 130)
$grpSettings.Font = New-Object System.Drawing.Font("Segoe UI", 9.5, [System.Drawing.FontStyle]::Bold)
$form.Controls.Add($grpSettings)

$chkTimezone = New-Object System.Windows.Forms.CheckBox
$chkTimezone.Text = "Chỉnh múi giờ sang Hanoi (UTC+7) & Sync giờ ngay"
$chkTimezone.Font = New-Object System.Drawing.Font("Segoe UI", 9.5)
$chkTimezone.Location = New-Object System.Drawing.Point(15, 26)
$chkTimezone.AutoSize = $true
$chkTimezone.Checked = $true
$grpSettings.Controls.Add($chkTimezone)

$chkDesktopIcons = New-Object System.Windows.Forms.CheckBox
$chkDesktopIcons.Text = "Hiện This PC, Thùng rác, Control Panel ra Desktop"
$chkDesktopIcons.Font = New-Object System.Drawing.Font("Segoe UI", 9.5)
$chkDesktopIcons.Location = New-Object System.Drawing.Point(15, 52)
$chkDesktopIcons.AutoSize = $true
$chkDesktopIcons.Checked = $true
$grpSettings.Controls.Add($chkDesktopIcons)

$chkUKFormat = New-Object System.Windows.Forms.CheckBox
$chkUKFormat.Text = "Đổi định dạng ngày/giờ sang United Kingdom (dd/MM/yyyy)"
$chkUKFormat.Font = New-Object System.Drawing.Font("Segoe UI", 9.5)
$chkUKFormat.Location = New-Object System.Drawing.Point(15, 78)
$chkUKFormat.AutoSize = $true
$chkUKFormat.Checked = $true
$grpSettings.Controls.Add($chkUKFormat)

$chkWallpaper = New-Object System.Windows.Forms.CheckBox
$chkWallpaper.Text = "Đổi hình nền ngẫu nhiên từ thư mục .\Wallpapers\"
$chkWallpaper.Font = New-Object System.Drawing.Font("Segoe UI", 9.5)
$chkWallpaper.Location = New-Object System.Drawing.Point(15, 104)
$chkWallpaper.AutoSize = $true
$chkWallpaper.Checked = $true
$grpSettings.Controls.Add($chkWallpaper)

# --- Progress + Log ---
$progressBar = New-Object System.Windows.Forms.ProgressBar
$progressBar.Location = New-Object System.Drawing.Point(20, 468)
$progressBar.Size = New-Object System.Drawing.Size(625, 18)
$progressBar.Style = "Continuous"
$form.Controls.Add($progressBar)

$txtLog = New-Object System.Windows.Forms.TextBox
$txtLog.Location = New-Object System.Drawing.Point(20, 495)
$txtLog.Size = New-Object System.Drawing.Size(625, 95)
$txtLog.Multiline = $true
$txtLog.ScrollBars = "Vertical"
$txtLog.ReadOnly = $true
$txtLog.BackColor = [System.Drawing.Color]::FromArgb(15, 23, 42)
$txtLog.ForeColor = [System.Drawing.Color]::FromArgb(134, 239, 172)
$txtLog.Font = New-Object System.Drawing.Font("Consolas", 8.5)
$form.Controls.Add($txtLog)

# --- Buttons ---
$btnOpenFolders = New-Object System.Windows.Forms.Button
$btnOpenFolders.Text = "Mở thư mục Tool"
$btnOpenFolders.Location = New-Object System.Drawing.Point(20, 600)
$btnOpenFolders.Size = New-Object System.Drawing.Size(140, 34)
$btnOpenFolders.Add_Click({ Start-Process explorer.exe $ScriptDir })
$form.Controls.Add($btnOpenFolders)

$btnToggleAll = New-Object System.Windows.Forms.Button
$btnToggleAll.Text = "Chọn / Bỏ tất cả"
$btnToggleAll.Location = New-Object System.Drawing.Point(170, 600)
$btnToggleAll.Size = New-Object System.Drawing.Size(135, 34)
$btnToggleAll.Add_Click({
    $allChecked = $chkWifi.Checked -and $chkTimezone.Checked
    $target = -not $allChecked
    $chkWifi.Checked = $target
    $chkTimezone.Checked = $target
    $chkDesktopIcons.Checked = $target
    $chkUKFormat.Checked = $target
    $chkWallpaper.Checked = $target
    foreach ($cb in $appCheckboxes.Values) { $cb.Checked = $target }
})
$form.Controls.Add($btnToggleAll)

$btnStop = New-Object System.Windows.Forms.Button
$btnStop.Text = "DỪNG CÀI"
$btnStop.Location = New-Object System.Drawing.Point(320, 598)
$btnStop.Size = New-Object System.Drawing.Size(125, 38)
$btnStop.BackColor = [System.Drawing.Color]::FromArgb(239, 68, 68)
$btnStop.ForeColor = [System.Drawing.Color]::White
$btnStop.FlatStyle = "Flat"
$btnStop.Font = New-Object System.Drawing.Font("Segoe UI", 9.5, [System.Drawing.FontStyle]::Bold)
$btnStop.Enabled = $false
$btnStop.Add_Click({
    $script:CancelRequested = $true
    $btnStop.Enabled = $false
    $btnStop.Text = "ĐANG DỪNG..."
    Write-Log "  [!] Đã nhận lệnh dừng cài đặt..."
})
$form.Controls.Add($btnStop)

$btnRun = New-Object System.Windows.Forms.Button
$btnRun.Text = "BẮT ĐẦU CÀI ĐẶT"
$btnRun.Location = New-Object System.Drawing.Point(455, 598)
$btnRun.Size = New-Object System.Drawing.Size(190, 38)
$btnRun.BackColor = [System.Drawing.Color]::FromArgb(16, 185, 129)
$btnRun.ForeColor = [System.Drawing.Color]::White
$btnRun.FlatStyle = "Flat"
$btnRun.Font = New-Object System.Drawing.Font("Segoe UI", 10, [System.Drawing.FontStyle]::Bold)
$form.Controls.Add($btnRun)

# ================== HAM HO TRO ==================
function Write-Log([string]$msg) {
    $time = (Get-Date).ToString("HH:mm:ss")
    $txtLog.AppendText("[$time] $msg`r`n")
    [System.Windows.Forms.Application]::DoEvents()
}

function New-DesktopShortcut([string]$name, [string]$targetPath, [string]$args = "") {
    if (-not (Test-Path $targetPath)) { return $false }
    $desktop = [Environment]::GetFolderPath("Desktop")
    $lnkPath = Join-Path $desktop "$name.lnk"
    $ws = New-Object -ComObject WScript.Shell
    $sc = $ws.CreateShortcut($lnkPath)
    $sc.TargetPath = $targetPath
    if ($args) { $sc.Arguments = $args }
    $sc.WorkingDirectory = Split-Path -Parent $targetPath
    $sc.Save()
    return $true
}

function Invoke-ProcessResponsive([string]$filePath, [string]$arguments) {
    $proc = Start-Process -FilePath $filePath -ArgumentList $arguments -PassThru -WindowStyle Hidden
    while (-not $proc.HasExited) {
        [System.Windows.Forms.Application]::DoEvents()
        if ($script:CancelRequested) {
            try { $proc.Kill() } catch {}
            return -1
        }
        Start-Sleep -Milliseconds 150
    }
    return $proc.ExitCode
}

function Install-WithWinget([string]$id, [string]$name) {
    $winget = Get-Command winget -ErrorAction SilentlyContinue
    if (-not $winget) {
        Write-Log "  [!] Máy chưa có winget, bỏ qua winget cho $name."
        return $false
    }
    Write-Log "  -> Đang cài $name qua winget (ngầm)..."
    $code = Invoke-ProcessResponsive "winget" "install -e --id $id --silent --accept-package-agreements --accept-source-agreements --disable-interactivity"
    return ($code -eq 0)
}

function Install-LocalFile([string]$filePath, [string]$silentArgs, [string]$name) {
    if (-not (Test-Path $filePath)) { return $false }
    Write-Log "  -> Đã có file offline ($(Split-Path -Leaf $filePath)), đang cài ngầm $name..."
    if ($filePath -match "\.msi$") {
        $code = Invoke-ProcessResponsive "msiexec.exe" "/i `"$filePath`" /qn /norestart"
        return ($code -eq 0 -or $code -eq 3010)
    } else {
        $code = Invoke-ProcessResponsive $filePath $silentArgs
        return ($code -eq 0 -or $code -eq 3010)
    }
}

function Download-And-RunSilent([string]$url, [string]$fileName, [string]$silentArgs, [string]$name) {
    $out = Join-Path $InstallerDir $fileName
    try {
        Write-Log "  -> Đang tải $name..."
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        Invoke-WebRequest -Uri $url -OutFile $out -UseBasicParsing
        if ($script:CancelRequested) { return $false }
        Write-Log "  -> Đang cài ngầm $name..."
        $code = Invoke-ProcessResponsive $out $silentArgs
        return ($code -eq 0 -or $code -eq 3010)
    } catch {
        Write-Log "  [!] Lỗi tải/cài $name : $($_.Exception.Message)"
        return $false
    }
}

# ================== SU KIEN CHAY ==================
$btnRun.Add_Click({
    $script:CancelRequested = $false
    $btnRun.Enabled = $false
    $btnRun.Text = "ĐANG CHẠY..."
    $btnStop.Enabled = $true
    $btnStop.Text = "DỪNG CÀI"
    $txtLog.Clear()
    $progressBar.Value = 0

    $tasks = New-Object System.Collections.ArrayList

    if ($chkWifi.Checked) { [void]$tasks.Add("wifi") }
    foreach ($k in @("unikey","libre","ultraview","foxit","chrome","vlc","winrar")) {
        if ($appCheckboxes[$k].Checked) { [void]$tasks.Add($k) }
    }
    if ($chkTimezone.Checked)     { [void]$tasks.Add("timezone") }
    if ($chkDesktopIcons.Checked) { [void]$tasks.Add("icons") }
    if ($chkUKFormat.Checked)      { [void]$tasks.Add("ukformat") }
    if ($chkWallpaper.Checked)    { [void]$tasks.Add("wallpaper") }

    if ($tasks.Count -eq 0) {
        [System.Windows.Forms.MessageBox]::Show("Bạn chưa chọn mục nào!", "Thông báo")
        $btnRun.Enabled = $true
        $btnRun.Text = "BẮT ĐẦU CÀI ĐẶT"
        $btnStop.Enabled = $false
        return
    }

    $step = 0
    $total = $tasks.Count

    foreach ($t in $tasks) {
        if ($script:CancelRequested) { break }
        switch ($t) {
            "wifi" {
                Write-Log "=== Kiểm tra & Cài Driver WiFi offline ==="
                $infs = Get-ChildItem -Path $DriverWifiDir -Filter "*.inf" -Recurse -ErrorAction SilentlyContinue
                if ($infs.Count -eq 0) {
                    Write-Log "  [!] Thư mục .\Drivers_WiFi\ đang trống. Hãy chép driver giải nén vào đây."
                } else {
                    Write-Log "  -> Tìm thấy $($infs.Count) file .inf, đang cài bằng pnputil..."
                    Start-Process -FilePath "pnputil.exe" -ArgumentList "/add-driver `"$DriverWifiDir\*.inf`" /subdirs /install" -Wait -WindowStyle Hidden
                    Write-Log "  [OK] Đã nạp xong driver WiFi từ .\Drivers_WiFi\."
                }
            }
            "unikey" {
                Write-Log "=== Cài đặt UniKey ==="
                $zipPath = Join-Path $InstallerDir "unikey.zip"
                $uniDir = "C:\Program Files\UniKey"
                $ok = $false
                if (Test-Path $zipPath) {
                    try {
                        Write-Log "  -> Đang giải nén UniKey từ .\Installers\unikey.zip..."
                        if (-not (Test-Path $uniDir)) { New-Item -ItemType Directory -Path $uniDir -Force | Out-Null }
                        Expand-Archive -Path $zipPath -DestinationPath $uniDir -Force
                        $exe = Get-ChildItem -Path $uniDir -Filter "UniKey*.exe" | Select-Object -First 1
                        if ($exe) {
                            New-DesktopShortcut "UniKey" $exe.FullName | Out-Null
                            Start-Process $exe.FullName
                            $ok = $true
                            Write-Log "  [OK] Đã cài UniKey offline & tạo shortcut ra Desktop."
                        }
                    } catch {
                        Write-Log "  [!] Lỗi giải nén unikey.zip: $($_.Exception.Message)"
                    }
                }
                if (-not $ok) {
                    $ok = Install-WithWinget "UniKey.UniKey" "UniKey"
                    if ($ok) { Write-Log "  [OK] Đã cài UniKey qua winget." }
                }
                if (-not $ok) {
                    try {
                        Write-Log "  -> Đang tải UniKey trực tiếp..."
                        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
                        Invoke-WebRequest -Uri "https://www.unikey.org/assets/release/unikey46RC2-230919-win64.zip" -OutFile $zipPath -UseBasicParsing
                        if (-not (Test-Path $uniDir)) { New-Item -ItemType Directory -Path $uniDir -Force | Out-Null }
                        Expand-Archive -Path $zipPath -DestinationPath $uniDir -Force
                        $exe = Get-ChildItem -Path $uniDir -Filter "UniKey*.exe" | Select-Object -First 1
                        if ($exe) {
                            New-DesktopShortcut "UniKey" $exe.FullName | Out-Null
                            Start-Process $exe.FullName
                            Write-Log "  [OK] Đã cài UniKey & tạo shortcut ra Desktop."
                        }
                    } catch {
                        Write-Log "  [!] Không tải được UniKey: $($_.Exception.Message)"
                    }
                }
            }
            "libre" {
                Write-Log "=== Cài đặt LibreOffice ==="
                $ok = Install-LocalFile (Join-Path $InstallerDir "libreoffice.msi") "" "LibreOffice"
                if (-not $ok) {
                    $ok = Install-WithWinget "TheDocumentFoundation.LibreOffice" "LibreOffice"
                }
                if ($ok) { Write-Log "  [OK] Đã cài LibreOffice." }
                # Tao 3 shortcut ra Desktop
                $progDir = "C:\Program Files\LibreOffice\program"
                if (-not (Test-Path $progDir)) { $progDir = "C:\Program Files (x86)\LibreOffice\program" }
                $soffice = Join-Path $progDir "soffice.exe"
                $w = New-DesktopShortcut "LibreOffice Writer"  (Join-Path $progDir "swriter.exe")
                if (-not $w) { $w = New-DesktopShortcut "LibreOffice Writer" $soffice "--writer" }
                $i = New-DesktopShortcut "LibreOffice Impress" (Join-Path $progDir "simpress.exe")
                if (-not $i) { $i = New-DesktopShortcut "LibreOffice Impress" $soffice "--impress" }
                $c = New-DesktopShortcut "LibreOffice Calc"    (Join-Path $progDir "scalc.exe")
                if (-not $c) { $c = New-DesktopShortcut "LibreOffice Calc" $soffice "--calc" }
                Write-Log "  [OK] Đã kéo LibreOffice Writer / Impress / Calc ra Desktop."
            }
            "ultraview" {
                Write-Log "=== Cài đặt UltraViewer ==="
                $ok = Install-LocalFile (Join-Path $InstallerDir "ultraviewer.exe") "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART" "UltraViewer"
                if (-not $ok) { $ok = Install-WithWinget "DucFabulous.UltraViewer" "UltraViewer" }
                if (-not $ok) {
                    $ok = Download-And-RunSilent "https://www.ultraviewer.net/vi/UltraViewer_setup_6.6_vi.exe" "ultraviewer.exe" "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART" "UltraViewer"
                }
                if ($ok) { Write-Log "  [OK] Đã cài UltraViewer." }
            }
            "foxit" {
                Write-Log "=== Cài đặt Foxit PDF Reader ==="
                $ok = Install-LocalFile (Join-Path $InstallerDir "foxit.exe") "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART" "Foxit PDF Reader"
                if (-not $ok) { $ok = Install-WithWinget "Foxit.FoxitReader" "Foxit PDF Reader" }
                if ($ok) { Write-Log "  [OK] Đã cài Foxit PDF Reader." }
            }
            "chrome" {
                Write-Log "=== Cài đặt Google Chrome ==="
                $ok = Install-LocalFile (Join-Path $InstallerDir "chrome.msi") "" "Google Chrome"
                if (-not $ok) { $ok = Install-WithWinget "Google.Chrome" "Google Chrome" }
                if (-not $ok) {
                    $msi = Join-Path $InstallerDir "chrome.msi"
                    try {
                        Write-Log "  -> Đang tải Google Chrome (MSI)..."
                        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
                        Invoke-WebRequest -Uri "https://dl.google.com/dl/chrome/install/googlechromestandaloneenterprise64.msi" -OutFile $msi -UseBasicParsing
                        Write-Log "  -> Đang cài ngầm Google Chrome..."
                        $p = Start-Process -FilePath "msiexec.exe" -ArgumentList "/i `"$msi`" /qn /norestart" -Wait -PassThru -WindowStyle Hidden
                        $ok = ($p.ExitCode -eq 0)
                    } catch {
                        Write-Log "  [!] Lỗi tải Chrome: $($_.Exception.Message)"
                    }
                }
                if ($ok) { Write-Log "  [OK] Đã cài Google Chrome." }
            }
            "vlc" {
                Write-Log "=== Cài đặt VLC Media Player ==="
                $ok = Install-LocalFile (Join-Path $InstallerDir "vlc.exe") "/L=1033 /S" "VLC Media Player"
                if (-not $ok) { $ok = Install-WithWinget "VideoLAN.VLC" "VLC" }
                if (-not $ok) {
                    $ok = Download-And-RunSilent "https://download.videolan.org/pub/videolan/vlc/3.0.21/win64/vlc-3.0.21-win64.exe" "vlc.exe" "/L=1033 /S" "VLC Media Player"
                }
                if ($ok) { Write-Log "  [OK] Đã cài VLC Media Player." }
            }
            "winrar" {
                Write-Log "=== Cài đặt WinRAR ==="
                $ok = Install-LocalFile (Join-Path $InstallerDir "winrar.exe") "/S" "WinRAR"
                if (-not $ok) { $ok = Install-WithWinget "RARLab.WinRAR" "WinRAR" }
                if (-not $ok) {
                    $ok = Download-And-RunSilent "https://www.win-rar.com/fileadmin/winrar-versions/winrar/winrar-x64-701.exe" "winrar.exe" "/S" "WinRAR"
                }
                if ($ok) { Write-Log "  [OK] Đã cài WinRAR." }
            }
            "timezone" {
                Write-Log "=== Chỉnh múi giờ Hanoi & Sync Now ==="
                & tzutil.exe /s "SE Asia Standard Time"
                Start-Service w32time -ErrorAction SilentlyContinue
                & w32tm.exe /resync /force | Out-Null
                Write-Log "  [OK] Đã chỉnh múi giờ (UTC+07:00) Bangkok, Hanoi, Jakarta & đồng bộ giờ."
            }
            "icons" {
                Write-Log "=== Kéo This PC, Thùng rác, Control Panel ra Desktop ==="
                $regPath = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\HideDesktopIcons\NewStartPanel"
                if (-not (Test-Path $regPath)) { New-Item -Path $regPath -Force | Out-Null }
                Set-ItemProperty -Path $regPath -Name "{20D04FE0-3AEA-1069-A2D8-08002B30309D}" -Value 0 -Type DWord # This PC
                Set-ItemProperty -Path $regPath -Name "{645FF040-5081-101B-9F08-00AA002F954E}" -Value 0 -Type DWord # Recycle Bin
                Set-ItemProperty -Path $regPath -Name "{5399E694-6CE5-4D6C-8FCE-1D8870FDCBA0}" -Value 0 -Type DWord # Control Panel
                Write-Log "  [OK] Đã bật This PC, Thùng rác, Control Panel trên Desktop."
            }
            "ukformat" {
                Write-Log "=== Đổi định dạng ngày giờ sang United Kingdom (en-GB) ==="
                Set-Culture -CultureInfo "en-GB"
                $intl = "HKCU:\Control Panel\International"
                Set-ItemProperty -Path $intl -Name "LocaleName"  -Value "en-GB"
                Set-ItemProperty -Path $intl -Name "sShortDate"  -Value "dd/MM/yyyy"
                Set-ItemProperty -Path $intl -Name "sLongDate"   -Value "dd MMMM yyyy"
                Set-ItemProperty -Path $intl -Name "sShortTime"  -Value "HH:mm"
                Set-ItemProperty -Path $intl -Name "sTimeFormat" -Value "HH:mm:ss"
                Write-Log "  [OK] Đã chuyển định dạng ngày giờ sang United Kingdom (dd/MM/yyyy)."
            }
            "wallpaper" {
                Write-Log "=== Đổi hình nền ngẫu nhiên từ .\Wallpapers\ ==="
                $imgs = Get-ChildItem -Path $WallpaperDir -Include *.jpg,*.jpeg,*.png,*.bmp -File -Recurse
                if ($imgs.Count -eq 0) {
                    Write-Log "  [!] Thư mục .\Wallpapers\ chưa có ảnh. Hãy bỏ ảnh vào đây."
                } else {
                    $pick = $imgs | Get-Random
                    Set-ItemProperty -Path "HKCU:\Control Panel\Desktop" -Name "Wallpaper" -Value $pick.FullName
                    [WinWallpaper]::SystemParametersInfo(20, 0, $pick.FullName, 3) | Out-Null
                    Write-Log "  [OK] Đã đổi hình nền: $($pick.Name)"
                }
            }
        }

        $step++
        $progressBar.Value = [Math]::Min(100, [int](($step / $total) * 100))
        [System.Windows.Forms.Application]::DoEvents()
    }

    # Refresh Explorer nhe de hien Desktop icons ngay
    try {
        $shell = New-Object -ComObject Shell.Application
        $shell.Windows() | ForEach-Object { $_.Refresh() }
    } catch {}

    $btnStop.Enabled = $false
    $btnStop.Text = "DỪNG CÀI"
    $btnRun.Enabled = $true
    $btnRun.Text = "BẮT ĐẦU CÀI ĐẶT"

    if ($script:CancelRequested) {
        Write-Log "=== ĐÃ DỪNG CÀI ĐẶT GIỮA CHỪNG! ==="
        [System.Windows.Forms.MessageBox]::Show("Đã dừng cài đặt theo yêu cầu.", "LapLap Setup", "OK", "Warning") | Out-Null
    } else {
        Write-Log "=== HOÀN TẤT TẤT CẢ TÁC VỤ! ==="
        [System.Windows.Forms.MessageBox]::Show("Đã hoàn tất cài đặt và cấu hình Windows!", "LapLap Setup", "OK", "Information") | Out-Null
    }
})

$form.Add_Shown({ $form.Activate() })
[void]$form.ShowDialog()
