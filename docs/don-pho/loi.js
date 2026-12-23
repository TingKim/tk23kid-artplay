/* loi.js – lời thoại trò Phố nhỏ sạch đẹp. Sửa câu xong cần tạo lại giọng cho câu đó. */
(function (g) {
  const LOI = {
    moDau: [['co', 'Phố bám đầy bụi rồi. Hai cô cháu mình cùng dọn nha!'], ['be', 'Dạ, cô quét về đây, con hốt cho!']],
    mo: { 'nha-hong': ['be', 'Trước nhà hồng có rác kìa cô! Cô quét về vòng tròn này nha.'], 'nha-ma': ['co', 'Hai đống rác to quá! Cô phải quét mạnh cho nó tan ra.'], 'nha-tho': ['be', 'Rác kẹt trong vũng nước rồi cô ơi! Mình quét cho khô nước đi.'], 'nha-ca': ['co', 'Trời nổi gió rồi! Quét nhanh kẻo rác bay mất.'], cay: ['be', 'Lá rụng nhiều quá! Mình gom lá dưới gốc cây nha cô.'] },
    sach: { 'nha-hong': 'Nhà hồng sáng bừng lên rồi. Cảm ơn hai cô cháu!', 'nha-ma': 'Hết bụi rồi, vui quá! Mình nhảy múa đây!', 'nha-tho': 'Tai mình hết ngứa rồi! Hai cô cháu giúp nhau giỏi quá!', 'nha-ca': 'Mình màu cam, nhà màu xanh. Màu nóng đứng cạnh màu lạnh là nổi bật liền!', cay: 'Lá cây xanh lại rồi! Ông cho cả phố bóng mát nha!' },
    be: { hot: ['Con hốt được rồi!', 'Còn nữa nè cô!', 'Vô thùng rác nè!', 'Sạch đẹp rồi cô ơi!'], kho: 'Hết nước rồi cô ơi!' }, co: { quet: ['Quét nè!', 'Sạch rồi nè!'], tan: 'Đống rác tan rồi!', gio: 'Có gió tới kìa!' },
    ket: [['co', 'Phố sạch, phố đẹp! Cô cảm ơn con nha.'], ['be', 'Dạ, con cảm ơn cô! Mai mình dọn nữa nha cô.']], hoi: 'Quanh em, ai đang làm cho cuộc sống đẹp hơn?', tu: 'Cả lớp cùng xem và tìm vẻ đẹp trong phố nhé.' };
  LOI.tatCa = () => { const o = { co: [...LOI.co.quet, LOI.co.tan, LOI.co.gio], be: [...LOI.be.hot, LOI.be.kho], dan: [LOI.hoi, LOI.tu] }; for (const [v, t] of [...LOI.moDau, ...LOI.ket, ...Object.values(LOI.mo)]) o[v].push(t); for (const k in LOI.sach) o[k] = [LOI.sach[k]]; return o; };
  typeof module !== 'undefined' ? (module.exports = LOI) : (g.LOI = LOI);
})(this);
