/* cat-roi.js – nhân vật cắt từ tranh học sinh, có khớp xương (dùng cùng tk-animator.js).
   Một tấm lưới phẳng, mỗi đỉnh bám tối đa 3 xương; chân giải bằng IK nên bàn chân trụ không trượt. */
window.CatRoi = function (THREE, TK) {
  'use strict';
  const { lerp, damp, smooth, frac, clamp, wrap } = TK.util, PI = Math.PI, TAU = PI * 2, { sin, cos, abs, hypot, atan2, acos, max, min, sign } = Math, _w = new THREE.Vector3();
  const nhip = (t, a, b, c) => smooth(a, b, t) * (1 - smooth(b, c, t)); // lên rồi xuống
  const L_ = class CatRoi {
    constructor({ texture, data, height }) {
      const D = (this.D = data), S = (this.S = height / (D.dat - D.dinh)), n = D.v.length / 2; this.kind = 'cat-roi'; this.height = height; this.f = D.huong; this.talking = 0;
      // gốc toạ độ: giữa hai khớp háng, sát mặt đất. x = chiều nhìn của bức tranh gốc
      const J = {}; D.xuong.forEach((b, i) => (J[b[0]] = i)); this.J = J; const gx = (D.xuong[J.A1][2] + D.xuong[J.B1][2]) / 2; const X = (x) => (x - gx) * S, Y = (y) => (D.dat - y) * S;
      this.B = D.xuong.map(([ten, cha, x, y]) => ({ ten, cha, x: X(x), y: Y(y), a: 0, wa: 0, wx: 0, wy: 0 })); this.rest = new Float32Array(n * 2); const uv = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { const x = D.v[i * 2], y = D.v[i * 2 + 1]; this.rest[i * 2] = X(x - D.pad); this.rest[i * 2 + 1] = Y(y - D.pad); uv[i * 2] = x / D.W; uv[i * 2 + 1] = 1 - y / D.H; }
      this.geo = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.pos.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute('position', this.pos); this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); this.geo.setIndex(D.f); this.n = n;
      texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; this.root = new THREE.Group(); this.card = new THREE.Group(); this.root.add(this.card);
      const mk = (vien) => { const m = new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false }); if (vien) { m.color.set(vien); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = diffuse;'); }; } return m; };
      for (let i = 0; i < 4; i++) { const q = new THREE.Mesh(this.geo, mk(i === 1 || i === 2 ? '#d9ccb4' : null)); q.position.z = (i / 3 - 0.5) * 0.012; q.frustumCulled = false; q.castShadow = i === 0; this.card.add(q); }
      this.shadow = TK.blobShadow(height * 0.24); this.root.add(this.shadow);
      // chiều dài đốt chân và độ cao cổ chân đo trên chính bức tranh
      this.chan = ['A', 'B'].map((k) => { const a = this.B[J[k + '1']], b = this.B[J[k + '2']], c = this.B[J[k + '3']], l1 = hypot(b.x - a.x, b.y - a.y), l2 = hypot(c.x - b.x, c.y - b.y), off = (D.goc[k + '3'] * PI) / 180; let lo = 9, mui = -9; for (let i = 0; i < n; i++) if (D.w[i * 6] === J[k + '3'] && D.w[i * 6 + 3] > 0.8) { const x = this.rest[i * 2] - c.x, y = this.rest[i * 2 + 1] - c.y; lo = min(lo, x * sin(off) + y * cos(off)); mui = max(mui, (x * cos(off) - y * sin(off)) * this.f); }
        return { k, i: J[k + '1'], l1, l2, t1: atan2(b.y - a.y, b.x - a.x), t2: atan2(c.y - b.y, c.x - b.x), off, co: -lo - 7 * S, mui: mui - 9 * S }; });
      // bộ phận nào nằm trước, sau: có thứ tự thì tay chân bắt chéo không bị lấm tấm
      const lop = { A1: -2, A2: -2, A3: -2, B1: 2, B2: 2, B3: 2, dau: 1, duoi1: -3, duoi2: -3, tayS1: 4, tayS2: 4, tayT1: 5, tayT2: 5, tay1: 5, tay2: 5 }; this.sau = new Float32Array(n); for (let i = 0; i < n; i++) { let z = 0; for (let j = 0; j < 3; j++) z += D.w[i * 6 + 3 + j] * (lop[D.xuong[D.w[i * 6 + j]][0]] || 0); this.sau[i] = z * 0.017; }
      this.phase = 0; this.on = 0; this.run = 0; this.time = Math.random() * 6; this.turn = this.f > 0 ? 0 : 0; this.lean = 0; this.air = 0; this.sq = new TK.Spring(3.2, 0.3); this.toc = [new TK.Spring(2.0, 0.22), new TK.Spring(1.6, 0.2)]; this.da = null; this.em = null; this.nhin = 1; this.dau = 0; this.chamBong = new THREE.Vector3(); this.truoc = 0;
    }
    /** Bắt đầu cú sút: mạnh 0..1. Bóng rời chân ở CHAM giây. */
    sut(manh = 1, khi = null) { this.da = { t: 0, m: manh, khi, xong: false }; }
    play(name, { loop = false } = {}) { if (!['reo', 'do', 'vay', 'gat', 'tang'].includes(name)) return false; this.em = { name, t: 0, loop, dur: { reo: 1.7, do: 0.55, vay: 1.6, gat: 0.8, tang: 0.42 }[name] }; return true; }
    stop() { this.em = null; }
    update(dt, m, camera) {
      const f = this.f, H = this.height, B = this.B, J = this.J, S = this.S, l = this.chan[0].l1 + this.chan[0].l2; this.time += dt;
      /* hướng: nhân vật quay về trái hay phải màn hình; đổi bên thì lật như trang giấy */
      const cam = camera.getWorldPosition(_w), cy = atan2(cam.x - m.pos.x, cam.z - m.pos.z), el = atan2(cam.y - m.pos.y - H / 2, hypot(cam.x - m.pos.x, cam.z - m.pos.z)), rel = wrap(m.heading - cy), s = sin(rel); if (abs(s) > 0.2) this.nhin = sign(s); this.turn = damp(this.turn, this.nhin === f ? 0 : PI, 13, dt);
      const rx = cos(cy), rz = -sin(cy), vs = m.vel.x * rx + m.vel.z * rz, moving = m.speed > 0.05, doc = moving ? vs / m.speed : 1, tien = doc * this.nhin >= -0.15 ? 1 : -1, ngang = max(0.5, abs(doc)); // tien<0: đi lùi
      this.on = damp(this.on, moving ? 1 : 0, moving ? 15 : 9, dt); this.run = damp(this.run, smooth(m.walk * 1.1, m.run * 0.9, m.speed), 8, dt); const on = this.on, run = this.run, duty = lerp(0.62, 0.38, run), L = lerp(lerp(0.9, 1.6, smooth(0, m.walk, m.speed)), 2.75, run) * l; this.phase = frac(this.phase + (m.speed * dt) / L); const ph = this.phase, c2 = cos(TAU * ph) * on, t = this.time;
      this.air = damp(this.air, m.grounded ? 0 : 1, m.grounded ? 24 : 14, dt); if (m.landed) this.sq.kick(-min(3.2, m.landed * 0.4)); if (m.jumped) this.sq.kick(1.8); const sq = this.sq.step(0, dt), air = this.air;
      this.lean = damp(this.lean, clamp(m.fwdAccel * 0.012 + run * 0.17, -0.18, 0.28) * tien, 8, dt);
      /* mục tiêu hai bàn chân: [tới trước(+), cao, độ chúc mũi] tính từ dưới khớp háng */
      const P = [[-0.02 * l, 0, 0], [0.05 * l, 0, 0]], ls = [0, 0.5];
      let bob = 0, lean = this.lean, dau = -this.lean * 0.6, tay = [0, 0], khuyu = [0, 0], hopY = 0, hx = 0;
      for (let i = 0; i < 2; i++) { const q = TK.footCurve(frac(ph + ls[i]), duty); let pit = q.stance ? -0.28 * (1 - smooth(0, 0.18, q.u)) + 0.55 * smooth(0.72, 1, q.u) : lerp(0.55 + run * 0.7, -0.28, smooth(0.1, 0.95, q.u)); pit *= tien; const x = q.s * L * duty * ngang * tien; P[i][0] = lerp(P[i][0], x, on); P[i][2] = pit * on; P[i][1] = (q.lift * lerp(0.2, 0.42, run) * l + (pit > 0 ? sin(pit) * this.chan[i].mui * 0.8 : sin(-pit) * this.chan[i].mui * 0.35)) * on; }
      const low = lerp((duty - 0.5) / 2, duty / 2, run); bob = -cos(4 * PI * (ph - low)) * lerp(0.022, 0.045, run) * l * on; const nho = sin(t * 2.2) * 0.012 * l * (1 - on);
      tay = [-c2 * lerp(0.42, 0.85, run) + sin(t * 2.2) * 0.04, c2 * lerp(0.35, 0.75, run) - sin(t * 2.2 + 0.6) * 0.04]; khuyu = [run * 0.7 * on, run * 0.35 * on]; dau += sin(t * 2.2 + 0.5) * 0.02 * (1 - on) + this.dau; let xuong = lerp(0.03, 0.13, run) * l * on;
      if (air > 0.01) { P[0] = [lerp(P[0][0], -0.2 * l, air), lerp(P[0][1], 0.3 * l, air), lerp(P[0][2], 0.5, air)]; P[1] = [lerp(P[1][0], 0.12 * l, air), lerp(P[1][1], 0.18 * l, air), lerp(P[1][2], 0.25, air)]; tay = [lerp(tay[0], -0.7, air), lerp(tay[1], 0.6, air)]; }
      /* cú sút: lấy đà ra sau → vung tới, chạm bóng → vươn theo → thu chân */
      if (this.da) { const K = this.da, k = (K.t += dt), M = K.m, V = [[0, 0.05, 0, 0], [0.17, -0.5 - 0.3 * M, 0.3 + 0.18 * M, 0.95], [L_.CHAM, 0.5, 0.05, 0.16], [0.42, 0.72 + 0.25 * M, 0.22 + 0.42 * M, -0.1], [0.72, 0.05, 0, 0]]; let i = 0; while (i < V.length - 2 && k > V[i + 1][0]) i++; const a = V[i], b = V[i + 1], u = clamp((k - a[0]) / (b[0] - a[0]), 0, 1), e = i === 1 ? u * u * 0.6 + u * 0.4 : u * u * (3 - 2 * u), w = smooth(0, 0.06, k) * (1 - smooth(0.64, 0.74, k));
        P[1] = [lerp(P[1][0], lerp(a[1], b[1], e) * l, w), lerp(P[1][1], lerp(a[2], b[2], e) * l, w), lerp(P[1][2], lerp(a[3], b[3], e), w)]; P[0] = [lerp(P[0][0], 0.02 * l, w), lerp(P[0][1], 0, w), lerp(P[0][2], 0, w)]; bob = lerp(bob, 0, w); xuong = lerp(xuong, 0.07 * l, w);
        lean = lerp(lean, lerp(0.12, -0.2 * M - 0.06, smooth(0.14, 0.4, k)), w); tay = [lerp(tay[0], lerp(-0.45, 0.55, smooth(0.08, 0.36, k)), w), lerp(tay[1], lerp(0.55, -0.75, smooth(0.08, 0.36, k)), w)]; dau = lerp(dau, 0.12, w); if (!K.xong && k >= L_.CHAM) { K.xong = true; K.khi && K.khi(); } if (k > 0.76) this.da = null; }
      if (this.em) { const E = this.em; E.t += dt; const k = E.t, w = E.loop ? smooth(0, 0.15, k) : smooth(0, 0.1, k) * (1 - smooth(E.dur - 0.22, E.dur, k)); if (E.name === 'reo') { const h = abs(sin(k * PI * 2.4)); hopY = h * 0.34 * l * w; const g = 1.25 + 0.25 * sin(k * 15); tay = [lerp(tay[0], -g * 1.5, w), lerp(tay[1], g, w)]; khuyu = [lerp(khuyu[0], 0.5, w), khuyu[1]]; dau -= 0.14 * w; P[0][2] += 0.4 * h * w; P[1][2] += 0.4 * h * w; }
        else if (E.name === 'do') { P[1] = [lerp(P[1][0], 0.4 * l, w), lerp(P[1][1], 0.2 * l, w), lerp(P[1][2], -0.25, w)]; tay = [lerp(tay[0], -0.5, w), lerp(tay[1], 0.45, w)]; lean -= 0.05 * w; dau += 0.12 * w; xuong += 0.03 * l * w; }
        else if (E.name === 'tang') { const h = nhip(k, 0, 0.16, 0.42); P[1] = [lerp(P[1][0], 0.52 * l, h), lerp(P[1][1], 0.42 * l, h), lerp(P[1][2], -0.25, h)]; tay = [lerp(tay[0], -0.6, h), lerp(tay[1], 0.5, h)]; lean -= 0.07 * h; dau += 0.08; xuong += 0.03 * l * h; }
        else if (E.name === 'vay') tay[1] = lerp(tay[1], 1.15 + 0.28 * sin(k * 13), w); else dau += 0.2 * abs(sin(k * 8)) * w; if (!E.loop && k > E.dur) this.em = null; }
      this.dangTay = damp(this.dangTay || 0, this.giuTang ? 1 : 0, 10, dt); if (this.J.tay1 !== undefined) tay[1] += 1.05 * this.dangTay; else { tay[0] -= 0.35 * this.dangTay; tay[1] += 0.35 * this.dangTay; } // tâng bóng thì dang tay giữ thăng bằng, không để tay chạm bóng
      /* đặt xương */
      const A = this.chan, voi = A.map((q) => (q.l1 + q.l2) * 0.985 + q.co), kA = B[J.A1], kB = B[J.B1], o = B[0], nghieng = clamp(Math.atan((voi[1] - kB.y - voi[0] + kA.y) / (kB.x - kA.x)) * 0.75, -0.3, 0.3); // hai chân trong tranh dài ngắn khác nhau: nghiêng hông để cả hai cùng duỗi
      const cao = (k) => o.y + (k.x - o.x) * sin(nghieng) + (k.y - o.y) * cos(nghieng), dy = min(voi[0] - cao(kA), voi[1] - cao(kB)) - xuong + bob + nho + sq * 0.5 * l;
      const g = (ten, a) => { if (J[ten] !== undefined) B[J[ten]].a = a * f; }; for (const b of B) b.a = 0; // góc dương = ngả về phía trước mặt → quay theo chiều kim đồng hồ khi f=1
      g('than', -lean); B[J.than].a -= nghieng; g('dau', -dau + lean * 0.5); g('tayS1', tay[0]); g('tayS2', khuyu[0]); g('tayT1', tay[1]); g('tayT2', khuyu[1]); g('tay1', tay[1] * 0.62); g('tay2', khuyu[1] * 0.5 + 0.12 * sin(t * 2.6)); if (J.tay1 !== undefined && this.em && this.em.name === 'reo') g('tay2', 0.35);
      if (J.duoi1 !== undefined) { const keo = clamp(-m.speed * 0.07 * tien - m.fwdAccel * 0.02 + clamp(m.vy, -6, 6) * 0.05, -0.75, 0.55) + bob * 0.8; const a = this.toc[0].step(keo, dt), b = this.toc[1].step(keo * 1.2, dt); g('duoi1', a + 0.05 * sin(t * 2.1)); g('duoi2', b - a * 0.4 + 0.07 * sin(t * 2.1 - 0.9)); }
      B.forEach((b, i) => { const c = b.cha >= 0 ? B[b.cha] : null; if (!c) { b.wa = nghieng; b.wx = b.x + hx; b.wy = b.y + dy + hopY; } else { const C = cos(c.wa), N = sin(c.wa), x = b.x - c.x, y = b.y - c.y; b.wa = c.wa + b.a; b.wx = c.wx + x * C - y * N; b.wy = c.wy + x * N + y * C; } });
      this.lech = 0; A.forEach((q, i) => { const h = B[q.i], k = B[q.i + 1], c = B[q.i + 2]; const ax = h.wx + P[i][0] * f, ay = P[i][1] + q.co + hopY * (this.em ? 1 : 0); let x = ax - h.wx, y = ay - h.wy; const D0 = hypot(x, y), D1 = clamp(D0, abs(q.l1 - q.l2) + 1e-3, (q.l1 + q.l2) * 0.9995); this.lech = max(this.lech, D0 - D1); if (D0 > D1) { x *= D1 / D0; y *= D1 / D0; } const goc = atan2(y, x), al = acos(clamp((q.l1 * q.l1 + D1 * D1 - q.l2 * q.l2) / (2 * q.l1 * D1), -1, 1)); const t1 = goc + al * f; h.wa = wrap(t1 - q.t1); k.wx = h.wx + cos(t1) * q.l1; k.wy = h.wy + sin(t1) * q.l1; const t2 = atan2(h.wy + y - k.wy, h.wx + x - k.wx); k.wa = wrap(t2 - q.t2); c.wx = h.wx + x; c.wy = h.wy + y; c.wa = q.off - P[i][2] * f; });
      /* bẻ lưới theo xương */
      const mat = cos(this.turn) >= 0 ? 1 : -1, w = this.D.w, r = this.rest, p = this.pos.array, M = B.map((b) => [cos(b.wa), sin(b.wa), b.x, b.y, b.wx, b.wy]); for (let i = 0; i < this.n; i++) { const x = r[i * 2], y = r[i * 2 + 1]; let X = 0, Y = 0; for (let j = 0; j < 3; j++) { const W = w[i * 6 + 3 + j]; if (!W) continue; const b = M[w[i * 6 + j]], dx = x - b[2], dY = y - b[3]; X += W * (b[4] + dx * b[0] - dY * b[1]); Y += W * (b[5] + dx * b[1] + dY * b[0]); } p[i * 3] = X; p[i * 3 + 1] = Y; p[i * 3 + 2] = this.sau[i] * mat; } this.pos.needsUpdate = true;
      this.card.rotation.set(-(max(0, el - 0.12) * 0.35 + max(0, el - 0.6) * 0.8) * cos(this.turn), cy + this.turn, 0, 'YXZ'); this.root.position.copy(m.pos); const gd = m.world.groundAt(m.pos.x, m.pos.z, m.pos.y); this.shadow.position.y = 0.02 + gd - m.pos.y; const sf = clamp(1 + (this.shadow.position.y - hopY) / (H * 1.4), 0.4, 1); this.shadow.scale.setScalar(sf); this.shadow.material.opacity = 0.36 * sf;
      const ft = B[J.B3]; this.muiX = abs(ft.wx) * 0 + (ft.wx * f + this.chan[1].mui * 0.9); this.banY = ft.wy; // mũi chân sút, tính về phía trước mặt
    }
    /** Khoảng cách từ tâm nhân vật tới tâm bóng (bán kính r) lúc chân chạm bóng. */
    tamSut(r) { const l = this.chan[0].l1 + this.chan[0].l2; return this.B[this.J.B1].x * this.f + 0.5 * l + this.chan[1].mui * 0.9 + r * 0.85; }
  };
  L_.CHAM = 0.27; // giây từ lúc bắt đầu sút tới lúc chạm bóng
  return L_;
};
