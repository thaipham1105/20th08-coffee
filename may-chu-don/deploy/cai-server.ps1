# Cai / cap nhat may chu nhan don 20th08 Coffee tren server DESKTOP-PV1HK5K. Chi nghe 127.0.0.1:3260.
# Chay TREN server, sau khi da chep server.mjs vao C:\TPV-20TH08\cho-cai\server.mjs (xem cap-nhat.sh).
# Khong mo cong, khong sua tuong lua, khong dung toi phan khac. Du lieu don nam o C:\TPV-20TH08\data, khong bao gio xoa.
# Quay ve ban cu: Copy-Item C:\TPV-20TH08\ban-cu\server.mjs C:\TPV-20TH08\app\server.mjs roi chay lai file nay voi -ChiKhoiDongLai.
# Go han: Unregister-ScheduledTask TPV-20th08-Don; dung dung PID dang nghe 3260; giu thu muc data.
# File viet khong dau vi PowerShell 5.1 doc file khong BOM theo bang ma ANSI.
param([switch]$ChiKhoiDongLai)
$ErrorActionPreference = 'Stop'
$goc = 'C:\TPV-20TH08'; $port = 3260; $task = 'TPV-20th08-Don'
$node = (Get-Command node).Source
$nguoi = 'NT AUTHORITY\LOCAL SERVICE'
foreach ($d in 'app', 'data', 'ban-cu', 'cho-cai') { New-Item -ItemType Directory -Force "$goc\$d" | Out-Null }

# Chi SYSTEM, Administrators va tai khoan chay dich vu duoc vao; dich vu chi ghi duoc thu muc data.
icacls $goc /inheritance:r /grant:r '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' '*S-1-5-19:(OI)(CI)RX' /Q | Out-Null
icacls "$goc\data" /grant '*S-1-5-19:(OI)(CI)M' /Q | Out-Null

if (-not $ChiKhoiDongLai) {
  & $node --check "$goc\cho-cai\server.mjs"
  if ($LASTEXITCODE -ne 0) { throw 'Ma moi loi cu phap, chua doi gi' }
  if (Test-Path "$goc\app\server.mjs") { Copy-Item "$goc\app\server.mjs" "$goc\ban-cu\server.mjs" -Force }
  Copy-Item "$goc\cho-cai\server.mjs" "$goc\app\server.mjs" -Force
}

# Dung ban dang chay: chi dung PID dang nghe cong cua minh va dung file cua minh.
if (Get-ScheduledTask $task -ErrorAction SilentlyContinue) { Stop-ScheduledTask $task }
Start-Sleep 1
foreach ($c in @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)) {
  $p = Get-CimInstance Win32_Process -Filter "ProcessId = $($c.OwningProcess)"
  if ($p.CommandLine -notlike "*$goc\app\server.mjs*") { throw "Cong $port dang do phan khac giu: $($p.CommandLine)" }
  Stop-Process -Id $p.ProcessId -Force
}

if (-not (Test-Path "$goc\data\don.sqlite")) {
  & $node "$goc\app\server.mjs" dat-pin "$goc\data"
  if ($LASTEXITCODE -ne 0) { throw 'Khong dat duoc PIN' }
}

if (-not (Get-ScheduledTask $task -ErrorAction SilentlyContinue)) {
  $a = New-ScheduledTaskAction -Execute $node -Argument "`"$goc\app\server.mjs`" chay `"$goc\data`"" -WorkingDirectory "$goc\data"
  $t = @((New-ScheduledTaskTrigger -AtStartup), (New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Minutes 1)))
  $s = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
  Register-ScheduledTask -TaskName $task -Action $a -Trigger $t -Settings $s -Principal (New-ScheduledTaskPrincipal -UserId $nguoi -LogonType ServiceAccount) | Out-Null
}
Start-ScheduledTask $task
for ($i = 0; $i -lt 15; $i++) {
  Start-Sleep 1
  try { $k = Invoke-RestMethod "http://127.0.0.1:$port/api/suc-khoe" -TimeoutSec 3; break } catch { $k = $null }
}
if (-not $k.ok) { throw "May chu chua len, xem $goc\data\may-chu.log" }
"Don 20th08: ok, $($k.soMon) mon"
"Nghe tai: " + (Get-NetTCPConnection -LocalPort $port -State Listen | ForEach-Object { $_.LocalAddress + ':' + $_.LocalPort })
"Kho luat ok: " + (Invoke-RestMethod http://127.0.0.1:8765/v1/bot/health -TimeoutSec 10).ok
"Bot 3195: " + [bool](Get-NetTCPConnection -LocalPort 3195 -State Listen -ErrorAction SilentlyContinue)
