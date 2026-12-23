/* loi.js – lời thoại trò Bạn nhỏ đi tìm màu. lam: bạn nhỏ nói khi làm; dap: vật trả lời khi có màu; thieu: chưa đủ đồ; doan: câu hỏi cho lớp ở chế độ Tự chơi. */
(function (g) {
  const LOI = {
    moDau: 'Ơ kìa! Bức tranh mất hết màu rồi. Mình đi tìm nha!',
    lam: { nhaHong: 'Có ai ở nhà không ạ?', ga: 'Thóc nè, ăn đi gà con!', cayNgoc: 'Rung cây nè!', cayLon: 'Cho con ôm một cái!', nui: 'Núi ơi!', cayPhai: 'Có gì trên cành vậy ta?', nhaTrang: 'Mình có chìa khoá rồi!', hoa: 'Uống nước đi, hoa ơi!' },
    dap: { nhaHong: 'Chào con! Bác tặng con nắm thóc. Ai thích ăn thóc nhỉ?', ga: 'Chíp chíp! No rồi, cho mình đi theo với!', cayNgoc: 'Lá xanh ngọc của ta rơi đầy sân rồi!', cayLon: 'Ta to lắm, một vòng tay con ôm không hết đâu.', nui: 'Ơi! Núi nghe con gọi rồi!', cayPhai: 'Chìa khoá của con nè. Đoán xem của nhà nào?', nhaTrang: 'Con lấy bình tưới của bà đi. Có bông hoa đang khát đó!', hoa: 'Mát quá! Mình tươi lại rồi, cảm ơn bạn!', troi: 'Bám chắc nha, mây bay lên đây!' },
    thieu: { ga: ['be', 'Nó chạy mất rồi! Chắc phải có gì ngon mới dỗ được.'], nhaTrang: ['be', 'Cửa khoá rồi. Chìa khoá mắc ở trên cây nào đó.'], hoa: ['hoa', 'Khát quá! Bạn tìm giúp mình bình tưới nha.'] },
    nhat: { thoc: 'Mình có nắm thóc!', chia: 'Mình có chìa khoá!', binh: 'Mình có bình tưới!' }, may: 'Có đám mây sà xuống cuối đường kìa!', bay: 'Oa! Nhìn từ trên cao đẹp quá!', da: 'Tảng đá có chú chim đỏ nè!', ket: [['be', 'Bức tranh đủ màu rồi! Cảm ơn gà con nha!'], ['ga', 'Chíp chíp! Đẹp quá!']],
    doan: { nhaHong: 'Đoán xem, cửa nhà này màu gì?', ga: 'Gà con màu gì vậy các em?', cayNgoc: 'Lá cây này màu gì nhỉ?', cayLon: 'Thân cây cổ thụ màu gì?', nui: 'Dãy núi sẽ có màu gì?', cayPhai: 'Cây này màu xanh nào, đậm hay nhạt?', nhaTrang: 'Cửa nhà này màu gì?', hoa: 'Bông hoa màu gì đây?', troi: 'Bầu trời sẽ có những màu gì?' } };
  LOI.tatCa = () => { const o = { be: [LOI.moDau, ...Object.values(LOI.lam), ...Object.values(LOI.nhat), LOI.may, LOI.bay, LOI.da], dan: Object.values(LOI.doan) }; for (const k in LOI.dap) o[k] = [LOI.dap[k]]; for (const [v, t] of [...Object.values(LOI.thieu), ...LOI.ket]) o[v].push(t); return o; };
  typeof module !== 'undefined' ? (module.exports = LOI) : (g.LOI = LOI);
})(this);
