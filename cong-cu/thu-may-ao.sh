#!/bin/bash
# Mở app trên máy ảo, vào từng trò, bấm Quay lại, tắt mạng mở lại; lưu ảnh và nhật ký vào thu/
mkdir -p thu; G=vn.tk23kid.artplay
adb install -r ra/app-debug.apk || exit 1
adb logcat -c
chup() { adb exec-out screencap -p > "thu/$1.png"; }
adb shell am start -W -n $G/.ManChinh; sleep 25; chup 1-mo
adb shell input tap 540 1700; sleep 15; chup 2-cham-nhan-vat
adb shell input keyevent BACK; sleep 3; chup 3-quay-lai
for i in 1 2 3; do adb shell input swipe 540 1800 540 500 250; sleep 1; done; chup 4-keo-xuong
adb shell cmd connectivity airplane-mode enable; adb shell am force-stop $G; adb shell am start -W -n $G/.ManChinh; sleep 15; chup 5-khong-mang
adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 1; sleep 5; chup 6-xoay-ngang
adb shell input keyevent BACK; sleep 2; chup 7-thoat
adb logcat -d > thu/nhat-ky-day-du.txt; grep -E "ArtPlay|chromium|AndroidRuntime|FATAL" thu/nhat-ky-day-du.txt | tee thu/nhat-ky.txt | tail -60
! grep -q "FATAL EXCEPTION" thu/nhat-ky.txt
