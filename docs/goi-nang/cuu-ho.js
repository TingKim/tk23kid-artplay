/* cuu-ho.js – việc của con tàu và chú thuyền trưởng: thả cần câu vớt tia nắng; khi Cá Mập đuổi Cá Nhí thì thả phao cứu bằng cần câu,
   hoặc mặc áo lặn nhảy xuống đón. Cá Mập chỉ đùa, không ai bị đau. Chú, vây lặn, bình hơi đều lấy từ mảnh cắt trong tranh. © TK23KID – TingKim */
window.CuuHo = function (N) {
  'use strict';
  const { THREE, TK, Ca, manh, tau, nhi, map, rua, scene, camera, TOP, keu, noi, bao, viec, bot, Tieng, mieng, aHinh, J } = N, { clamp, lerp, damp } = TK.util, { sin, cos, abs, min, max, hypot, PI, atan2 } = Math, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), LOI = window.LOI.cuu, $ = (s) => document.querySelector(s);
  const mau = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, side: THREE.DoubleSide, ...o });

  /* ── Cần câu: cán gỗ, dây, vòng phao thay cho lưỡi câu để cá không bị đau ── */
  const thanh = (r, c) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 7), mau(c)); m.frustumCulled = false; scene.add(m); return m; }, noiHai = (m, a, b) => { const d = b.clone().sub(a), l = max(0.01, d.length()); m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.multiplyScalar(1 / l)); };
  const can = thanh(0.055, '#8a5a2b'), day = thanh(0.022, '#35322f');
  const phao = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), [ax, ay, , , ox, oy] = J.nang; g.save(); g.beginPath(); g.arc(128, 128, 118, 0, 7); g.arc(128, 128, 62, 0, 7, true); g.clip(); g.drawImage(aHinh, ax + 195 - ox, ay + 270 - oy, 130, 130, 0, 0, 256, 256); g.fillStyle = '#fffdf4'; for (let i = 0; i < 4; i++) { g.save(); g.translate(128, 128); g.rotate((i * PI) / 2 + PI / 4); g.fillRect(50, -22, 80, 44); g.restore(); } g.restore(); g.strokeStyle = '#35322f'; g.lineWidth = 7; for (const r of [117, 62]) { g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.4, toneMapped: false, side: THREE.DoubleSide })); m.position.set(6, TOP + 1, 0.25); scene.add(m); return m; })();
  const tay = V3(), dau = V3(), NGHI = TOP + 0.95; let sauDay = NGHI; // sauDay: độ cao vòng phao

  /* ── Chú thuyền trưởng mặc áo lặn ── */
  const chu = tau.phu[0].g, lan = new THREE.Group(), lat = new THREE.Group(), S = tau.s * 0.92; lan.add(lat); lan.visible = false; scene.add(lan);
  const VAY = [-1, 1].map((k) => { const g = new THREE.Group(), m = manh('nhi_duoi', 1454, 1634, 0.0068); m.rotation.z = -PI / 2; g.add(m); g.position.set((1280 + k * 21 - 1268) * S, 0.03, 0.02 + k * 0.012); lat.add(g); return g; });
  { const binh = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.86), new THREE.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 100; c.height = 250; const g = c.getContext('2d'), [ax, ay, , , ox, oy] = J.nang; g.beginPath(); g.roundRect ? g.roundRect(8, 26, 84, 216, 34) : g.rect(8, 26, 84, 216); g.save(); g.clip(); g.drawImage(aHinh, ax + 200 - ox, ay + 260 - oy, 90, 150, 0, 0, 100, 250); g.restore(); g.strokeStyle = '#35322f'; g.lineWidth = 7; g.stroke(); g.fillStyle = '#35322f'; g.fillRect(38, 4, 24, 26); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })(), alphaTest: 0.4, toneMapped: false, side: THREE.DoubleSide })); binh.position.set(0.52, 0.95, -0.03); binh.rotation.z = -0.12; lat.add(binh);
    lat.add(manh('nguoi', 1268, 884, S));
    const mu = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), mau('#bfe4f5', { transparent: true, opacity: 0.38, depthWrite: false })), vien = new THREE.Mesh(new THREE.RingGeometry(0.49, 0.565, 32), mau('#fffdf4')), net = new THREE.Mesh(new THREE.RingGeometry(0.47, 0.505, 32), mau('#35322f')); for (const [m, z] of [[mu, 0.05], [vien, 0.04], [net, 0.055]]) { m.position.set((1254 - 1268) * S, (884 - 692) * S, z); lat.add(m); } }
  const ong = thanh(0.03, '#fffdf4'); ong.visible = false;

  /* ── Cá Mập lúc đuổi bắt ── */
  const duoi = new Ca('map', 5, { cha: scene, y: 4, z: -0.3 }); duoi.root.visible = false; mieng.duoi = { lay: (p) => duoi.diem(1560, 1200, p) };

  let n = null, cho = 0, vot = null, lan1 = 0; const doiNut = () => { const chon = !!n && n.b === 'chon'; $('#cuu').hidden = !chon; $('#duoi').classList.toggle('dang', !!n); };
  const dich = (ca, x, y, dt, k = 2.4, z = ca.pos.z) => { const dx = x - ca.pos.x, x0 = ca.pos.x; ca.pos.x = damp(ca.pos.x, x, k, dt); ca.pos.y = damp(ca.pos.y, y, k, dt); ca.pos.z = damp(ca.pos.z, z, k, dt); return [dx, (ca.pos.x - x0) / dt]; };
  const datLan = (p, dt, vx = 0, vy = 0) => { lan.position.copy(p); lan.rotation.y = atan2(camera.position.x - p.x, camera.position.z - p.z); lat.rotation.z = damp(lat.rotation.z, clamp(-vx * 0.16, -0.9, 0.9), 5, dt); VAY.forEach((g, i) => (g.rotation.z = sin(N.gio() * 9 + i * PI) * 0.4)); };

  /** Bắt đầu cảnh nguy hiểm. nha: Cá Mập của vùng này chính là con đuổi. */
  function batDau(nha = false) { huyVot(); n = { b: 'toi', t: 0, tb: 0, nha, cx: N.cx(), goc: 0, p: V3(), v: V3() }; if (nha) { map.root.visible = false; duoi.pos.copy(map.pos); } else duoi.pos.set(n.cx + 11, 5, -0.3); duoi.root.visible = true; keu.nguy(); viec(''); noi('nhi', LOI.keu, false); doiNut(); }
  function chon(kieu) { if (!n || n.b !== 'chon') return; n.kieu = kieu; n.tb = 0; lan1++; doiNut_(kieu); }
  function doiNut_(kieu) { if (kieu === 'cau') { n.b = 'cau'; noi('chu', LOI.cau, false); viec(LOI.viecCau); } else { n.b = 'mac'; noi('chu', LOI.lan, false); viec(LOI.viecLan); keu.mo(); } doiNut(); N.cv.focus({ preventScroll: true }); }
  $('#thacan').onclick = () => chon('cau'); $('#aolan').onclick = () => chon('lan'); addEventListener('keydown', (e) => { if (e.key === '1') chon('cau'); if (e.key === '2') chon('lan'); });
  function ketThuc() { if (!n) return; if (n.nha) map.root.visible = true; duoi.root.visible = false; lan.visible = false; ong.visible = false; chu.visible = true; n = null; viec(N.viecCu()); doiNut(); }

  /** dk: {x, y} điều khiển của em; cham: chỗ em chạm trên màn hình (hoặc null). */
  function buoc(dt, dk, cham, tu) {
    if (cho > 0 && !n) { cho -= dt; if (!Tieng.ban || cho <= 0) { cho = 0; batDau(false); } }
    if (!n) return; n.t += dt; n.tb += dt; const P = nhi.pos, cx = n.cx, gio = n.t, noiTau = tau.diem(1268, 884, V3());
    // Cá Nhí hoảng, chạy quanh một chỗ; Cá Mập lượn vòng ngoài
    const ne = ['toi', 'chon', 'cau', 'mac', 'nhay', 'boi'].includes(n.b);
    if (ne) { const gan = n.b === 'cau' && sauDay < 7.4 ? 1 : 0; let nx = cx + 0.9 + sin(gio * 0.9) * 1.3, ny = (n.kieu === 'lan' ? 2.5 : 3.7) + sin(gio * 1.4) * 0.6; if (gan) { nx = lerp(nx, dau.x, 0.75); } const [dx] = dich(nhi, nx, ny, dt, 2.2, 0.15); nhi.update(dt, camera, { h: dx > 0 ? PI / 2 : -PI / 2, toc: 1.4 });
      n.goc += dt * 0.95; const tx = P.x + cos(n.goc) * 3.1, ty = clamp(P.y + sin(n.goc) * 1.5, 1.4, 6.6), [sx] = dich(duoi, tx, ty, dt, n.b === 'toi' ? 1.5 : 1.9, -0.35); duoi.update(dt, camera, { h: abs(sx) > 0.15 ? (sx > 0 ? PI / 2 : -PI / 2) : duoi.h, toc: 1.1 }); }
    if (n.b === 'toi' && n.t > 1.8 && !Tieng.ban) { n.b = 'chon'; n.tb = 0; viec(LOI.chon); doiNut(); }
    else if (n.b === 'chon') { if (n.tb > (tu ? 2.6 : 16) && !(tu && Tieng.ban)) chon(lan1 % 2 ? 'lan' : 'cau'); }
    else if (n.b === 'cau') { // em lái tàu sang trái, phải
      const lech = P.x - dau.x; let vx = dk.x; if (cham) vx = clamp((cham.x - dau.x) * 1.4, -1, 1); if (tu || n.tb > 16) vx = clamp(lech * 1.3, -1, 1); n.v.x = damp(n.v.x, vx * 4.6, 4, dt); tau.pos.x = clamp(tau.pos.x + n.v.x * dt, cx - 2, cx + 7.5);
      const thang = abs(lech) < (sauDay < 7.4 ? 1.5 : 0.8); sauDay = clamp(sauDay + (thang && n.tb > 1 ? -4.2 : 3) * dt, P.y, NGHI); if (thang && sauDay < TOP && !n.tom) { n.tom = 1; for (let i = 0; i < 6; i++) bot(dau.x + (i - 3) * 0.2, TOP - 0.4); keu.bot(); } if (!thang) n.tom = 0;
      if (abs(lech) < 0.75 && sauDay - P.y < 0.35) { n.b = 'keo'; n.tb = 0; keu.dung(); nhi.vui(); viec(''); noi('nhi', LOI.bam, false); } }
    else if (n.b === 'keo') { sauDay = min(TOP + 1.7, sauDay + 3.6 * dt); P.set(damp(P.x, dau.x, 9, dt), sauDay - 0.05, 0.3); nhi.update(dt, camera, { h: PI / 2, toc: 0.8 }); if (sauDay > TOP + 1.6) len(); }
    else if (n.b === 'mac') { n.p.copy(noiTau); n.p.z += 0.2; chu.visible = false; lan.visible = true; datLan(n.p, dt); lat.scale.x = n.tb < 0.7 ? cos((n.tb / 0.7) * 2 * PI) || 0.05 : 1; if (n.tb > 1) { n.b = 'nhay'; n.tb = 0; n.tu = n.p.clone(); } }
    else if (n.b === 'nhay') { const e = min(1, n.tb / 1), x1 = clamp(n.tu.x - 1.4, cx - 3.4, cx + 3.4); n.p.set(lerp(n.tu.x, x1, e), lerp(n.tu.y, 7.2, e) + sin(e * PI) * 1.5, lerp(n.tu.z, 0.35, e)); datLan(n.p, dt, 3 * e); if (e >= 1) { n.b = 'boi'; n.tb = 0; keu.cham(); for (let i = 0; i < 9; i++) bot(n.p.x + (i - 4) * 0.22, 8.2 - abs(i - 4) * 0.12, 0.3); } }
    else if (n.b === 'boi') { // em lái chú bơi tới Cá Nhí
      const qx = P.x - n.p.x, qy = P.y - (n.p.y + 0.8), d = hypot(qx, qy); let vx = dk.x, vy = dk.y; if (cham) { const ax = cham.x - n.p.x, ay = cham.y - (n.p.y + 0.8), l = max(1, hypot(ax, ay)); vx = ax / l; vy = ay / l; } if (tu || n.tb > 16) { vx = qx / max(1, d); vy = qy / max(1, d); }
      n.v.x = damp(n.v.x, vx * 4.2, 4, dt); n.v.y = damp(n.v.y, vy * 3.8, 4, dt); n.p.x = clamp(n.p.x + n.v.x * dt, cx - 5, cx + 5); n.p.y = clamp(n.p.y + n.v.y * dt, 0.2, 7.2); datLan(n.p, dt, n.v.x, n.v.y); if (Math.random() < dt * 5) bot(n.p.x - 0.1, n.p.y + 1.9, 0.4);
      const dm = hypot(duoi.pos.x - n.p.x, duoi.pos.y - n.p.y - 0.8); if (dm < 1.8) { n.goc += dt * 2.6; if (!(n.phi > 0)) { n.phi = 1.2; keu.bot(); for (let i = 0; i < 8; i++) bot(n.p.x + Math.random() - 0.5, n.p.y + 1.2, 0.5); } } n.phi = (n.phi || 0) - dt;
      if (d < 1.15) { n.b = 'dua'; n.tb = 0; keu.dung(); nhi.vui(); viec(''); noi('nhi', LOI.om, false); } }
    else if (n.b === 'dua') { const tx = noiTau.x - 1, dx = tx - n.p.x; n.p.x += clamp(dx * 1.6, -3.6, 3.6) * dt; n.p.y = min(8.1, n.p.y + 3 * dt); datLan(n.p, dt, dx > 0.3 ? 2 : dx < -0.3 ? -2 : 0, 2); P.set(n.p.x + 0.75, n.p.y + 0.75, 0.55); nhi.update(dt, camera, { h: -PI / 2, toc: 0.8 }); if (n.p.y >= 8 && abs(dx) < 0.6) len(); }
    else if (n.b === 've') { const e = min(1, n.tb / 0.8), g = tau.diem(1420, 845, V3()); if (n.tb < 2.6) { P.set(lerp(n.tu.x, g.x, e), lerp(n.tu.y, g.y + 0.35, e) + sin(e * PI) * 0.9, lerp(n.tu.z, g.z + 0.3, e)); nhi.update(dt, camera, { h: -PI / 2, toc: 1 }); } else if (!n.xuong) { n.xuong = 1; keu.cham(); } if (n.xuong) { dich(nhi, rua.pos.x + 1.4, rua.pos.y + 0.8, dt, 3, -0.3); nhi.update(dt, camera, { h: -PI / 2, toc: 1 }); }
      if (lan.visible) { n.p.lerpVectors(n.lanTu, noiTau, e); n.p.y += sin(e * PI) * 0.8; datLan(n.p, dt); if (e >= 1 && n.tb > 1.1) { lan.visible = false; chu.visible = true; } }
      const [hx, hy] = n.nha ? [map.pos.x, map.pos.y] : [cx + 15, 4.6], dxa = hx - duoi.pos.x; if (n.tb > 2.2) { duoi.pos.x += clamp(dxa * 2, -7, 7) * dt; duoi.pos.y = damp(duoi.pos.y, hy, 2, dt); } duoi.update(dt, camera, { h: n.nha && abs(dxa) < 0.4 ? -PI / 2 : n.tb > 2.2 ? (dxa > 0 ? PI / 2 : -PI / 2) : duoi.h, toc: n.tb > 2.2 ? 1.2 : 0.3 });
      if (n.tb > 4.4 && !Tieng.ban && abs(hx - duoi.pos.x) < 0.5) ketThuc(); }
    if (n && ['keo', 'dua'].includes(n.b)) { dich(duoi, P.x + 2.6, 3.4, dt, 1.2, -0.35); duoi.update(dt, camera, { h: -PI / 2, toc: 0.5 }); }
    ong.visible = lan.visible && !!n && n.b !== 'mac'; if (ong.visible) noiHai(ong, tau.diem(1300, 850, V3()).setZ(tau.pos.z + 0.1), V3(n.p.x + 0.3, n.p.y + 1.2, n.p.z - 0.05));
  }
  function len() { n.b = 've'; n.tb = 0; n.tu = nhi.pos.clone(); n.lanTu = n.p.clone(); rua.vui(); keu.dung(); noi('duoi', LOI.dua, false); noi('chu', n.kieu === 'cau' ? LOI.xongCau : LOI.xongLan); }

  /* ── Gọi thuyền: vớt giúp tia nắng khó lấy ── */
  function goi() { const t = N.tiaGan(); if (!t || n || vot) return; vot = { t, b: 0 }; bao('Thuyền tới đây! Chú thả vòng phao vớt nắng cho Rùa.'); }
  function huyVot() { vot = null; }
  /** Vị trí tàu: neo đợi ở từng vùng, chỉ rời neo khi có việc. */
  function buocTau(dt, neo) {
    const lechCan = dau.x - tau.pos.x; let tx = neo; if (vot) { if (vot.t.lay && !vot.b) vot = null; else tx = vot.t.x - lechCan; } if (n && n.b !== 've') tx = tau.pos.x; if (abs(tx - tau.pos.x) > 34) tau.pos.x = tx + (tx > tau.pos.x ? -20 : 20); if (!(n && n.b === 'cau')) tau.pos.x += clamp((tx - tau.pos.x) * 1.5, -8, 8) * dt;
    if (vot) { const t = vot.t; if (!vot.b) { if (abs(dau.x - t.x) < 0.35) sauDay = max(t.g.position.y, sauDay - 5 * dt); if (abs(sauDay - t.g.position.y) < 0.25 && abs(dau.x - t.x) < 0.6) { vot.b = 1; N.layTia(t); } } else if ((sauDay += 6 * dt) >= NGHI) { sauDay = NGHI; vot = null; } }
    else if (!n || !['cau', 'keo'].includes(n.b)) sauDay = damp(sauDay, NGHI, 4, dt);
  }
  /** Vẽ cần, dây, phao; gọi sau khi tàu đã cập nhật. */
  function veCan() { can.visible = day.visible = phao.visible = !lan.visible; tau.diem(1322, 800, tay); tau.diem(1145, 655, dau); tay.z += 0.06; dau.z += 0.06; noiHai(can, tay, dau); const truoc = sauDay < TOP + 0.4, z = truoc ? 0.35 : tau.pos.z + 0.1; phao.position.set(dau.x + sin(N.gio() * 1.3) * 0.06, sauDay, z); phao.rotation.y = atan2(camera.position.x - dau.x, camera.position.z - z); noiHai(day, dau, phao.position.clone().setY(sauDay + 0.52)); }
  return { batDau, goi, buoc, buocTau, veCan, ketThuc, chon, hen: () => (cho = 5), huy: () => { cho = 0; huyVot(); ketThuc(); sauDay = NGHI; }, get dang() { return n; }, get cho() { return cho > 0; }, get vot() { return vot; }, duoi, lan, tam: () => ({ b: n && n.b, dau: dau.x, sauDay }) };
};
