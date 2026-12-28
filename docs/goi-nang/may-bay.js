/* may-bay.js – việc của chiếc máy bay: bay trước báo tin em sắp gặp bạn nào, cần nhìn điều gì; cuối trò thì em lái máy bay
   đẩy mây ra khỏi mặt trời để mặt trời thành điểm nhấn của bức tranh. Máy bay và mây giữ nguyên nét vẽ trong tranh. © TK23KID – TingKim */
window.MayBay = function (N) {
  'use strict';
  const { THREE, TK, bay, manh, J, vl, troi, NANG, scene, camera, rig, keu, noi, viec, Tieng, giam } = N, { clamp, lerp, damp } = TK.util, { sin, abs, min, max, hypot, tan, PI } = Math, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), LOI = window.LOI.bay;
  const ZB = -8.8, ZM = -10.5, XA = 60;
  /* ba đám mây che mặt trời; ox, oy: lệch so với mặt trời lúc che */
  const DAM = [['may1', -1.0, 0.75, -1], ['may2', 1.15, 0.3, 1], ['may0', 0, -0.95, 1]].map(([k, ox, oy, ben], i) => { const [, , w, h, x, y] = J[k], m = manh(k, x + w / 2, y + h / 2, 1 / 52); m.material = vl; m.visible = false; m.position.z = ZM + i * 0.12; troi.add(m); return { m, ox, oy, ben, x: 0, y: 0, vx: 0, vy: 0, xong: false }; });
  /* nét gió sau đuôi máy bay */
  const GIO = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.58, 14, 1, 0.5, 1.9), new THREE.MeshBasicMaterial({ color: '#7f88cf', transparent: true, opacity: 0, toneMapped: false, fog: false, side: THREE.DoubleSide, depthWrite: false })); m.t = 9; m.visible = false; scene.add(m); return m; }); let ig = 0, tg = 0;
  const thoi = (x, y, z, k) => { const m = GIO[ig++ % 10]; m.position.set(x, y, z); m.k = k; m.t = 0; m.visible = true; m.rotation.z = k > 0 ? 0.4 : PI + 0.4 - 1.9; };
  let n = null, d = null, h = PI / 2, giua = 0; const v = V3(), dich = V3();
  const nua = (z) => (camera.position.z - z) * tan((camera.fov * PI) / 360) * camera.aspect, hep = () => clamp(camera.aspect / 1.6, 0.42, 1), cat = () => { bay.pos.set(-XA, 13.2, -6); bay.root.scale.setScalar(1); };

  /** Bay ngang trời báo tin về vùng i. */
  function dan(i) { if (n || !LOI.dan[i]) return; d = { t: 0, x: rig.focus.x }; keu.bay(); noi('bay', LOI.dan[i]); }

  /** Mây kéo tới che mặt trời; dẹp xong thì gọi xong(). */
  function batDau(xong) { d = null; n = { b: 'vao', t: 0, tb: 0, xong, dem: 0 }; v.set(0, 0, 0); DAM.forEach((c) => { c.xong = false; c.vx = c.vy = 0; c.x = c.ox + c.ben * 26; c.y = c.oy; c.m.visible = true; c.m.scale.setScalar(1); }); bay.root.scale.setScalar(0.66 * max(0.62, hep())); bay.pos.set(camera.position.x + nua(ZB) + 6, 13, ZB); h = -PI / 2; noi('chu', LOI.nho, false); noi('bay', LOI.nhan); }
  function huy() { n = d = null; DAM.forEach((c) => (c.m.visible = false)); NANG.scale.setScalar(1); cat(); }

  /** dk: {x, y} em lái; tu: máy tự lái. */
  function buoc(dt, dk, tu) {
    for (const m of GIO) { if (!m.visible) continue; m.t += dt; m.position.x -= m.k * dt * 1.5; m.scale.setScalar(0.7 + m.t * 0.9); m.material.opacity = max(0, 0.75 - m.t); if (m.t > 0.75) m.visible = false; }
    giua = damp(giua, n ? (camera.aspect < 1 ? 1 : 0.15) : 0, 1.6, dt); // lúc dẹp mây, mặt trời dời vào giữa cho máy bay có chỗ vòng hai bên
    if (d) { d.t += dt; d.x = damp(d.x, rig.focus.x, 3, dt); const W = nua(-6) + 6, dai = 7.5; bay.pos.set(d.x + lerp(-W, W, d.t / dai), 12.7 + sin(d.t * 1.6) * 0.25, -6); bay.root.scale.setScalar(max(0.62, hep())); bay.update(dt, camera, { h: PI / 2, toc: 0, ngoc: sin(d.t * 1.6) * 0.05 }); if (d.t > dai) { d = null; cat(); } return; }
    if (!n) return; n.t += dt; n.tb += dt; const S = NANG.position, P = bay.pos, k = bay.root.scale.x, W = nua(ZB), cx = camera.position.x;
    // máy bay
    let tx = 0, ty = 0; if (n.b === 'vao') { dich.set(min(cx + W - 3 * k, S.x + 8), S.y + 0.4, 0); tx = clamp((dich.x - P.x) * 0.5, -1, 1); ty = clamp(dich.y - P.y, -1, 1); }
    else if (n.b === 'dep') { tx = dk.x; ty = dk.y; if (abs(tx) + abs(ty) > 0.05) n.cham = null; if (tu) n.cham = tuLai(P, S, k); if (n.cham) { const ax = n.cham.x - P.x, ay = n.cham.y - P.y, l = hypot(ax, ay); if (l < 0.3 && !tu) n.cham = null; else { const q = min(1, l / 1.2) / max(l, 0.01); tx = ax * q; ty = ay * q; } } }
    else { tx = -1; ty = 0.15; }
    v.x = damp(v.x, tx * 8.5, 3.4, dt); v.y = damp(v.y, ty * 5.5, 3.4, dt); P.x += v.x * dt; P.y += v.y * dt; P.z = ZB; if (n.b === 'dep') { P.x = clamp(P.x, cx - W + 1.5 * k, cx + W - 1.5 * k); P.y = clamp(P.y, S.y - 3.2, S.y + 3.6); }
    if (abs(v.x) > 0.6) h = v.x > 0 ? PI / 2 : -PI / 2; bay.update(dt, camera, { h, toc: 0, ngoc: clamp(v.y * 0.05, -0.3, 0.3) + sin(n.t * 2) * 0.03 }); tg -= dt; if (hypot(v.x, v.y) > 3 && tg < 0 && !giam) { tg = 0.16; thoi(P.x - Math.sign(v.x) * 3.2 * k, P.y + sin(n.t * 9) * 0.8 * k, ZB + 0.1, Math.sign(v.x)); }
    // mây
    for (const c of DAM) {
      if (n.b === 'vao') { c.x = damp(c.x, c.ox, 1.7, dt); c.y = c.oy; }
      else if (!c.xong) {
        const ax = S.x + c.x - P.x, ay = S.y + c.y - P.y, e = hypot(ax / (3.3 * k + 1.1), ay / (1.7 * k + 0.7)); if (e < 1 && hypot(v.x, v.y) > 0.8) { let qx = ax + v.x * 0.6, qy = ay * 0.7 + v.y * 0.4; const l = max(0.1, hypot(qx, qy)); c.vx += (qx / l) * 8.5 * dt; c.vy += (qy / l) * 8 * dt; if (!(c.keu > 0)) { c.keu = 0.7; keu.bot(); } } c.keu = (c.keu || 0) - dt;
        if (n.tb > 24) c.vx += (c.x >= 0 ? 1 : -1) * 2.2 * dt; // em nhỏ đẩy mãi chưa xong thì gió giúp một tay
        const g = Math.exp(-1.5 * dt); c.vx *= g; c.vy *= g; c.x += c.vx * dt; c.y = clamp(c.y + c.vy * dt, -3, 4.2);
        if (hypot(c.x / 4.3, c.y / 3.9) > 1) { c.xong = true; c.ra = c.x >= 0 ? 1 : -1; n.dem++; keu.nang(n.dem * 2); if (n.dem < 3) noi('bay', LOI.day[n.dem - 1], false); }
      } else c.x += c.ra * 5 * dt;
      c.m.position.x = S.x + c.x; c.m.position.y = S.y + c.y + sin(n.t * 1.1 + c.ox) * 0.08; if (abs(c.x) > 32 && c.xong) c.m.visible = false;
    }
    const sang = n.b === 'xong' ? min(1, n.tb / 0.8) : 0; NANG.scale.setScalar(1 + sang * 0.22 + (sang ? sin(n.tb * 5) * 0.03 * !giam : 0));
    if (n.b === 'vao' && n.t > 3 && !Tieng.ban) { n.b = 'dep'; n.tb = 0; viec(LOI.viec); }
    else if (n.b === 'dep' && n.dem >= 3) { n.b = 'xong'; n.tb = 0; viec(''); keu.dung(); noi('bay', LOI.xong, false); }
    else if (n.b === 'xong' && n.tb > 2.5 && !Tieng.ban) { const f = n.xong; n = null; DAM.forEach((c) => (c.m.visible = false)); cat(); f(); }
  }
  /** Tự chơi: vòng ra phía trong đám mây rồi đẩy nó ra ngoài. */
  function tuLai(P, S, k) { let c = n.nham; if (!c || c.xong) { c = n.nham = DAM.filter((q) => !q.xong).sort((a, b) => abs(b.x) - abs(a.x))[0]; if (!c) return null; if (abs(c.x) > 0.4) c.ben = Math.sign(c.x); n.vong = true; } const X = S.x + c.x, Y = S.y + c.y, trong = (X - P.x) * c.ben; if (trong > 2.4 * k + 1) n.vong = false; else if (trong < -0.5) n.vong = true; return n.vong ? { x: X - c.ben * (3.4 * k + 2), y: P.y > Y + 1.4 && trong < 0 ? P.y : trong < 0 ? Y + 3.5 : Y } : { x: X + c.ben * 6, y: Y }; }
  /** Em chạm vào trời: máy bay bay tới đó. */
  const _p = new THREE.Plane(V3(0, 0, 1), -ZB); function cham(tia) { const p = V3(); if (n && n.b === 'dep' && tia.intersectPlane(_p, p)) n.cham = { x: p.x, y: p.y }; }
  return { dan, batDau, buoc, huy, cham, get dang() { return n; }, get giua() { return giua; }, get dangDan() { return d; }, DAM, tam: () => (n ? n.b + n.dem : d ? 'dan' : '') };
};
