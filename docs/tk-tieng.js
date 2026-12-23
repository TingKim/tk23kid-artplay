/* tk-tieng.js – tiếng dùng chung cho các trò: giọng nhân vật (giong/giong.mp3 + giong.json), bong bóng lời thoại, nhạc nền và loa hiệu ứng.
   Trình duyệt chỉ cho phát tiếng sau lần chạm hoặc bấm phím đầu tiên, nên tiếng bật sẵn và mở ngay ở lần chạm đó. */
window.TKTieng = function (cai) {
  'use strict';
  const { camera, dom, nut, nhac = {}, moTieng, goc = 'giong/' } = cai, { random, max, min, abs, sin, floor } = Math, G = { bang: {}, tep: null, hang: [], con: 0, id: 0, nho: new Map(), nguon: null, ai: null, o: null, qua: 99 }, kenh = {}; let ac = null, co = true;
  const tai = Promise.all([fetch(goc + 'giong.json').then((r) => r.json()), fetch(goc + 'giong.mp3').then((r) => r.arrayBuffer())]).then(([b, t]) => { G.bang = b; G.tep = t; }).catch(() => {});

  /* ── Mở, tắt tiếng ── */
  function mo() { if (!co) return; if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); const n = ac.createDynamicsCompressor(); n.connect(ac.destination); for (const [k, v] of [['loi', 2.1], ['tieng', 0.8], ['nhac', 0]]) { kenh[k] = ac.createGain(); kenh[k].gain.value = v; kenh[k].connect(n); } moTieng && moTieng(ac, kenh.tieng, true); } if (ac.state !== 'running') ac.resume(); }
  const cham = () => { if (co && (!ac || ac.state !== 'running')) mo(); }; for (const e of ['pointerdown', 'pointerup', 'keydown', 'touchend']) addEventListener(e, cham, { capture: true, passive: true });
  function bat(v) { co = v; nut && nut.setAttribute('aria-pressed', v); if (v) { mo(); moTieng && ac && moTieng(ac, kenh.tieng, true); } else { tatNguon(); moTieng && moTieng(ac, kenh.tieng, false); ac && ac.suspend(); } } if (nut) { nut.setAttribute('aria-pressed', true); nut.onclick = () => bat(!co); }
  document.addEventListener('visibilitychange', () => { if (!ac || !co) return; document.hidden ? ac.suspend() : ac.resume(); });
  mo(); // chỉ chạy được khi trang chung đã được chạm; nếu chưa thì đợi lần chạm đầu

  /* ── Bong bóng lời thoại ── */
  const css = document.createElement('style'); css.textContent = '#thoai{position:fixed;left:0;top:0;z-index:5;max-width:min(290px,66vw);background:#fff;color:#232845;font-weight:600;padding:9px 14px;border-radius:16px;font-size:16px;line-height:1.3;text-align:center;pointer-events:none;box-shadow:0 5px 14px #10153a38;opacity:0;transition:opacity .2s}#thoai::after{content:"";position:absolute;left:var(--duoi,50%);bottom:-9px;margin-left:-9px;border:10px solid #0000;border-top-color:#fff;border-bottom:0}@media(prefers-reduced-motion:reduce){#thoai{transition:none}}'; document.head.append(css);
  const bb = document.createElement('div'); bb.id = 'thoai'; bb.setAttribute('role', 'status'); document.body.append(bb); let bo = null, bt = 0, bw = 0, bh = 0; const _v = new THREE.Vector3();
  function thoai(o, t, d) { bo = o; bt = d; bb.textContent = t; bb.style.opacity = 1; bw = bb.offsetWidth; bh = bb.offsetHeight; datBong(); }
  function datBong() { if (!bo) return; bo.lay(_v); _v.project(camera); const W = dom.clientWidth, H = dom.clientHeight, x = (_v.x * 0.5 + 0.5) * W, y = (0.5 - _v.y * 0.5) * H, X = min(max(8, x - bw / 2), W - bw - 8), Y = min(max(74, y - bh - 12), H - bh - 150); bb.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`; bb.style.setProperty('--duoi', min(max(20, x - X), bw - 20).toFixed(0) + 'px'); }
  /** Người nói: nhân vật (Character) hoặc điểm cố định. */
  const nguoi = (c) => ({ c, lay: (v) => v.set(c.pos.x, c.pos.y + c.actor.height + 0.2, c.pos.z) }), diem = (x, y, z, f) => ({ f, lay: (v) => v.set(x, y, z) });

  /* ── Hàng nói ── */
  const khi = [], khiMo = (f) => khi.push(f); // việc làm ngay khi tiếng mở được lần đầu (lời chào)
  const dai = (v, t) => { const c = G.bang[v] && G.bang[v][t]; return c ? c[2] : t ? 0.6 + t.length * 0.055 : 0; };
  function tatNguon() { if (G.nguon) { try { G.nguon.stop(); } catch (e) { /* đã dừng */ } G.nguon = null; } G.id++; }
  function im() { tatNguon(); G.hang.length = 0; G.con = 0; tha(); bt = min(bt, 0.15); }
  function tha() { if (G.o && G.o.c && G.o.c.actor.card) G.o.c.actor.card.scale.set(1, 1, 1); G.ai = null; G.o = null; }
  /** v: tên giọng · o: người nói (null = người dẫn, dùng dau để hiện chữ) · xep: đợi câu trước nói xong. Trả về số giây. */
  function noi(v, o, t, { xep, dau, cho } = {}) { if (!xep) im(); const d = cho ?? dai(v, t); G.hang.push({ v, o, t, dau, cho }); return d; }
  function phat(q) { const c = G.bang[q.v] && G.bang[q.v][q.t]; if (!c || !co || !ac || ac.state !== 'running' || !G.tep) return; const id = G.id, k = c[0], choi = (b) => { if (id !== G.id || !co) return; const n = ac.createBufferSource(); n.buffer = b; n.connect(kenh.loi); n.start(); G.nguon = n; }; if (G.nho.has(k)) return choi(G.nho.get(k)); ac.decodeAudioData(G.tep.slice(c[0], c[0] + c[1]), (b) => { G.nho.set(k, b); if (G.nho.size > 60) G.nho.delete(G.nho.keys().next().value); choi(b); }, () => {}); }
  function buoc(dt) { // dt: giây thật, không theo tốc độ quay chậm
    if (khi.length && ac && ac.state === 'running' && G.tep) khi.splice(0).forEach((f) => f());
    if (bt > 0 && (bt -= dt) <= 0) { bb.style.opacity = 0; } if (bt > -0.4) datBong(); G.qua += dt;
    if (G.con > 0) { G.con -= dt; G.qua = 0; if (G.o && G.o.c && G.o.c.actor.card) { const k = abs(sin(G.con * 9)) * 0.028; G.o.c.actor.card.scale.set(1 - k * 0.5, 1 + k, 1); } }
    if (G.con <= 0) { if (G.ai || G.o) tha(); const q = G.hang.shift(); if (q) { const d = q.cho ?? dai(q.v, q.t); G.con = d + (q.t ? 0.18 : 0); if (q.t) { G.ai = q.v; G.o = q.o; if (q.o) { thoai(q.o, q.t, d + 0.7); q.o.f && q.o.f(); } } q.dau && q.dau(d); if (q.t) phat(q); } }
    buocNhac(dt); }

  /* ── Nhạc nền: máy tự đặt giai điệu theo thang âm của từng trò, tự nhỏ lại khi có người nói ── */
  const M = { thang: [262, 294, 330, 392, 440, 523, 587, 659, 784], tram: [131, 110, 87.3, 98], nhip: 0.27, loai: 'triangle', ngan: 0.5, thua: 0.55, trong: 0, chim: 0, to: 0.46, ...nhac }, N = { t: 0, i: 0, cau: [], chim: 5, day: 1, vui: false };
  const go = (f, t, d, v, loai, f1) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = loai; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(kenh.nhac); o.start(t); o.stop(t + d + 0.03); };
  function buocNhac(dt) { if (!ac || !co || ac.state !== 'running') return; kenh.nhac.gain.setTargetAtTime(G.con > 0 && G.ai ? M.to * 0.3 : N.vui ? M.to * 1.4 : M.to, ac.currentTime, 0.15); if (N.t < ac.currentTime) N.t = ac.currentTime + 0.08; const nh = M.nhip * (N.vui ? 0.75 : 1);
    while (N.t < ac.currentTime + 0.3) { const k = N.i % 16; if (k === 0 && N.i % 64 === 0) { let n = 4; const d = M.thang.length - 1; N.cau = Array.from({ length: 16 }, (_, j) => { n = min(d, max(1, n + floor(random() * 5) - 2)); return j % 2 && random() < M.thua ? -1 : j === 15 ? 5 : n; }); } const n = N.cau[k], b = M.tram[floor(N.i / 16) % M.tram.length];
      if (n >= 0) { go(M.thang[n], N.t, M.ngan, 0.11, M.loai); go(M.thang[n] * (M.hoa || 3), N.t, M.ngan * 0.3, 0.02, 'sine'); } if (k % 4 === 0 && N.day > 0.15) go(b, N.t, 0.7, 0.14 * min(1, N.day * 1.5), 'sine'); if (k % 4 === 2 && N.day > 0.4) go(b * 1.5, N.t, 0.3, 0.05, 'triangle'); if (N.day > 0.7 && k % 8 === 4) go(M.thang[max(0, (n < 0 ? 4 : n) - 2)] * 2, N.t, 0.4, 0.03, 'sine'); if (M.trong && k % 4 === 0) go(150, N.t, 0.1, M.trong, 'sine', 55); if (M.trong && k % 4 === 2) go(420, N.t, 0.05, M.trong * 0.3, 'square', 260); N.i++; N.t += nh; }
    if (M.chim && (N.chim -= dt) < 0) { N.chim = 6 + random() * 10; const f = 2300 + random() * 900; for (let i = 0; i < 3; i++) go(f, ac.currentTime + i * 0.13, 0.09, 0.05, 'sine', f * 1.35); } }
  return { noi, im, khiMo, buoc, dai, nguoi, diem, bat, mo, N, G, tai, get ban() { return G.con > 0 || G.hang.length > 0; }, get qua() { return G.qua; }, get chay() { return !!ac && ac.state === 'running'; }, get ac() { return ac; } };
};
