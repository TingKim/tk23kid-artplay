/* loi.js – mọi câu chữ, câu nói và phiếu của trò "Hai bạn trên đường làng".
   Câu nào có trong giong/giong.json thì phát giọng, không có thì chỉ hiện chữ. Sửa câu xong cần tạo lại giọng cho câu đó.
   Giọng: MiniMax Audio, giọng Mèo của TK23KID, đã đổi cao độ cho từng nhân vật. */
(function (goc) {
  'use strict';
  /* Phiếu: ca, trai là đáp số duy nhất · chu: hiện trên phiếu · doc: đọc thành tiếng · doan: sơ đồ gợi ý (số phần, phần dư) · thu: phép thử lại */
  const P = (ca, trai, chu, doc, thu, doan) => ({ ca, trai, chu, doc, thu, doan });
  const tong = (n) => `Tất cả ${n} món.`;
  const hieu = (ca, trai) => { const n = ca + trai, d = Math.abs(ca - trai), s = ca > trai ? `Cá nhiều hơn trái cây ${d}.` : `Trái cây nhiều hơn cá ${d}.`; return P(ca, trai, `${tong(n)} ${s}`, `${tong(n)} ${s}`, `${ca} + ${trai} = ${n}, ${Math.max(ca, trai)} − ${Math.min(ca, trai)} = ${d}`, { ca: [1, ca > trai ? d : 0], trai: [1, trai > ca ? d : 0] }); };
  const gap = (ca, trai) => { const n = ca + trai, k = ca > trai ? ca / trai : trai / ca, s = ca > trai ? `Số cá gấp ${k} lần số trái cây.` : `Số trái cây gấp ${k} lần số cá.`; return P(ca, trai, `${tong(n)} ${s}`, `${tong(n)} ${s}`, `${ca} + ${trai} = ${n}, ${Math.max(ca, trai)} : ${Math.min(ca, trai)} = ${k}`, { ca: [ca > trai ? k : 1, 0], trai: [ca > trai ? 1 : k, 0] }); };
  const SO = ['', 'một', 'hai', 'ba', 'bốn', 'năm'];
  const ti = (a, b, k) => { const ca = a * k, trai = b * k, n = ca + trai; return P(ca, trai, `${tong(n)} Số cá bằng ${a}/${b} số trái cây.`, `${tong(n)} Số cá bằng ${SO[a]} phần ${SO[b]} số trái cây.`, `${ca} + ${trai} = ${n}, ${k > 1 ? `${ca}/${trai} = ${a}/${b}` : `tỉ số ${a}/${b}`}`, { ca: [a, 0], trai: [b, 0] }); };
  const thang = (ca, trai) => P(ca, trai, `${ca} con cá và ${trai} trái cây.`, `${ca} con cá và ${trai} trái cây.`, `${ca} cá, ${trai} trái cây`, null);
  const PHIEU = [
    [thang(3, 2), thang(2, 3), thang(3, 3)],
    [hieu(5, 3), hieu(3, 5), hieu(5, 2), hieu(2, 5)],
    [gap(6, 2), gap(2, 6), gap(6, 3), gap(3, 6)],
    [ti(2, 3, 2), ti(3, 4, 1), ti(3, 2, 2), ti(2, 5, 1)],
  ];
  const NHA = [
    { k: 'nha-dai', ten: 'Nhà mái dài', nho: 'Buổi sáng, nhà mái dài nhờ hai bạn mang về.', cam: 'Cá tươi quá! Cảm ơn hai con nha!', luc: 'Buổi sáng' },
    { k: 'nha-nho', ten: 'Nhà mái nhọn', nho: 'Buổi trưa, nhà mái nhọn nhờ hai bạn mang về.', cam: 'Đúng y như bác nhờ. Giỏi ghê!', luc: 'Buổi trưa' },
    { k: 'thap', ten: 'Ngọn tháp', nho: 'Chiều xuống, ngọn tháp nhờ hai bạn mang về.', cam: 'Đứng trên cao mà ta thấy hai con tính giỏi lắm!', luc: 'Buổi chiều' },
    { k: 'cong', ten: 'Cổng làng', nho: 'Trời tối rồi, cổng làng chờ hai bạn mang về.', cam: 'Đủ hết rồi! Mời hai con vào làng!', luc: 'Buổi tối' },
  ];
  const xanh = { chao: 'Mình vớt cá!', di: 'Chạy thôi!', du: 'Dư cá rồi, thả bớt một con nha!', uot: 'Ối, ướt giày rồi!', vui: 'Tụi mình làm được rồi!', khong: 'Trái cây để bạn nha!', bep: 'Ui, bẹp như tờ giấy!', chim: 'Chim đậu lên đầu mình rồi!', rao: 'Ối, hàng rào!', bay: 'Bay lên nào!', to: 'Ha ha, mình khổng lồ!', nho: 'Ơ, mình bé tí teo!', dau: 'Đầu mình to quá!', manh: 'Tìm thấy mảnh tranh nè!' };
  const cam = { chao: 'Còn mình nhặt trái cây!', di: 'Đi nào!', du: 'Dư trái cây rồi, bỏ bớt một trái nha!', uot: 'Á, vũng nước!', vui: 'Hoan hô, về tới làng rồi!', khong: 'Cá là của bạn mà!', bep: 'Á, mình thành bánh tráng rồi!', chim: 'Chim ơi, đầu mình đâu phải cái tổ!', rao: 'Úi, vướng rào!', bay: 'Nhún cao thật cao!', to: 'Mình cao hơn cái cây luôn!', nho: 'Bạn ơi, chờ mình với!', dau: 'Nặng đầu ghê!', manh: 'A, một mảnh tranh!' };
  const dan = { tinh: 'Cả lớp cùng tính nhé.', doi: 'Bấm Đổi chỗ để cá tới tay bạn áo xanh, trái cây tới tay bạn áo cam.', nhay: 'Gặp vũng nước thì bấm Nhảy.', rao: 'Hàng rào chắn đường, bấm Nhảy.', dua: 'Trái dưa khổng lồ lăn tới, bấm Nhảy.', go: 'Khúc gỗ lăn chắn cả hai làn, bấm Nhảy.', chim: 'Đàn chim bay thấp, bấm Cúi.', may: 'Chạy thẳng lên đám mây để nhún thật cao.', cua: 'Chui qua cửa thần kì xem có gì vui.', ket: 'Vẫn con đường ấy, vì sao mỗi buổi lại mang một màu khác?' };
  /* Sổ khám phá: mỗi mảnh là một điều nhìn thấy được trong tranh */
  const MANH = [
    { k: 'may1', ten: 'Mây xanh', chu: 'Mây được tô xanh, viền răng cưa. Em sẽ cho mây của mình màu gì?' },
    { k: 'chim', ten: 'Đàn chim', chu: 'Mỗi con chim chỉ là một nét bút, xếp thành hình tháp.' },
    { k: 'mat-troi', ten: 'Mặt trời', chu: 'Mặt trời hình bầu dục, tia nắng là những nét thẳng ngắn.' },
    { k: 'thap', ten: 'Ngọn tháp', chu: 'Tháp ghép từ hình tam giác và hình chữ nhật.' },
    { k: 'cay', ten: 'Tán cây', chu: 'Tán cây tô xám, không xanh như cây thật. Màu trong tranh là do người vẽ chọn.' },
    { k: 'cong', ten: 'Khung gỗ', chu: 'Khung gỗ tô bằng nhiều nét nâu chồng lên nhau, nên trông như thớ gỗ.' },
  ];
  /** Mọi câu theo giọng, dùng khi tạo tệp âm thanh. */
  const tatCa = () => ({ xanh: Object.values(xanh), cam: Object.values(cam), dan: [...Object.values(dan), ...NHA.map((n) => n.nho), ...PHIEU.flat().map((p) => p.doc)], ...Object.fromEntries(NHA.map((n) => [n.k, [n.cam]])) });
  const LOI = { PHIEU, NHA, MANH, xanh, cam, dan, tatCa }; typeof module !== 'undefined' ? (module.exports = LOI) : (goc.LOI = LOI);
})(this);
