/* giay-chay.js – hai bạn giấy có bốn mặt: trước, sau, trái, phải. Mặt trước cắt từ tranh; mặt lưng, mặt nghiêng vẽ tiếp bằng màu và nét của tranh.
   Mặt nào hiện ra là do hướng người so với máy quay, nên chạy tới thì thấy lưng, rẽ ngang thì thấy mặt bên.
   Chân chạy theo quãng đường, bàn chân trụ đứng yên trên đất. Dùng cùng tk-animator.js. */
window.GiayChay = function (THREE, TK) {
  'use strict';
  const { lerp, damp, smooth, frac, clamp, wrap } = TK.util, PI = Math.PI, TAU = PI * 2, { sin, cos, abs, max, min, asin } = Math, S = 1.72 / 1016;
  /* Mỗi mảnh: [tệp ảnh, khớp trong tranh, chỗ đặt khớp trên người]. Toạ độ là điểm ảnh của tranh đã phóng to. */
  const NGUOI = {
    xanh: { gx: 560, dat: 1042, dinh: 168, tui: 'vot', ban1: [350, 1015], ban2: [705, 1005],
      truoc: { than: ['than', [566, 630]], dau: ['dau', [560, 366]], tay1: ['tay1', [441, 372]], tay2: ['tay2', [702, 384]], chan1: ['chan1', [525, 652]], chan2: ['chan2', [612, 652]], gio: [428, 604], day: [150, 900] },
      ben: { gx: 572, than: ['than-n', [571, 632]], dau: ['dau-n', [560, 372], [572, 374]], tay1: ['tay1', [441, 372], [566, 388]], tay2: ['tay2', [702, 384], [578, 390]], chan1: ['chan2', [612, 652], [566, 650]], chan2: ['chan2', [612, 652], [580, 650]], chan: 2 } },
    cam: { gx: 432, dat: 1042, dinh: 26, tui: 'tui', ban1: [262, 1010], ban2: [440, 1014],
      truoc: { than: ['than', [432, 572]], dau: ['dau', [474, 278]], tay1: ['tay1', [336, 264]], tay2: ['tay2', [612, 314]], chan1: ['chan1', [386, 586]], chan2: ['chan2', [456, 592]], gio: [252, 566], day: [215, 700] },
      ben: { gx: 446, than: ['than-n', [440, 574]], dau: ['dau-n', [474, 282], [464, 288]], tay1: ['tay1', [336, 264], [446, 306]], tay2: ['tay2', [612, 314], [456, 314]], chan1: ['chan1', [386, 586], [436, 586]], chan2: ['chan1', [386, 586], [452, 586]], chan: 1 } },
  };
  return class GiayChay {
    constructor({ ten, tex, hop, chat }) {
      const D = NGUOI[ten]; this.ten = ten; this.height0 = this.height = (D.dat - D.dinh) * S; this.root = new THREE.Group(); this.card = new THREE.Group(); this.root.add(this.card); this.len = (D.dat - D.truoc.chan1[1][1]) * S;
      const nghi = [1, 2].map((i) => Math.atan2(D['ban' + i][0] - D.truoc['chan' + i][1][0], D['ban' + i][1] - D.truoc['chan' + i][1][1])), kho = {}, chatCua = (k) => (kho[k] ||= chat(tex[k]));
      const dungMat = (V, dau, ben) => { const gx = V.gx || D.gx, X = (x) => (x - gx) * S, Y = (y) => (D.dat - y) * S, g = new THREE.Group(), J = {}, M = {}; this.card.add(g); const T1 = D.truoc.tay1[1], ganTui = [T1[0], T1[1]];
        const manh = (k, tep, khop, tai, z) => { const [w, h, x, y] = hop[`${ten}-${tep}`], q = new THREE.Mesh(new THREE.PlaneGeometry(w * S, h * S).translate((x + w / 2 - khop[0]) * S, (khop[1] - y - h / 2) * S, 0), chatCua(`${ten}-${tep}`)); g.add(q); M[k] = { q, z: z * 0.012 }; if (tai) J[k] = [X(tai[0]), Y(tai[1])]; };
        const Z = ben ? { chan2: -3, chan1: -1, tay2: -4, dau: -0.5, than: 0, tay1: 2 } : dau === 'dau' ? { chan1: -2, chan2: -1, than: 0, tay2: 1, tay1: 2, dau: 3 } : { chan1: -2, chan2: -1, dau: -0.5, than: 0, tay2: 1, tay1: 2 };
        for (const k in Z) { const [tep, khop, tai] = V[k]; manh(k, k === 'dau' ? dau : tep, khop, tai || khop, Z[k]); } manh('tui', D.tui, D.truoc.gio, null, 1.5);
        J.gio = [(D.truoc.gio[0] - ganTui[0]) * S, (ganTui[1] - D.truoc.gio[1]) * S]; const dong = new THREE.Group(); dong.position.set((D.truoc.day[0] - D.truoc.gio[0]) * S, (D.truoc.gio[1] - D.truoc.day[1]) * S, 0.02); M.tui.q.add(dong); const nc = new THREE.Group(); nc.position.set(0, this.height0 - J.dau[1] + 0.02, 0.01); M.dau.q.add(nc); return { g, J, M, dong, nc, ben, nghi: ben ? [nghi[V.chan - 1], nghi[V.chan - 1]] : nghi }; };
      this.mat = { truoc: dungMat(D.truoc, 'dau'), sau: dungMat(D.truoc, 'dau-s'), ben: dungMat(D.ben, 'dau-n', true) }; this.dem = 0; this.nhin = 'truoc'; this.lat = 1; this.trai = false; this.doi('truoc');
      this.shadow = TK.blobShadow(0.42); this.root.add(this.shadow); this.phase = ten === 'cam' ? 0.3 : 0; this.time = ten === 'cam' ? 2 : 0; this.on = 0; this.cui = 0; this.sq = new TK.Spring(3.2, 0.3); this.lac = new TK.Spring(1.6, 0.16); this.bep = new TK.Spring(2.6, 0.24); this.tBep = 0; this.to = new TK.Spring(1.7, 0.36, 1); this.dauTo = new TK.Spring(1.7, 0.3, 1); this.phep = null; this.tChim = 0; this.em = null;
    }
    /** Đổi mặt giấy; các mặt dùng chung chuyển động nên bước chân không bị khựng. */
    doi(k) { this.nhin = k; for (const m in this.mat) this.mat[m].g.visible = m === k; this.B = this.mat[k]; }
    get huong() { return this.nhin === 'ben' ? (this.trai ? 'trai' : 'phai') : this.nhin; }
    get dong() { return this.B.dong; }
    play(name, loop) { this.em = { name, t: 0, dur: { reo: 1.4, vay: 1.6, vap: 0.7, lay: 0.32, dua: 0.6 }[name] || 1, loop }; }
    stop() { this.em = null; }
    dat(k, x, y, a, sx = 1, sy = 1, z) { const m = this.B.M[k]; m.q.position.set(x, y, z ?? m.z); m.q.rotation.z = a; m.q.scale.set(sx, sy, 1); }
    chimDau(q) { if (!this.chim) { this.chim = q; } this.tChim = 4.5; }
    /** v: tốc độ chạy · rel: hướng người trừ hướng máy quay (0 = nhìn vào máy) · cao: độ cao khi nhảy · goc: góc máy quay · lon: nhào lộn 0–1 */
    update(dt, v, rel, cao, goc, cuiDich = 0, lon = 0, dangNoi = false) {
      const s = sin(rel), c = cos(rel), cu = this.huong, moi = c > (this.nhin === 'truoc' ? 0.55 : 0.68) ? 'truoc' : c < (this.nhin === 'sau' ? -0.64 : -0.76) ? 'sau' : 'ben'; if (moi === 'ben' && abs(s) > 0.15) this.trai = s < 0; if (moi !== this.nhin) this.doi(moi); if (cu !== this.huong) this.lat = 0.35; this.lat = min(1, this.lat + dt * 6);
      const B = this.B, J = B.J, ben = B.ben, l = this.len, t = (this.time += dt), nghi = B.nghi; this.on = damp(this.on, v > 0.05 ? 1 : 0, 12, dt); this.cui = damp(this.cui, cuiDich, 20, dt); const on = this.on, cui = this.cui, bayCao = smooth(0.02, 0.2, cao);
      const L = lerp(2.4, 3.1, smooth(2.4, 4.6, v)) * l, duty = 0.42; this.phase = frac(this.phase + (v * dt * (1 - bayCao * 0.8)) / L); const ph = this.phase, c2 = sin(TAU * ph) * on * (1 - bayCao);
      const E = this.em; let e = 0; if (E) { E.t += dt; e = E.loop ? smooth(0, 0.15, E.t) : smooth(0, 0.08, E.t) * (1 - smooth(E.dur - 0.15, E.dur, E.t)); if (!E.loop && E.t > E.dur) this.em = null; } const em = (k) => (E && E.name === k ? e : 0), hop = abs(sin((E ? E.t : 0) * 6.6)) * 0.3 * em('reo');
      const F = [0, 0.5].map((o) => TK.footCurve(frac(ph + o), duty)); let ha = 0;
      const ch = F.map((f, i) => { if (ben) { let a = asin(clamp((f.s * L * duty) / l, -0.9, 0.9)) * on * (1 - cui * 0.4); if (f.stance) ha = max(ha, l * (1 - cos(a)) * on); a = lerp(a, i ? 0.8 : -0.65, bayCao); return { a, lift: f.lift * 0.3 * l * on * (1 - bayCao), sy: 1 }; }
        const nhac = f.stance ? 0 : f.lift; return { a: lerp(nghi[i] * (1 - 0.75 * on), (i ? 0.42 : -0.42), bayCao), lift: 0, sy: 1 - 0.36 * nhac * on * (1 - bayCao) - 0.16 * bayCao }; });
      const bay = on * (1 - bayCao) * abs(cos(TAU * ph)) * 0.1 * l, sq = this.sq.step(0, dt), thapH = 0.5 * l * cui, dy = -ha + bay + hop + sq * 0.1 + 0.008 * sin(t * 2.4) * (1 - on) - thapH, nga = (ben ? -0.1 * on - 0.42 * cui : 0) + 0.22 * em('vap') * sin((E ? E.t : 0) * 20), co = 1 - thapH / l;
      ch.forEach((q, i) => { const k = 'chan' + (i + 1), g = J[k]; this.dat(k, g[0], g[1] + dy + q.lift, q.a - nghi[i] + (i ? 1 : -1) * hop * 0.7, 1, q.sy * co); });
      const T = J.than, br = (1 + 0.01 * sin(t * 2.4) * (1 - on)) * (1 - 0.16 * cui), gan = (k, a) => { const x = J[k][0] - T[0], y = (J[k][1] - T[1]) * br; return [T[0] + x * cos(a) - y * sin(a), T[1] + dy + x * sin(a) + y * cos(a)]; }, than = nga + (ben ? 0.045 : 0.06) * c2;
      this.dat('than', T[0], T[1] + dy, than, 1 - sq * 0.05, br + sq * 0.05);
      const D = gan('dau', than), dk = this.dauTo.step(this.phep === 'dau' ? 2.1 : 1, dt); this.dat('dau', D[0], D[1], -than * (ben ? 0.7 : 0.5) + 0.03 * sin(t * 1.8) * (1 - on) + 0.05 * sin(TAU * 2 * ph) * on + 0.07 * sin(t * 9) * em('reo') + (dk - 1) * 0.12 * sin(t * 7), dk, dk, dk > 1.1 ? 0.05 : undefined);
      const a = gan('tay1', than), b = gan('tay2', than), g1 = than - (ben ? 0.62 * c2 + 0.12 * on : 0.12 * c2 + 0.16 * on) - 0.9 * bayCao - 2.2 * em('reo') - 0.8 * em('dua') + 0.5 * em('lay') + (ben ? 0.35 * cui : -0.25 * cui), g2 = than + (ben ? 0.95 * c2 + 0.25 * on : 0.12 * c2 + 0.18 * on) + 1.5 * bayCao + (2.5 + 0.25 * sin(t * 12)) * em('reo') + (2.4 + 0.35 * sin(t * 11)) * em('vay') + 1.1 * em('lay') + 0.5 * cui, dao = ben && this.trai;
      this.dat('tay1', a[0], a[1], g1, 1, ben ? 1 : 1 - 0.16 * max(0, c2), dao ? -0.05 : undefined); this.dat('tay2', b[0], b[1], g2, 1, ben ? 1 : 1 - 0.16 * max(0, -c2), dao ? 0.03 : undefined);
      const gx = J.gio[0], gy = J.gio[1] * (ben ? 1 : 1 - 0.16 * max(0, c2)); this.dat('tui', a[0] + gx * cos(g1) - gy * sin(g1), a[1] + gx * sin(g1) + gy * cos(g1), this.lac.step(clamp((ben ? -0.06 : 0) * on * v - c2 * 0.12 - bayCao * 0.4, -0.6, 0.4), dt), 1, 1, dao ? -0.056 : undefined);
      /* phép vui: khổng lồ, tí hon, đầu to; bẹp dí khi bị cán */
      const k = this.to.step(this.phep === 'to' ? 1.6 : this.phep === 'nho' ? 0.48 : 1, dt), bp = clamp(this.bep.step((this.tBep -= dt) > 0 ? 1 : 0, dt), -0.15, 1.05), lat = (this.nhin === 'sau' || dao ? -1 : 1) * smooth(0, 1, this.lat), nh = dangNoi ? abs(sin(t * 9)) * 0.028 : 0; this.height = this.height0 * k * (1 - 0.4 * cui); this.co = k;
      this.card.scale.set(lat * k * (1 + 0.55 * bp - nh * 0.5), k * (1 - 0.8 * bp + nh), 1); this.card.rotation.set(-(this.ngua || 0), goc, 0, 'YXZ'); if (lon > 0) { const g = lon * TAU, m = this.height0 * 0.5 * k, d = lat < 0 ? 1 : -1; this.card.rotation.z = d * g; this.card.position.set((d * m * sin(g)) * cos(goc), m * (1 - cos(g)), (-d * m * sin(g)) * sin(goc)); } else this.card.position.set(0, 0, 0);
      if (this.chim) { this.tChim -= dt; if (this.chim.parent !== B.nc) B.nc.add(this.chim); this.chim.visible = this.tChim > 0; this.chim.position.y = 0.05 + 0.03 * abs(sin(t * 6)); this.chim.scale.y = 0.75 + 0.25 * sin(t * 13); }
      const sf = clamp(1 - (cao + hop) * 0.35, 0.35, 1) * k; this.shadow.position.y = 0.03 - cao; this.shadow.scale.setScalar(sf); this.shadow.material.opacity = 0.34 * clamp(1 - cao * 0.3, 0.3, 1);
      /* số đo cho phần kiểm tra: vị trí bàn chân trụ theo chiều chạy (chỉ có nghĩa ở mặt bên) */
      this.tru = ben ? F.map((f, i) => (f.stance ? sin(ch[i].a) * l * co : null)) : [null, null];
    }
    /** Xếp n món vào túi, ở cả ba mặt. */
    xep(n, tao) { this.dem = n; for (const m in this.mat) { const g = this.mat[m].dong; while (g.children.length > n) g.remove(g.children[g.children.length - 1]); while (g.children.length < n) { const i = g.children.length, q = tao(i); q.position.set(((i % 3) - 1) * 0.2, Math.floor(i / 3) * 0.17, 0.002 * i); q.rotation.z = sin(i * 2.4) * 0.35; g.add(q); } } }
    noiTui(v) { this.dong.updateWorldMatrix(true, false); return v.set(0, 0.1, 0.02).applyMatrix4(this.dong.matrixWorld); }
  };
};
