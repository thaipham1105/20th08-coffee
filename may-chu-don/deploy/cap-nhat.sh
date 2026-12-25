#!/usr/bin/env bash
# Chép mã máy chủ nhận đơn lên server rồi cài. Chạy từ máy chính bằng Git Bash.
set -euo pipefail
cd "$(dirname "$0")/.."
ssh server 'New-Item -ItemType Directory -Force C:\TPV-20TH08\cho-cai | Out-Null'
scp -q server.mjs deploy/cai-server.ps1 server:C:/TPV-20TH08/cho-cai/
ssh server 'powershell -NoProfile -ExecutionPolicy Bypass -File C:\TPV-20TH08\cho-cai\cai-server.ps1'
