/* giay-tre.js – bạn nhỏ bằng giấy ghép từ các mảnh cắt trong tranh: đầu, tóc, thân, hai tay, hai chân rời.
   Có mặt trước và mặt sau. Đi sang trái giữ nguyên như tranh, đi sang phải thì lật tờ giấy. Dùng cùng tk-animator.js. */
window.GiayTre = function (THREE, TK) {
  'use strict';
  const { lerp, damp, smooth, frac, clamp, wrap } = TK.util, PI = Math.PI, TAU = PI * 2, { sin, cos, abs, sqrt, atan2, hypot, min, max } = Math, _w = new THREE.Vector3();
  const quay = (x, y, a) => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)];
  const NGUOI = {
    gai: { gx: 335, dat: 1804, dinh: 1501, cao: 1.6, than: [345, 1735], dau: [298, 1598], toc: [366, 1524], tay1: [260, 1631], tay2: [366, 1622], chan1: [316, 1738], chan2: [408, 1738], gio: [462, 1684] },
    trai: { gx: 672, dat: 966, dinh: 122, cao: 1.52, than: [672, 760], dau: [632, 402], tay1: [452, 482], tay2: [868, 486], chan1: [526, 742], chan2: [820, 742], gio: [1040, 690] },
  };
  class GiayTre {
    constructor({ ten, tex, hop }) {
      const D = NGUOI[ten], S = (this.S = D.cao / (D.dat - D.dinh)), X = (x) => (x - D.gx) * S, Y = (y) => (D.dat - y) * S; this.kind = 'giay-roi'; this.ten = ten; this.height = D.cao; this.root = new THREE.Group(); this.card = new THREE.Group(); this.root.add(this.card); this.J = {}; this.M = {};
      for (const k of ['than', 'dau', 'toc', 'tay1', 'tay2', 'chan1', 'chan2', 'gio']) if (D[k]) this.J[k] = [X(D[k][0]), Y(D[k][1])];
      const Z = { toc: -2, chan1: -1, chan2: -1, than: 0, tay1: 1, tay2: 1.4, dau: 2, 'than-s': 0, 'dau-s': 2 };
      for (const k in Z) { const ma = `${ten}-${k}`; if (!hop[ma]) continue; const [x, y, w, h] = hop[ma], g = this.J[k.replace('-s', '')], geo = new THREE.PlaneGeometry(w * S, h * S).translate(X(x + w / 2) - g[0], Y(y + h / 2) - g[1], 0), q = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex[ma], alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false })); q.castShadow = true; this.card.add(q); this.M[k] = { q, z: Z[k] * 0.016 }; }
      this.len = this.J.chan1[1]; this.gio = new THREE.Group(); this.M.tay2.q.add(this.gio); this.gio.position.set(this.J.gio[0] - this.J.tay2[0], this.J.gio[1] - this.J.tay2[1], 0);
      this.shadow = TK.blobShadow(D.cao * 0.26); this.root.add(this.shadow); this.phase = 0; this.on = 0; this.run = 0; this.time = Math.random() * 6; this.turn = 0; this.ben = -1; this.lung = false; this.lat = 0; this.sq = new TK.Spring(3.2, 0.3); this.toc = new TK.Spring(1.8, 0.2); this.em = null; this.voi = 0; this.voiDich = 0; this.truot = 0;
    }
    play(name, { loop = false } = {}) { const d = { reo: 2, vay: 1.8, nghi: 1.8, gat: 0.9, lay: 0.45 }[name]; if (!d) return false; this.em = { name, t: 0, dur: d, loop }; return true; }
    stop() { this.em = null; }
    dat(k, x, y, a, sx = 1, sy = 1) { const m = this.M[k]; if (!m) return; m.q.position.set(x, y, m.z * this.mat); m.q.rotation.z = a; m.q.scale.set(sx, sy, 1); }
    update(dt, m, camera) {
      const H = this.height, J = this.J, l = this.len, t = (this.time += dt), cam = camera.getWorldPosition(_w), cy = atan2(cam.x - m.pos.x, cam.z - m.pos.z), el = atan2(cam.y - m.pos.y - H / 2, hypot(cam.x - m.pos.x, cam.z - m.pos.z)), rel = wrap(m.heading - cy), s = sin(rel), c = cos(rel);
      if (abs(s) > 0.3) this.ben = s > 0 ? 1 : -1; const lung = this.lung ? c < -0.42 : c < -0.62; if (lung !== this.lung) { this.lung = lung; this.sq.kick(1.6); } this.turn = damp(this.turn, this.ben > 0 ? PI : 0, 13, dt); this.mat = cos(this.turn) >= 0 ? 1 : -1;
      const M = this.M; M['than-s'].q.visible = M['dau-s'].q.visible = this.lung; M.than.q.visible = M.dau.q.visible = !this.lung; if (M.toc) M.toc.z = this.lung ? 0.045 : -0.032;
      const moving = m.speed > 0.05, tien = m.speed > 0.05 ? (m.vel.x * cos(cy) - m.vel.z * sin(cy)) / m.speed : 0, ngang = abs(tien); this.on = damp(this.on, moving ? 1 : 0, moving ? 15 : 10, dt); this.run = damp(this.run, smooth(m.walk * 1.05, m.run * 0.9, m.speed), 8, dt); const on = this.on, run = this.run, duty = lerp(0.56, 0.4, run), L = lerp(2.3, 3.5, run) * l; this.phase = frac(this.phase + (m.speed * dt) / L); const ph = this.phase, c2 = sin(TAU * ph) * on;
      const E = this.em; let hop = 0, vui = 0; if (E) { E.t += dt; vui = E.loop ? smooth(0, 0.18, E.t) : smooth(0, 0.14, E.t) * (1 - smooth(E.dur - 0.22, E.dur, E.t)); if (E.name === 'reo') hop = abs(sin(E.t * PI * 2.1)) * 0.42 * l * vui; if (!E.loop && E.t > E.dur) this.em = null; } const e = (n) => (E && E.name === n ? vui : 0);
      /* chân: xoay quanh hông (khuất trong váy, trong quần), bàn chân trụ đứng yên trên đất */
      const dir = -this.mat * tien, F = [0, 0.5].map((o) => TK.footCurve(frac(ph + o), duty)); let ha = 0; const ch = F.map((f) => { const x = f.s * L * duty * ngang * on * (tien >= 0 ? 1 : -1) * this.mat, a = Math.asin(clamp(x / l, -0.85, 0.85)); if (f.stance) ha = max(ha, l * (1 - cos(a))); return { a, lift: f.lift * lerp(0.2, 0.34, run) * l * on * lerp(1.25, 1, ngang) }; });
      const bay = run * on * abs(cos(TAU * ph)) * 0.16 * l, sq = this.sq.step(0, dt), dy = -ha + bay + hop + sq * 0.12 * l + 0.006 * H * sin(t * 2.2) * (1 - on), nga = clamp(m.fwdAccel * 0.012 + run * 0.1, -0.12, 0.2) * (tien >= 0 ? -1 : 1) * this.mat * ngang * on, lac = 0.05 * c2 * lerp(1, 0.7, run) * lerp(1.3, 1, ngang) + nga + 0.05 * sin(t * 9) * e('reo');
      ch.forEach((q, i) => { const k = 'chan' + (i + 1), g = J[k]; this.dat(k, g[0], g[1] + dy * (1 - 0) + q.lift + (hop ? -hop * 0.12 : 0), q.a); });
      const T = J.than, gan = (k) => { const r = quay(J[k][0] - T[0], J[k][1] - T[1], lac); return [T[0] + r[0], T[1] + dy + r[1]]; }, than = this.lung ? 'than-s' : 'than', dau = this.lung ? 'dau-s' : 'dau', br = 1 + 0.012 * sin(t * 2.2) * (1 - on); this.dat(than, T[0], T[1] + dy, lac, 1 - sq * 0.05, br + sq * 0.06);
      const D = gan('dau'), gd = -lac * 0.6 + 0.035 * sin(t * 1.7 + 0.7) * (1 - on) + 0.17 * e('nghi') + 0.12 * sin((E ? E.t : 0) * 15) * e('gat') + 0.05 * sin(t * 9) * e('vay'); this.dat(dau, D[0], D[1] + (br - 1) * 0.4, gd);
      if (M.toc) { const r = quay(J.toc[0] - J.dau[0], J.toc[1] - J.dau[1], gd); this.dat('toc', D[0] + r[0], D[1] + r[1], gd + this.toc.step(clamp((m.speed / m.run) * 0.5 * ngang + m.fwdAccel * 0.02 * ngang + hop * 0.6, -0.3, 0.75), dt) + 0.045 * sin(t * 2) + 0.08 * c2); }
      this.voi = damp(this.voi, this.voiDich, 9, dt); const a = gan('tay1'), b = gan('tay2'), lay = max(e('lay'), this.voi * 0.6); this.dat('tay1', a[0], a[1], lac - 0.32 * c2 - 0.04 * sin(t * 2.2) - (2.15 + 0.32 * sin(t * 12)) * e('vay') - (2.3 + 0.2 * sin(t * 11)) * e('reo') - 1.9 * lay - 2.6 * e('nghi') * 0.35); this.dat('tay2', b[0], b[1], lac + 0.16 * c2 + 0.03 * sin(t * 2.2 + 1) + 0.55 * e('reo') + 0.12 * sin(t * 10) * e('reo') + 0.18 * run * on);
      this.gio.children.forEach((q) => (q.position.z = -0.012 * this.mat - q.userData.z * this.mat));
      this.card.rotation.set(-(max(0, el - 0.15) * 0.3 + max(0, el - 0.6) * 0.8) * cos(this.turn), cy + this.turn, 0, 'YXZ'); this.root.position.copy(m.pos); this.shadow.position.y = 0.03; const sf = clamp(1 - hop / H, 0.5, 1); this.shadow.scale.setScalar(sf); this.shadow.material.opacity = 0.32 * sf;
      /* đo trượt chân: bàn chân đang trụ có đứng yên theo phương ngang màn hình không */
      this.chanTru = ch.map((q, i) => (F[i].stance ? m.pos.x * cos(cy) - m.pos.z * sin(cy) + this.mat * (J['chan' + (i + 1)][0] + sin(q.a) * l) : null)); this.thap = min(...ch.map((q, i) => J['chan' + (i + 1)][1] + dy + q.lift - (hop ? hop * 0.12 : 0) - l * cos(q.a)));
    }
    /** Bỏ một món vào giỏ (hình nhỏ nhô lên khỏi miệng giỏ). */
    boGio(tex, rong, cao) { const n = this.gio.children.length, S = 0.2 / max(rong, cao), g = new THREE.Mesh(new THREE.PlaneGeometry(rong * S, cao * S), new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false })), h = (n / 4) | 0; g.position.set(-0.13 + (n % 4) * 0.088 + (h % 2) * 0.03, 0.05 + h * 0.085, 0); g.rotation.z = sin(n * 2.4) * 0.3; g.userData.z = h * 0.003 + (n % 2) * 0.001; this.gio.add(g); this.sq.kick(-0.8); return g; }
    dongGio(ds) { while (this.gio.children.length) this.gio.remove(this.gio.children[0]); ds.forEach((d) => this.boGio(d.tex, d.w, d.h)); }
    noiGio(v) { this.gio.updateWorldMatrix(true, false); return v.set(0, 0.06, 0).applyMatrix4(this.gio.matrixWorld); }
  }
  return GiayTre;
};
