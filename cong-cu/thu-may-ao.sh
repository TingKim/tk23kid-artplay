#!/bin/bash
# Chạy thử trên máy ảo: (1) bản cũ thiếu trò phải tự tải trò mới, (2) cài đè gói mới lên app cũ,
# (3) cài mới không có mạng vẫn đủ trò. Ảnh và nhật ký nằm trong thu/
mkdir -p thu; G=vn.tk23kid.artplay; LOI=0
adb install -r ra/app-debug.apk || exit 1
adb shell settings put secure immersive_mode_confirmations confirmed
adb logcat -c
chup() { adb exec-out screencap -p > "thu/$1.png"; }
co() { adb logcat -d -s ArtPlay:V | grep -q "$1"; }
doi() { for i in $(seq 1 "$2"); do co "$1" && return 0; sleep 2; done; return 1; }
kt() { if [ "$1" = 0 ]; then echo "DAT   $2"; else echo "HONG  $2"; LOI=1; fi | tee -a thu/ket-qua.txt; [ "$1" = 0 ] || LOI=1; }
adb shell am start -W -n $G/.ManChinh
doi "Đã mở, bản 1$" 40; kt $? "mo app voi ban cu dong san"
doi "Có bản mới đã tải xong" 60; kt $? "tu tai tro moi ve"
sleep 3; chup 01-nut-tro-moi
adb shell input tap 540 2285; doi "Dùng bản 20" 10; kt $? "cham nut thi doi sang ban moi"; sleep 6; chup 02-ban-moi
choi() { adb shell input tap $1 $2; sleep 16; chup "$3"; adb shell input keyevent BACK; sleep 3; }
MOI="Đã mở, bản $(sed -n 's/^ban //p' docs/ban.txt)"
adb shell cmd connectivity airplane-mode enable; adb shell am force-stop $G; adb logcat -c; adb shell am start -W -n $G/.ManChinh
doi "$MOI" 30; kt $? "tat mang, mo lai van la ban moi"
# Nâng cấp: máy đang có app cũ đã tải thêm trò, cài đè gói mới, không có mạng
adb install -r ra/app-day-du.apk; adb logcat -c; adb shell am start -W -n $G/.ManChinh
doi "$MOI" 30; kt $? "cai de goi moi len app cu, khong mang"; sleep 3; chup 03-sau-khi-cai-de
# Cài mới hoàn toàn, chưa từng có mạng: phải có ngay đủ trò
adb uninstall $G; adb install ra/app-day-du.apk; adb shell settings put secure immersive_mode_confirmations confirmed; adb logcat -c; adb shell am start -W -n $G/.ManChinh
doi "$MOI" 30; kt $? "cai moi, khong mang, co ngay ban moi"; sleep 4; chup 04-cai-moi
choi 246 1733 05-da-banh; choi 775 1723 06-duong-lang; choi 194 1327 07-hai-tiem
choi 534 1322 08-xu-giay; choi 874 1327 09-don-pho; choi 560 972 10-tim-mau
adb shell input swipe 540 1900 540 500 600; sleep 1; adb shell input swipe 540 1900 540 500 600; sleep 3; chup 11-danh-sach-tro
adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 1; sleep 5; chup 12-xoay-ngang
adb shell settings put system user_rotation 0; sleep 3; adb shell input keyevent BACK; sleep 3; chup 13-thoat
adb shell dumpsys activity activities | grep -m1 -E "topResumedActivity" | grep -vq $G; kt $? "Quay lai o trang chinh thi ra ngoai"
adb shell cmd connectivity airplane-mode disable; sleep 12; adb logcat -c; adb shell am force-stop $G; adb shell am start -W -n $G/.ManChinh
doi "Đang là bản mới nhất" 60; kt $? "co mang lai: hoi ban moi duoc, khong tai thua"
adb logcat -d > thu/day-du.txt; grep -E " ArtPlay |AndroidRuntime|FATAL|CONSOLE" thu/day-du.txt > thu/nhat-ky.txt; rm thu/day-du.txt
! grep -q "FATAL EXCEPTION" thu/nhat-ky.txt; kt $? "khong vang app"
exit $LOI
