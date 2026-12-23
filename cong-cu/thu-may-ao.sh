#!/bin/bash
# Chạy thử trên máy ảo với một "bản cũ" thiếu một trò: app phải tự tải trò mới, mở được cả bốn trò,
# phím Quay lại đúng, tắt mạng vẫn chơi. Ảnh và nhật ký nằm trong thu/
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
choi() { adb shell input tap $1 $2; sleep 14; chup "$3"; adb shell input keyevent BACK; sleep 3; }
choi 880 1700 03-pho-hai-tiem; chup 04-quay-lai-trang-chinh
choi 270 1700 05-da-banh; choi 270 1150 06-don-pho; choi 800 1150 07-tim-mau
adb shell cmd connectivity airplane-mode enable; adb shell am force-stop $G; adb logcat -c; adb shell am start -W -n $G/.ManChinh
doi "Đã mở, bản 20" 30; kt $? "tat mang, mo lai van la ban moi"; sleep 4; choi 880 1700 08-khong-mang-van-choi
adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 1; sleep 5; chup 09-xoay-ngang
adb shell settings put system user_rotation 0; sleep 3; adb shell input keyevent BACK; sleep 3; chup 10-thoat
adb shell dumpsys activity activities | grep -m1 -E "topResumedActivity" | grep -vq $G; kt $? "Quay lai o trang chinh thi ra ngoai"
adb logcat -d > thu/day-du.txt; grep -E " ArtPlay |AndroidRuntime|FATAL|CONSOLE" thu/day-du.txt > thu/nhat-ky.txt; rm thu/day-du.txt
! grep -q "FATAL EXCEPTION" thu/nhat-ky.txt; kt $? "khong vang app"
exit $LOI
