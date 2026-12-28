/* xep-tranh.js – cuối trò: em tự xếp các bạn thành bức tranh (gần to, xa nhỏ), rồi chụp lại. © TK23KID – TingKim */
window.XepTranh = function ({ nen, anh, J, giam }) {
  const cv = document.querySelector('#tranh'), g = cv.getContext('2d'), W = cv.width, H = cv.height, K = W / 2700, { min, max, sin, PI } = Math, $ = (s) => document.querySelector(s);
  const phang = window.CaGiay.phang, TEN = { bay: 'máy bay', tau: 'con tàu', sau: 'Cá Sấu', cam: 'Cá Cam', map: 'Cá Mập', voi: 'Cá Voi', nhi: 'Cá Nhí', rua: 'Rùa Cầu Vồng' };
  const mot = (x, y) => ({ x: x * K, y: y * K }), BAN = Object.keys(TEN).map((ma) => { const p = phang(anh, J, ma); return { ma, p, goc: mot(p.x, p.y), x: 0, y: 0, k: 1, lat: 1 }; });
  const LON = { bay: [1960, 330, 0.8], tau: [820, 880, 0.95], sau: [2080, 1700, 0.75], cam: [560, 1330, 0.75], map: [1370, 1610, 0.8], voi: [1960, 1290, 0.8], nhi: [760, 1740, 1], rua: [1330, 1330, 1] }; // chỗ đứng ban đầu, em sẽ dời
  let chon = null, keo = null, nang = 12, dich = null, t = 0;
  const veNang = (c, n) => { const dat = (k) => { const [ax, ay, w, h, x, y] = J[k]; c.drawImage(anh, ax, ay, w, h, x * K, y * K, w * K, h * K); }; dat('nang'); for (let i = 0; i < n; i++) dat('tia' + i); }, veMay = (c) => ['may0', 'may1', 'may2'].forEach((k) => { const [ax, ay, w, h, x, y] = J[k]; c.drawImage(anh, ax, ay, w, h, x * K, y * K, w * K, h * K); });
  const hinh = (c, b) => { const w = b.p.w * K * b.k, h = b.p.h * K * b.k; c.save(); c.translate(b.x, b.y); c.scale(b.lat, 1); c.drawImage(b.p.c, -w / 2, -h / 2, w, h); c.restore(); return [w, h]; };
  const thuTu = () => [...BAN].sort((a, b) => a.k - b.k); // to hơn là gần hơn, vẽ sau
  function ve(khung = true) { g.drawImage(nen, 0, 0, W, H); veNang(g, nang); veMay(g); for (const b of thuTu()) { const [w, h] = hinh(g, b); if (khung && b === chon) { g.save(); g.strokeStyle = '#e06a1c'; g.lineWidth = 5; g.setLineDash([16, 11]); g.strokeRect(b.x - w / 2 - 8, b.y - h / 2 - 8, w + 16, h + 16); g.restore(); } } }
  const nut = () => { for (const i of ['gan', 'xa', 'quay']) $('#' + i).disabled = !chon; };
  const o = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; }, trong = (b, x, y, le = 14) => Math.abs(x - b.x) < (b.p.w * K * b.k) / 2 + le && Math.abs(y - b.y) < (b.p.h * K * b.k) / 2 + le;
  cv.addEventListener('pointerdown', (e) => { if (dich) return; const [x, y] = o(e); chon = thuTu().reverse().find((b) => trong(b, x, y, 0)) || thuTu().reverse().find((b) => trong(b, x, y, 26)) || null; if (chon) { keo = [chon.x - x, chon.y - y]; try { cv.setPointerCapture(e.pointerId); } catch (_) { /* con trỏ giả lập */ } } nut(); ve(); });
  cv.addEventListener('pointermove', (e) => { if (!keo || !chon) return; const [x, y] = o(e); chon.x = min(W, max(0, x + keo[0])); chon.y = min(H, max(0, y + keo[1])); ve(); });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { keo = null; });
  cv.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || dich) return; e.preventDefault(); e.stopPropagation(); if (!chon) chon = BAN[0]; chon.x = min(W, max(0, chon.x + d[0] * 20)); chon.y = min(H, max(0, chon.y + d[1] * 20)); nut(); ve(); });
  const co = (f) => { if (!chon) return; chon.k = min(2.1, max(0.4, chon.k * f)); ve(); }; $('#gan').onclick = () => co(1.18); $('#xa').onclick = () => co(1 / 1.18); $('#quay').onclick = () => { if (chon) { chon.lat *= -1; ve(); } };
  function mo(n) { nang = n; chon = null; keo = null; dich = null; for (const b of BAN) { [b.x, b.y, b.k] = [LON[b.ma][0] * K, LON[b.ma][1] * K, LON[b.ma][2]]; b.lat = 1; } nut(); co2(); ve(); }
  const co2 = () => { const w = min(innerWidth - 24, (innerHeight - (innerHeight < 480 ? 130 : 230)) * (W / H), 1200); cv.style.width = w + 'px'; cv.style.height = (w * H) / W + 'px'; }; addEventListener('resize', co2);
  const chup = () => { ve(false); const u = cv.toDataURL('image/jpeg', 0.9); ve(); return u; };
  function goc() { const luu = BAN.map((b) => [b.x, b.y, b.k, b.lat]), n = nang, c = chon; chon = null; nang = 12; for (const b of BAN) Object.assign(b, { x: b.goc.x, y: b.goc.y, k: 1, lat: 1 }); const u = chup(); BAN.forEach((b, i) => ([b.x, b.y, b.k, b.lat] = luu[i])); nang = n; chon = c; return u; }
  /** Tự chơi: các bạn tự bơi về chỗ như trong tranh gốc. */
  function tuXep(xong) { dich = { tu: BAN.map((b) => [b.x, b.y, b.k]), xong }; t = 0; }
  function buoc(dt) { if (!dich) return; t += dt / 4; const e = min(1, t), k = giam ? 1 : (1 - Math.cos(e * PI)) / 2; BAN.forEach((b, i) => { const [x, y, s] = dich.tu[i]; b.x = x + (b.goc.x - x) * k; b.y = y + (b.goc.y - y) * k + sin(e * PI) * -18; b.k = s + (1 - s) * k; }); ve(); if (t > 1.25) { const f = dich.xong; dich = null; f(); } }
  return { mo, chup, goc, tuXep, buoc, veNang, BAN, dung: () => { dich = null; } };
};
