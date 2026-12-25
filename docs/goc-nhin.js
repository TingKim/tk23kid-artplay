/* goc-nhin.js – sáu góc nhìn chung của mọi trò TK23KID, theo trò Cuốn sách nổi. Tên và thứ tự giữ nguyên. © TK23KID – TingKim
   Trò dùng máy quay CameraRig thì nạp tệp này sau tk-animator.js:
     const gn = TKGocNhin({ TK, camera, world, nguoi: () => ({ m, a }), select, bao, goc: { ngang: {...} }, them: { toan: {...} } }), rig = gn.rig;
     gn.update(dt, tieu, { dao, ep, dan, khongMat });   // mỗi khung, thay cho rig.update
     gn.canh('toan'); ... gn.canh(null);                // cảnh kể chuyện, xong thì trả về góc em đã chọn
   goc: chỉnh khoảng cách từng góc cho vừa sân. gioiMat: sân nông thì mắt không quay hẳn ra phía không có cảnh, muốn lùi thì bấm xuống. bam: 1 = máy bám sát nhân vật, 0 = bám điểm ngắm (tieu) của trò. */
(function () {
'use strict';
const PI2 = Math.PI * 2;
window.TKGocNhin = function ({ TK, camera, world, nguoi, select, dom, bao = () => {}, goc = {}, them = {}, gioi = 0.95, gioiMat = PI2, sauYaw = null, khoa = () => false }) {
  const PI = Math.PI, { wrap, clamp, damp, lerp } = TK.util, { sin, cos, abs, min, hypot, exp } = Math;
  const GOC = {
    ngang: { ten: 'Cảnh ngang', d: 4.6, p: 14, y: 0.9, s: 0, fov: 38, k: 6, yaw: 0, bam: 0 },
    sau: { ten: 'Theo sau', d: 3.4, p: 17, y: 0.8, s: 0, fov: 44, k: 5, bam: 1 },
    can: { ten: 'Cận cảnh', d: 2.7, p: 8, y: 0.62, s: 0, fov: 38, k: 6, yaw: -0.42, bam: 1 },
    tren: { ten: 'Từ trên', d: 6, p: 57, y: 0.35, s: 0, fov: 38, k: 6, yaw: 0, bam: 0 },
    mat: { ten: 'Mắt của bạn', d: 0, p: 1, y: 0.86, s: 0, fov: 58, k: 16, bam: 1, first: true },
    dao: { ten: 'Tự đổi góc' },
  }, KHOA = Object.keys(GOC);
  for (const k in TK.VIEWS) delete TK.VIEWS[k]; for (const k of KHOA) if (k !== 'dao') TK.VIEWS[k] = Object.assign(GOC[k], goc[k]); Object.assign(TK.VIEWS, them);
  const rig = new TK.CameraRig({ camera, world, view: 'ngang', yaw: 0 }), T = { pos: new THREE.Vector3(), height: 1, heading: PI, speed: 0, walk: 1, run: 2, grounded: true }, GIOISAU = 1.25;
  let chon = 'ngang', canh = null, cho = 0, quay = 0, w = 0, dangDan = false;
  const V = () => TK.VIEWS[rig.view], kep = (y) => (V().first ? (gioiMat < PI ? clamp(wrap(y), -gioiMat, gioiMat) : wrap(y)) : rig.view === 'sau' ? clamp(wrap(y), -1.45, 1.45) : clamp(wrap(y), (V().yaw || 0) - gioi, (V().yaw || 0) + gioi));
  /** Theo sau: máy ở sau lưng, nhưng không vòng ra sau phông, vì phía đó sân khấu giấy không có gì. null = đang đi về phía máy, giữ nguyên hướng. */
  const huongSau = (m) => { if (sauYaw) return sauYaw(m); const y = wrap(m.heading + PI); return abs(y) > 2.3 ? null : clamp(y, -GIOISAU, GIOISAU); };
  function sang(k) { if (rig.view === k) return; const cu = rig.view, { m } = nguoi(); rig.setView(k); rig.hold = 0; if (k === 'mat') rig.goalYaw = wrap(m.heading + PI); else if (k === 'sau') rig.goalYaw = huongSau(m) ?? clamp(cu === 'mat' ? 0 : wrap(rig.yaw), -GIOISAU, GIOISAU); else if (V().yaw === undefined) rig.goalYaw = 0; }
  const goc0 = rig.toWorld.bind(rig); rig.toWorld = (x, y) => { if (rig.view !== 'mat') { quay = 0; return goc0(x, y); } quay = x; return goc0(0, y); }; // mắt của bạn: trái, phải để quay; lên để đi
  rig.drag = (dx, dy) => { if (canh || khoa()) return; const v = V(), p0 = (v.p * PI) / 180, y0 = rig.goalYaw; rig.goalYaw = kep(y0 + (v.first ? dx * 0.005 : -dx * 0.0052)); rig.yaw = wrap(rig.yaw + wrap(rig.goalYaw - y0)); rig.pitchUser = v.first ? clamp(rig.pitchUser + dy * 0.003, -0.5, 0.5) : clamp(rig.pitchUser + dy * 0.004, 0.04 - p0, 1.3 - p0); rig.hold = 1.6; };
  rig.wheel = (dy) => { if (!canh) rig.zoom = clamp(rig.zoom * exp(dy * 0.001), 0.6, 1.6); };
  function doi(k, noi = true) {
    if (!GOC[k]) return; chon = k; cho = 0; if (select) select.value = k;
    if (noi) bao(k === 'mat' ? 'Đang nhìn bằng mắt của bạn: trái, phải để quay; lên để đi.' : k === 'dao' ? 'Máy quay tự đổi góc theo từng đoạn.' : `Góc nhìn: ${GOC[k].ten}. Kéo màn hình để xoay thêm.`, 3000);
  }
  /** dao: góc hợp với đoạn đang chơi (cho Tự đổi góc). ep: đoạn này buộc dùng góc ấy. khongMat: đoạn này không nhìn bằng mắt được.
      dan: nhân vật đang được dẫn đi (Tự chơi, chạm để đi) nên mắt quay theo hướng đi. yen: đứng yên làm việc khác, phím không quay mắt. */
  function update(dt, tieu, { dao = 'ngang', ep = null, dan = false, yen = false, khongMat = false } = {}) {
    dangDan = dan;
    const { m, a } = nguoi(); TK.VIEWS.mat.fov = camera.aspect < 1 ? 74 : 58; cho -= dt; let k = canh || ep;
    if (!k && chon === 'dao') { k = GOC[rig.view] && rig.view !== 'mat' ? rig.view : 'ngang'; if (dao !== k && cho < 0) { k = dao; cho = 2.2; } }
    if (!k) k = chon === 'mat' && khongMat ? 'sau' : chon; sang(k);
    if (rig.view === 'mat') rig.goalYaw = kep(yen ? rig.goalYaw : dan ? rig.goalYaw + wrap(m.heading + PI - rig.goalYaw) * min(1, dt * 4) : rig.goalYaw - quay * 2.1 * dt);
    else { if (rig.view === 'sau' && rig.hold < 0 && (m.speed > 0.4 || sauYaw)) { const y = huongSau(m); if (y !== null) rig.goalYaw += wrap(y - rig.goalYaw) * (1 - exp(-1.1 * dt)); } rig.goalYaw = kep(rig.goalYaw); }
    w = damp(w, V().bam ? 1 : 0, 6, dt); if (abs(w - (V().bam ? 1 : 0)) < 0.002) w = V().bam ? 1 : 0; T.pos.lerpVectors(tieu.pos, m.pos, w); T.height = lerp(tieu.height, m.height, w); T.grounded = w > 0.5 ? m.grounded : true; rig.update(dt, T, null);
    if (rig.view !== 'mat' && camera.position.z < 0.5) camera.position.z = 0.5;
    if (a) { const H = m.height; a.root.visible = hypot(camera.position.x - m.pos.x, camera.position.y - m.pos.y - H * 0.7, camera.position.z - m.pos.z) > H * (rig.view === 'mat' ? 0.6 : 0.4); }
  }
  if (select) { select.innerHTML = KHOA.map((k) => `<option value="${k}">${GOC[k].ten}</option>`).join(''); select.onchange = () => { doi(select.value); select.blur(); if (dom) dom.focus({ preventScroll: true }); }; }
  addEventListener('keydown', (e) => { if (e.code !== 'KeyC' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || khoa() || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('dialog[open]')) return; doi(KHOA[(KHOA.indexOf(chon) + 1) % KHOA.length]); });
  /** Hướng nhân vật đang nhắm tới trên sân: mắt thì theo hướng nhìn, còn lại theo hướng người. */
  const nham = () => { const h = rig.view === 'mat' && !dangDan ? rig.yaw + PI : nguoi().m.heading; return { x: sin(h), z: cos(h) }; };
  return { rig, doi, update, sang, nham, GOC, canh: (k) => { canh = k; }, get chon() { return chon; }, get dangCanh() { return canh; }, get xoay() { return rig.view === 'mat' || abs(rig.yaw) > 0.7; } };
};
})();
