/* ca-giay.js – các hình cắt từ tranh của học sinh, ghép thành con vật bằng giấy biết bơi. Nét vẽ giữ nguyên, chỉ cắt rời và cho cử động. © TK23KID – TingKim
   hinh.json: tên mảnh -> [x, y, rộng, cao trong tấm hinh.webp, x, y trong tranh gốc]. */
(function () {
'use strict';
const { sin, cos, abs, min, max, atan2, PI } = Math;
/* than: mảnh chính · duoi: mảnh đuôi + khớp · vay: mảnh vây, chân + khớp (toạ độ tranh gốc) · mat: 1 nếu tranh gốc quay mặt sang phải */
const LOAI = {
  sau: { than: 'sau_than', mat: 1, tam: [540, 1235], song: 0.9, vay: [['sau_chan1', 445, 1312, 0.22, 0], ['sau_chan2', 818, 1266, 0.22, 2]] },
  cam: { than: 'cam_than', mat: 1, tam: [715, 1465], song: 0.7, duoi: ['cam_duoi', 425, 1503], vay: [['cam_vay', 810, 1566, 0.2, 0]] },
  map: { than: 'map_than', mat: -1, tam: [1735, 1290], song: 0.7, duoi: ['map_duoi', 1998, 1314], vay: [['map_vay', 1680, 1340, 0.2, 0]] },
  voi: { than: 'voi_than', mat: -1, tam: [2080, 1590], song: 0.5, duoi: ['voi_duoi', 2398, 1668], vay: [['voi_vay', 2016, 1712, 0.2, 0]] },
  nhi: { than: 'nhi_than', mat: -1, tam: [1345, 1600], song: 0.8, duoi: ['nhi_duoi', 1454, 1634], vay: [] },
  rua: { than: 'rua_mai', mat: -1, tam: [1157, 1812], song: 0, vay: [['rua_dau', 1078, 1780, 0.09, 1], ['rua_vay', 1243, 1802, 0.34, 0], ['rua_c1', 1088, 1866, 0.36, 0.5], ['rua_c2', 1120, 1874, 0.36, 2.2], ['rua_c3', 1235, 1856, 0.36, 3.4], ['rua_c4', 1250, 1846, 0.36, 4.8]] },
  tau: { than: 'tau', mat: -1, tam: [1482, 1070], song: 0, vay: [['nguoi', 1280, 884, 0.03, 0]], truoc: 0 },
  bay: { than: 'bay', mat: -1, tam: [1700, 190], song: 0, vay: [] },
};
window.CaGiay = function (THREE, tex, J, vl) {
  const [AW, AH] = J._;
  /** Tấm giấy lấy từ một mảnh; gốc toạ độ ở (px, py) của tranh gốc. */
  function manh(k, px, py, s, chia = 1) {
    const [ax, ay, w, h, ox, oy] = J[k], g = new THREE.PlaneGeometry(w * s, h * s, chia, 1), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (ax + uv.getX(i) * w) / AW, 1 - (ay + (1 - uv.getY(i)) * h) / AH);
    g.translate((ox + w / 2 - px) * s, -(oy + h / 2 - py) * s, 0); return new THREE.Mesh(g, vl);
  }
  class Ca {
    constructor(loai, rong, { x = 0, y = 0, z = 0, cha } = {}) {
      const L = (this.L = LOAI[loai]); this.loai = loai; const [, , w] = J[L.than], s = (this.s = rong / w); this.rong = rong; this.cao = J[L.than][3] * s; this.height = this.cao;
      this.root = new THREE.Group(); this.card = new THREE.Group(); this.lat = new THREE.Group(); this.root.add(this.card); this.card.add(this.lat); this.pos = this.root.position; this.pos.set(x, y, z);
      const T = L.tam; this.than = manh(L.than, T[0], T[1], s, L.song ? 18 : 1); this.goc = Float32Array.from(this.than.geometry.attributes.position.array); this.lat.add(this.than);
      this.phu = (L.duoi ? [[...L.duoi, 0.32, 0, 1]] : []).concat(L.vay).map(([k, px, py, bien, pha, duoi], i) => { const m = manh(k, px, py, s), g = new THREE.Group(); g.add(m); const o = { g, bien, pha, duoi, x: (px - T[0]) * s, y: -(py - T[1]) * s }; g.position.set(o.x, o.y, L.truoc !== undefined ? 0.03 : -0.03 - i * 0.012); this.lat.add(g); return o; });
      this.t = Math.random() * 9; this.huong = L.mat; this.lx = 1; this.tocdo = 0; this.nghieng = 0; this.nay = 0; this.h = PI / 2; cha && cha.add(this.root);
    }
    /** Điểm (x, y) của tranh gốc nằm ở đâu trong không gian. */
    diem(px, py, v) { this.card.updateWorldMatrix(true, false); this.lat.updateMatrix(); this.lat.updateWorldMatrix(false, false); return this.lat.localToWorld(v.set((px - this.L.tam[0]) * this.s, -(py - this.L.tam[1]) * this.s, 0.05)); }
    vui() { this.nay = 1; }
    /** cam: máy quay · h: hướng bơi (0 = về phía máy, PI/2 = sang phải) */
    update(dt, cam, { h = this.h, toc = 0.4, ngoc = 0 } = {}) {
      this.h = h; const L = this.L, S = sin(h); if (abs(S) > 0.12) this.huong = S > 0 ? 1 : -1; this.tocdo += (toc - this.tocdo) * min(1, dt * 5); this.t += dt * (2.2 + this.tocdo * 5.5); this.nay = max(0, this.nay - dt * 1.4);
      const ph = this.huong * L.mat; this.lx += (ph - this.lx) * min(1, dt * 9); if (abs(this.lx) < 0.08) this.lx = 0.08 * ph; this.lat.scale.x = this.lx; this.nghieng += (ngoc - this.nghieng) * min(1, dt * 6);
      this.lat.rotation.z = this.nghieng * this.huong + sin(this.nay * 14) * this.nay * 0.16; const q = 1 + sin(this.nay * PI) * 0.12; this.lat.scale.y = q;
      // tấm giấy quay theo hướng bơi nhưng không bao giờ nghiêng quá để máy quay chỉ thấy mép
      const c = atan2(cam.position.x - this.pos.x, cam.position.z - this.pos.z), n = h - (this.huong * PI) / 2; let d = n - c; d = atan2(sin(d), cos(d)); const M = 0.95; d = max(-M, min(M, d)); const dich = c + d, e = atan2(sin(dich - this.card.rotation.y), cos(dich - this.card.rotation.y)); this.card.rotation.y += e * min(1, dt * 8);
      const song = (x) => { const u = 0.5 - (x * L.mat) / this.rong; return sin(this.t - u * 4.2) * u * u * this.rong * 0.045 * L.song; }; // u: 0 ở mõm, 1 ở đuôi
      if (L.song) { const p = this.than.geometry.attributes.position, a = this.goc; for (let i = 0; i < p.count; i++) { const f = song(a[i * 3]); p.array[i * 3 + 1] = a[i * 3 + 1] + f; p.array[i * 3 + 2] = f * 1.6; } p.needsUpdate = true; }
      for (const o of this.phu) { o.g.position.y = o.y + (L.song ? song(o.x) : 0); if (o.duoi) { o.g.rotation.z = cos(this.t - 4.2) * 0.13 * L.mat; o.g.rotation.y = sin(this.t - 4.6) * 0.5; } else o.g.rotation.z = sin(this.t * (o.bien < 0.1 ? 0.5 : 1) + o.pha) * o.bien; }
    }
  }
  return { Ca, manh, LOAI };
};
/** Vẽ một bạn (đủ các mảnh) ra tấm phẳng 2D, dùng cho phần xếp tranh và bìa. */
window.CaGiay.phang = function (anh, J, loai, tyle = 1) {
  const L = LOAI[loai], ds = [L.duoi && L.duoi[0], ...(L.truoc === undefined ? L.vay.map((v) => v[0]).reverse() : []), L.than, ...(L.truoc !== undefined ? L.vay.map((v) => v[0]) : [])].filter(Boolean); let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = -1e9;
  for (const k of ds) { const [, , w, h, x, y] = J[k]; x0 = min(x0, x); y0 = min(y0, y); x1 = max(x1, x + w); y1 = max(y1, y + h); }
  const c = document.createElement('canvas'); c.width = Math.ceil((x1 - x0) * tyle); c.height = Math.ceil((y1 - y0) * tyle); const g = c.getContext('2d'); g.scale(tyle, tyle);
  for (const k of ds) { const [ax, ay, w, h, x, y] = J[k]; g.drawImage(anh, ax, ay, w, h, x - x0, y - y0, w, h); }
  return { c, x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
};
})();
