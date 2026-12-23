/* loi.js – lời thoại trò Hai bạn đá banh. Sửa câu xong cần tạo lại giọng cho câu đó. */
(function (g) {
  const chung = { sut: ['Bắt nè!', 'Chuyền nè!', 'Đỡ nha!', 'Của bạn đó!'], bong: ['Bóng bay cao nè!', 'Coi chừng, bóng cao nha!'], nhan: ['Mình bắt được rồi!', 'Có mình đây!', 'Bóng của mình rồi!'], tang: ['Xem mình tâng bóng nè!', 'Tâng bóng nè!'], dem: ['', 'Một!', 'Hai!', 'Ba!', 'Bốn!', 'Năm!', 'Sáu!'], reo: ['Vui quá!', 'Tuyệt vời!'], khen: ['Hay quá!', 'Bạn giỏi quá!'], goi: ['Chuyền cho mình đi!', 'Mình ở đây nè!'], lay: ['Để mình lấy bóng cho!'], vai: ['Em làm mình nha! Chạy tới vòng đỏ để nhận bóng.'] };
  const LOI = { nam: { ...chung, chao: ['Đá banh với mình không?'] }, nu: { ...chung, chao: ['Chơi luôn!'] }, dan: { cham: 'Quay chậm nè. Các em nhìn xem tay và chân của bạn đang ở đâu?', moc: { 10: 'Mười đường chuyền rồi!', 20: 'Hai mươi đường chuyền rồi!', 30: 'Ba mươi đường chuyền rồi!', 40: 'Bốn mươi đường chuyền rồi!', 50: 'Năm mươi đường chuyền rồi!' } } };
  LOI.tatCa = () => ({ nam: Object.values(LOI.nam).flat().filter(Boolean), nu: Object.values(LOI.nu).flat().filter(Boolean), dan: [LOI.dan.cham, ...Object.values(LOI.dan.moc)] });
  typeof module !== 'undefined' ? (module.exports = LOI) : (g.LOI = LOI);
})(this);
