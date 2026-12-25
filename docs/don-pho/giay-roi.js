/* giay-roi.js – người giấy ghép từ các mảnh cắt trong tranh: đầu, thân, tay, dụng cụ rời; chân gập gối bằng IK.
   Mọi nhân vật dựng sẵn quay mặt sang PHẢI (+x). Dùng cùng tk-animator.js. */
window.GiayRoi = function (THREE, TK) {
  'use strict';
  const { lerp, damp, smooth, frac, clamp, wrap } = TK.util, PI = Math.PI, TAU = PI * 2, { sin, cos, abs, hypot, atan2, acos, max, min, sign } = Math, _w = new THREE.Vector3();
  const quay = (x, y, a) => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)];
  class GiayRoi {
    constructor({ tex, D, hop, height }) {
      this.D = D; this.height = height; const S = (this.S = height / (D.dat - D.dinh)), f = D.huong, X = (x) => (x - D.gx) * S * f, Y = (y) => (D.dat - y) * S; this.J = {}; for (const k in D.khop) this.J[k] = [X(D.khop[k][0]), Y(D.khop[k][1])];
      this.root = new THREE.Group(); this.card = new THREE.Group(); this.root.add(this.card); this.M = {};
      for (const [k, goc, z, tl = 1] of D.manh) { const [x, y, w, h] = hop[D.ten + '-' + k], [gx, gy] = goc ? this.J[goc] : [0, 0], chan = k === 'a' || k === 'b', geo = new THREE.PlaneGeometry(1, 1, chan ? 3 : 1, chan ? 30 : 1), p = geo.attributes.position, uv = geo.attributes.uv;
        for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = 0.5 - p.getY(i); p.setXY(i, (X(x + u * w) - gx) * tl, (Y(y + v * h) - gy) * tl); uv.setXY(i, u, 1 - v); }
        const t = tex[D.ten + '-' + k]; const q = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false })); q.castShadow = true; q.frustumCulled = false; if (chan) q.userData.nghi = p.array.slice(); this.card.add(q); this.M[k] = { q, z: z * 0.014 }; }
      this.chan = ['a', 'b'].map((k) => { const h = this.J[k + '1'], g = this.J[k + '2'], c = this.J[k + '3'], off = D.goc[k]; return { k, h, g, c, l1: hypot(g[0] - h[0], g[1] - h[1]), l2: hypot(c[0] - g[0], c[1] - g[1]), t1: atan2(g[1] - h[1], g[0] - h[0]), t2: atan2(c[1] - g[1], c[0] - g[0]), off, co: c[1] - (D.day[k] || 0) * S }; });
      this.shadow = TK.blobShadow(height * 0.24); this.root.add(this.shadow); this.phase = 0; this.on = 0; this.run = 0; this.time = Math.random() * 6; this.turn = 0; this.nhin = 1; this.lean = 0; this.toc = new TK.Spring(1.8, 0.2); this.sq = new TK.Spring(3.2, 0.3); this.em = null; this.talking = 0; this.tam = { x: 0, y: 0 };
    }
    play(name, { loop = false } = {}) { const d = { reo: 2, vay: 1.8, gat: 0.9 }[name]; if (!d) return false; this.em = { name, t: 0, dur: d, loop }; return true; }
    stop() { this.em = null; }
    /** Lớp con trả thêm: { lean, xuong } theo việc đang làm. */
    viec() { return { lean: 0, xuong: 0 }; }
    dat(k, x, y, a, sy = 1) { const m = this.M[k]; m.q.position.set(x, y, m.z * this.mat); m.q.rotation.z = a; m.q.scale.y = sy; }
    update(dt, m, camera) {
      const H = this.height, A = this.chan, J = this.J, l = A[0].l1 + A[0].l2, t = (this.time += dt), cam = camera.getWorldPosition(_w), cy = atan2(cam.x - m.pos.x, cam.z - m.pos.z), el = atan2(cam.y - m.pos.y - H / 2, hypot(cam.x - m.pos.x, cam.z - m.pos.z)), s = sin(wrap(m.heading - cy)); if (abs(s) > 0.2) this.nhin = sign(s); this.turn = damp(this.turn, this.nhin > 0 ? 0 : PI, 12, dt); this.mat = cos(this.turn) >= 0 ? 1 : -1;
      const rx = cos(cy), rz = -sin(cy), vs = m.vel.x * rx + m.vel.z * rz, moving = m.speed > 0.05, doc = moving ? vs / m.speed : 1, tien = doc * this.nhin >= -0.15 ? 1 : -1, ngang = max(0.5, abs(doc));
      this.on = damp(this.on, moving ? 1 : 0, moving ? 15 : 9, dt); this.run = damp(this.run, smooth(m.walk * 1.1, m.run * 0.9, m.speed), 8, dt); const on = this.on, run = this.run, duty = lerp(0.62, 0.42, run), L = lerp(lerp(0.9, 1.5, smooth(0, m.walk, m.speed)), 2.5, run) * l; this.phase = frac(this.phase + (m.speed * dt) / L); const ph = this.phase, c2 = cos(TAU * ph) * on;
      const V = this.viec(dt, t, on, m), E = this.em; let hop = 0, vui = 0; if (E) { E.t += dt; vui = E.loop ? smooth(0, 0.2, E.t) : smooth(0, 0.15, E.t) * (1 - smooth(E.dur - 0.25, E.dur, E.t)); if (E.name === 'reo') hop = abs(sin(E.t * PI * 2.1)) * 0.3 * l * vui; if (!E.loop && E.t > E.dur) this.em = null; } this.vui = E ? vui : 0;
      this.lean = damp(this.lean, clamp(m.fwdAccel * 0.012 + run * 0.12, -0.12, 0.2) * tien, 8, dt); const lean = this.lean + V.lean + 0.02 * sin(t * 2.1) * (1 - on), low = lerp((duty - 0.5) / 2, duty / 2, run), bob = -cos(4 * PI * (ph - low)) * lerp(0.02, 0.04, run) * l * on, sq = this.sq.step(0, dt);
      const dy = min(A[0].l1 + A[0].l2 + A[0].co - A[0].h[1], A[1].l1 + A[1].l2 + A[1].co - A[1].h[1]) * 0.99 - (lerp(0.02, 0.1, run) * on + V.xuong) * l + bob + hop + sq * 0.4 * l - 0.004 * H * (1 - cos(t * 2.1)) * (1 - on);
      A.forEach((q, i) => { const F = TK.footCurve(frac(ph + i * 0.5), duty); let pit = (F.stance ? -0.25 * (1 - smooth(0, 0.18, F.u)) + 0.5 * smooth(0.72, 1, F.u) : lerp(0.5 + run * 0.6, -0.25, smooth(0.1, 0.95, F.u))) * tien * on; const hx = q.h[0], hy = q.h[1] + dy, fx = hx + lerp((q.c[0] - q.h[0]) * 0.75, F.s * L * duty * ngang * tien, on), fy = q.co + (F.lift * lerp(0.2, 0.4, run) * l + abs(sin(pit)) * 0.16 * l) * on + hop * 0.9; if (E && E.name === 'reo') pit += 0.35 * sin(E.t * PI * 2.1) ** 2 * vui;
        let x = fx - hx, y = fy - hy; const D0 = hypot(x, y), D1 = clamp(D0, abs(q.l1 - q.l2) + 1e-3, (q.l1 + q.l2) * 0.9995); x *= D1 / D0; y *= D1 / D0; const al = acos(clamp((q.l1 * q.l1 + D1 * D1 - q.l2 * q.l2) / (2 * q.l1 * D1), -1, 1)), t1 = atan2(y, x) + al, kx = hx + cos(t1) * q.l1, ky = hy + sin(t1) * q.l1, t2 = atan2(hy + y - ky, hx + x - kx), a1 = wrap(t1 - q.t1), a2 = wrap(t2 - q.t2), a3 = q.off - pit, cx = hx + x, cyy = hy + y;
        const g = this.M[q.k].q, P = g.geometry.attributes.position, N = g.userData.nghi, bk = 0.13 * l, bc = 0.07 * l; for (let j = 0; j < P.count; j++) { const px = N[j * 3], py = N[j * 3 + 1], w1 = smooth(-bk, bk, py - q.g[1]), w3 = 1 - smooth(-bc * 0.4, bc, py - q.c[1]), w2 = max(0, 1 - w1 - w3), u = quay(px - q.h[0], py - q.h[1], a1), v = quay(px - q.g[0], py - q.g[1], a2), r = quay(px - q.c[0], py - q.c[1], a3); P.setXY(j, w1 * (hx + u[0]) + w2 * (kx + v[0]) + w3 * (cx + r[0]), w1 * (hy + u[1]) + w2 * (ky + v[1]) + w3 * (cyy + r[1])); } P.needsUpdate = true; g.position.z = this.M[q.k].z * this.mat; });
      /* thân, đầu, tay */
      const T = J.than, gan = (k) => { const r = quay(J[k][0] - T[0], J[k][1] - T[1], -lean); return [T[0] + r[0], T[1] + dy + r[1]]; }; this.dat('than', T[0], T[1] + dy, -lean); const co = gan('dau'), dau = -lean * 0.45 + 0.03 * sin(t * 2.1 + 0.6) + 0.05 * c2 * 0.4 + (E && E.name === 'gat' ? 0.16 * sin(E.t * 14) * vui : 0) + (E && E.name !== 'gat' ? 0.12 * vui : 0) + (V.dau || 0); this.dat('dau', co[0], co[1], dau);
      if (this.M.toc) { const r = quay(J.toc[0] - J.dau[0], J.toc[1] - J.dau[1], dau); this.dat('toc', co[0] + r[0], co[1] + r[1], dau + this.toc.step(clamp(-m.speed * 0.13 * tien - m.fwdAccel * 0.02, -0.9, 0.5), dt) + 0.05 * sin(t * 1.9) + 0.25 * bob); }
      this.tay(gan('vai'), lean, dt, t, m);
      this.card.rotation.set(-(max(0, el - 0.12) * 0.35 + max(0, el - 0.6) * 0.8) * cos(this.turn), cy + this.turn, 0, 'YXZ'); this.root.position.copy(m.pos); this.shadow.position.y = 0.025; const sf = clamp(1 - hop / H, 0.5, 1); this.shadow.scale.setScalar(sf); this.shadow.material.opacity = 0.34 * sf;
    }
    tay() {}
    /** Điểm trên tấm bìa → toạ độ thế giới (dùng để đặt rác lên ky). */
    raNgoai(x, y, z, v) { this.card.updateWorldMatrix(true, false); return v.set(x, y, z * this.mat).applyMatrix4(this.card.matrixWorld); }
  }
  /* ── Cô quét rác: đầu chổi luôn chạm đất, tay và cán chổi tự tính theo ── */
  class CoQuet extends GiayRoi {
    constructor(o) { super(o); const J = this.J, tl = 1.32; this.l1 = hypot(J.tay[0] - J.vai[0], J.tay[1] - J.vai[1]); this.g1 = atan2(J.tay[1] - J.vai[1], J.tay[0] - J.vai[0]); this.l2 = hypot(J.mui[0] - J.tay[0], J.mui[1] - J.tay[1]) * tl; this.g2 = atan2(J.mui[1] - J.tay[1], J.mui[0] - J.tay[0]); this.mx = 1.12; this.my = 0; this.vung = null; this.nhe = 0; }
    /** Quét mạnh. khi() gọi đúng lúc chổi hất rác đi. */
    quet(khi) { if (this.vung && this.vung.t < 0.42) return false; this.vung = { t: 0, khi, xong: false }; return true; }
    viec(dt, t, on, m) { let lean = 0.1, x = 1.32 + 0.03 * sin(t * 1.4), y = 0; this.nhe = damp(this.nhe, on, 10, dt); const p = t * lerp(6, 9.5, this.run); x += (0.24 * sin(p) - 0.04) * this.nhe; y = max(0, -cos(p)) * 0.07 * this.nhe; const Q = this.vung;
      if (Q) { const k = (Q.t += dt), D = [[0, 1.3, 0, 0.1], [0.14, 0.62, 0.16, 0.02], [0.2, 0.7, 0, 0.12], [0.36, 1.58, 0, 0.33], [0.46, 1.7, 0.26, 0.34], [0.72, 1.32, 0, 0.1]]; let i = 0; while (i < D.length - 2 && k > D[i + 1][0]) i++; const a = D[i], b = D[i + 1], u = smooth(0, 1, clamp((k - a[0]) / (b[0] - a[0]), 0, 1)); x = lerp(a[1], b[1], u); y = lerp(a[2], b[2], u); lean = lerp(a[3], b[3], u); if (!Q.xong && k > 0.27) { Q.xong = true; Q.khi && Q.khi(); } if (k > 0.74) this.vung = null; }
      if (this.em && this.em.name !== 'gat') { const w = smooth(0, 0.15, this.em.t) * (this.em.loop ? 1 : 1 - smooth(this.em.dur - 0.25, this.em.dur, this.em.t)); this.gio = w; lean = lerp(lean, -0.05, w); } else this.gio = 0; this.mx = damp(this.mx, x, 40, dt); this.my = damp(this.my, y, 40, dt); return { lean, xuong: Q ? 0.05 : 0 }; }
    tay(v, lean, dt, t) { const { l1, l2 } = this; let x = this.mx - v[0], y = this.my + 0.03 - v[1]; const D0 = hypot(x, y) || 1, D1 = clamp(D0, abs(l1 - l2) + 0.01, (l1 + l2) * 0.999), al = acos(clamp((l1 * l1 + D1 * D1 - l2 * l2) / (2 * l1 * D1), -1, 1)); let a1 = atan2(y, x) + al, hx = v[0] + cos(a1) * l1, hy = v[1] + sin(a1) * l1, a2 = atan2(v[1] + (y / D0) * D1 - hy, v[0] + (x / D0) * D1 - hx); if (this.gio) { a1 = lerp(a1, 0.55 + 0.12 * sin(t * 9), this.gio); hx = v[0] + cos(a1) * l1; hy = v[1] + sin(a1) * l1; a2 = lerp(a2, 1.15 + 0.22 * sin(t * 9), this.gio); } this.dat('tay', v[0], v[1], a1 - this.g1); this.dat('choi', hx, hy, a2 - this.g2); this.tam.x = hx + cos(a2) * l2; this.tam.y = hy + sin(a2) * l2; }
  }
  /* ── Bạn nhỏ hốt rác. pose 1 = hạ ky sát đất chờ hốt · 0 = trút ky vào thùng (dáng trong tranh) ── */
  class BeHot extends GiayRoi {
    constructor(o) { super(o); const J = this.J; this.g1 = atan2(J.tay[1] - J.vai[1], J.tay[0] - J.vai[0]); this.l1 = hypot(J.tay[0] - J.vai[0], J.tay[1] - J.vai[1]); this.gc = atan2(J.co[1] - J.tay[1], J.co[0] - J.tay[0]); const S = this.S; this.dai = 84 * S;
      /* đặt lại hình ky: gốc ở tay cầm, trục x dọc theo cán, để lật ky quanh cán */ const p = this.M.xeng.q.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const r = quay(p.getX(i), p.getY(i), -this.gc); p.setXY(i, r[0], r[1]); } this.lc = hypot(J.co[0] - J.tay[0], J.co[1] - J.tay[1]); { const r = quay(J.long[0] - J.tay[0], J.long[1] - J.tay[1], -this.gc); this.long = r; } this.ha = 0; this.lat = 0; this.goi = 0; }
    viec(dt) { this.ha = damp(this.ha, this.goi, 9, dt); this.latDich ??= 0; this.lat = damp(this.lat, this.latDich, 13, dt); return { lean: 0.5 * this.ha, xuong: 0.13 * this.ha, dau: 0.12 * this.ha }; }
    tay(v, lean, dt, t) { const h = this.ha, L = this.lat, w = this.vui, a1 = lerp(lerp(this.g1 + 0.04 * sin(t * 2), -1.32, h), 0.95 + 0.25 * sin(t * 13), w), hx = v[0] + cos(a1) * this.l1, hy = v[1] + sin(a1) * this.l1, keo = this.dai * smooth(0.2, 1, h), ac = lerp(lerp(this.gc, -0.75, smooth(0, 1, L) * (1 - h)), -1.5, h) + 0.5 * w; this.dat('tay', v[0], v[1], a1 - this.g1); const sy = lerp(1, -1, L), cx = cos(ac), cy = sin(ac); let ox = hx + cx * keo, oy = hy + cy * keo; const day = oy + cy * this.lc; if (h > 0.5) oy += lerp(0, 0.13 - day, smooth(0.5, 1, h)); this.dat('xeng', ox, oy, ac, abs(sy) < 0.05 ? 0.05 : sy); const r = quay(this.long[0], this.long[1] * sy, ac); this.tam.x = ox + r[0]; this.tam.y = oy + r[1]; }
  }
  return { CoQuet, BeHot };
};
