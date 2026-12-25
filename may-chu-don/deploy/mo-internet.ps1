# CHI CHAY KHI ANH THAI DA DUYET. Mo https://don.20th08.vn -> http://127.0.0.1:3260 bang Cloudflare Tunnel RIENG.
# Can truoc: 20th08.vn da nam tren Cloudflare, va cert.pem cua RIENG 20th08.vn o C:\TPV-20TH08\khoa\cert.pem
# (anh Thai dang nhap: cloudflared tunnel login, chon 20th08.vn). Khong in, khong chep cert ra ngoai. Khong mo cong, khong sua tuong lua,
# khong dung toi tunnel khac. Chay TREN server.
# Dong lai: Unregister-ScheduledTask TPV-20th08-Tunnel -Confirm:$false; dung PID cloudflared.exe cua C:\TPV-20TH08\tunnel;
# xoa CNAME don tren Cloudflare (20th08.vn > DNS). Web 20th08.vn tu quay ve cach goi mon cu.
$ErrorActionPreference = 'Stop'
$goc = 'C:\TPV-20TH08'; $t = "$goc\tunnel"; $exe = "$t\cloudflared.exe"; $name = 'tpv-20th08'
$ten = 'don.20th08.vn'; $metrics = '127.0.0.1:3261'; $task = 'TPV-20th08-Tunnel'
$cert = "$goc\khoa\cert.pem"; $cred = "$t\$name.json"
if (-not (Test-Path $cert)) { throw 'Khong thay cert.pem cua 20th08.vn' }
$ns = @(Resolve-DnsName 20th08.vn -Type NS -Server 1.1.1.1 | Where-Object NameHost).NameHost -join ' '
if ($ns -notlike '*cloudflare.com*') { throw "20th08.vn chua chuyen sang Cloudflare, dang o: $ns" }
# Chi SYSTEM va Administrators doc duoc cert; tien trinh tunnel khong can no.
icacls "$goc\khoa" /inheritance:r /grant:r '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' /Q | Out-Null
if (-not (Invoke-RestMethod http://127.0.0.1:3260/api/suc-khoe -TimeoutSec 5).ok) { throw 'May chu don chua chay' }
New-Item -ItemType Directory -Force $t | Out-Null
if (-not (Test-Path $exe)) { Copy-Item 'C:\SPACE-HOME-PMS\tunnel\cloudflared.exe' $exe }
$ErrorActionPreference = 'Continue'
if (-not (Test-Path $cred)) {
  & $exe tunnel --origincert $cert create --credentials-file $cred $name 2>&1 | ForEach-Object { "$_" }
  if ($LASTEXITCODE -ne 0) { throw 'Tao tunnel loi' }
}
$id = @(& $exe tunnel --origincert $cert list --name $name --output json 2>$null | Out-String | ConvertFrom-Json)[0].id
if (-not $id) { throw 'Khong thay id tunnel' }
& $exe tunnel --origincert $cert route dns $name $ten 2>&1 | ForEach-Object { "$_" }
if ($LASTEXITCODE -ne 0) { throw "Khong tao duoc CNAME $ten" }
$ErrorActionPreference = 'Stop'
$yml = "tunnel: $id`r`ncredentials-file: $cred`r`nmetrics: $metrics`r`nno-autoupdate: true`r`ningress:`r`n  - hostname: $ten`r`n    service: http://127.0.0.1:3260`r`n  - service: http_status:404`r`n"
[IO.File]::WriteAllText("$t\config.yml", $yml, [Text.Encoding]::ASCII)
icacls $t /grant '*S-1-5-19:(OI)(CI)M' /Q | Out-Null
if (-not (Get-ScheduledTask $task -ErrorAction SilentlyContinue)) {
  $a = New-ScheduledTaskAction -Execute $exe -Argument "tunnel --config `"$t\config.yml`" --logfile `"$t\tunnel.log`" run" -WorkingDirectory $t
  $tr = @((New-ScheduledTaskTrigger -AtStartup), (New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Minutes 1)))
  $s = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) -StartWhenAvailable
  Register-ScheduledTask -TaskName $task -Action $a -Trigger $tr -Settings $s -Principal (New-ScheduledTaskPrincipal -UserId 'NT AUTHORITY\LOCAL SERVICE' -LogonType ServiceAccount) | Out-Null
}
Start-ScheduledTask $task
$n = 0
for ($i = 0; $i -lt 15 -and $n -lt 1; $i++) {
  Start-Sleep 2
  try { $n = [int]([regex]::Match((Invoke-WebRequest -UseBasicParsing "http://$metrics/metrics" -TimeoutSec 5).Content, '(?m)^cloudflared_tunnel_ha_connections (\d+)').Groups[1].Value) } catch { }
}
if ($n -lt 1) { throw "Tunnel chua noi, xem $t\tunnel.log" }
"Da mo https://$ten, so ket noi: $n"
