#!/bin/bash
# Gói docs, android, cong-cu thành các phần nhỏ để tải lên nhap/ trên GitHub
cd "$(dirname "$0")/.." && R=${1:-/tmp/nhap} && mkdir -p "$R" && rm -f "$R"/goi.zip* && zip -qr -X "$R/goi.zip" docs android cong-cu README.md .gitignore -x '*/build/*' '*/.gradle/*' && split -b 1800000 -d "$R/goi.zip" "$R/goi.zip." && rm "$R/goi.zip" && ls -l "$R"
