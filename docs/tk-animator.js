/*! tk-animator.js 1.0 – nhân vật động 2.5D/3D cho web dạy học TK23KID.
 *  Dùng: const TK = TKAnimator(THREE);   (THREE bản 0.150 trở lên, module hay UMD đều được)
 *  Quy ước: 1 đơn vị = 1 mét · Y hướng lên · heading 0 nhìn về +Z · tăng dần = quay sang +X.
 */
(function (root, factory) {
  root.TKAnimator = factory();
  if (typeof module === 'object' && module.exports) module.exports = root.TKAnimator;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  return function TKAnimator(THREE) {
    const PI = Math.PI, TAU = PI * 2, { sin, cos, abs, min, max, sqrt, hypot, atan2, acos, exp, floor, round, sign } = Math;

    /* ───────── 1. TOÁN CHO CHUYỂN ĐỘNG ───────── */
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const lerp = (a, b, t) => a + (b - a) * t;
    const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const frac = (v) => v - floor(v);
    const wrap = (a) => { a = (a + PI) % TAU; return (a < 0 ? a + TAU : a) - PI; };
    // Làm mượt không phụ thuộc tốc độ khung hình (máy yếu 20fps và máy mạnh 120fps cho cùng kết quả)
    const damp = (cur, to, k, dt) => to + (cur - to) * exp(-k * dt);
    const dampAngle = (cur, to, k, dt) => wrap(cur + wrap(to - cur) * (1 - exp(-k * dt)));
    const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

    /** Lò xo: tạo chuyển động thứ cấp (đuôi, tóc, mũ, co giãn khi đáp đất). f = nhịp/giây, z = độ tắt (<1 thì nảy). */
    class Spring {
      constructor(f = 3, z = 0.45, x = 0) { this.f = f; this.z = z; this.x = x; this.v = 0; }
      step(target, dt) {
        const w = TAU * this.f; let n = max(1, Math.ceil(dt * 240)); const h = dt / n;
        while (n--) { this.v += (w * w * (target - this.x) - 2 * this.z * w * this.v) * h; this.x += this.v * h; }
        return this.x;
      }
      kick(v) { this.v += v; }
    }

    /* ───────── 2. HƯỚNG NHÌN SO VỚI MÁY QUAY ───────── */
    // 0 trước · 1 trước-phải · 2 phải · 3 sau-phải · 4 sau · 5 sau-trái · 6 trái · 7 trước-trái
    // "phải" = nhân vật đang quay về phía bên PHẢI MÀN HÌNH.
    const DIRS = ['truoc', 'truoc-phai', 'phai', 'sau-phai', 'sau', 'sau-trai', 'trai', 'truoc-trai'];
    const viewAngle = (heading, pos, cam) => wrap(heading - atan2(cam.x - pos.x, cam.z - pos.z));
    /** Chọn 1 trong 8 hướng, có "độ lì" để không nhấp nháy khi góc nằm sát ranh giới. */
    function viewDir(rel, prev = -1, stick = 0.12) {
      if (prev >= 0 && abs(wrap(rel - prev * PI / 4)) < PI / 8 + stick) return prev;
      return ((round(rel / (PI / 4)) % 8) + 8) % 8;
    }
    /** Có hàng nào trong tấm ảnh thì dùng hàng đó; thiếu thì lật gương; vẫn thiếu thì lấy hướng gần nhất. */
    function pickRow(rows, dir) {
      let best = null;
      rows.forEach((name, row) => {
        const d = DIRS.indexOf(name); if (d < 0) throw new Error('Hướng không hợp lệ: ' + name);
        for (const [dd, flip] of [[d, false], [(8 - d) % 8, true]]) {
          let gap = abs(dd - dir); gap = min(gap, 8 - gap);
          const cost = gap * 10 + (flip ? 1 : 0);
          if (!best || cost < best.cost) best = { row, flip, cost };
        }
      });
      return best;
    }

    /* ───────── 3. THẾ GIỚI: MẶT ĐẤT + VẬT CẢN ───────── */
    class World {
      /** ground: hàm (x,z)=>y  HOẶC  mảng Mesh để dò tia. colliders: {x,z,r} hoặc {x,z,w,d}. bounds: bán kính hoặc {x,z,w,d}. */
      constructor({ ground = () => 0, colliders = [], bounds = null, occluders = [] } = {}) {
        Object.assign(this, { ground, colliders, bounds, occluders });
        this._ray = new THREE.Raycaster(); this._o = new THREE.Vector3(); this._d = new THREE.Vector3(0, -1, 0);
      }
      groundAt(x, z, fromY = 0, step = 0.5) {
        if (typeof this.ground === 'function') return this.ground(x, z);
        this._ray.set(this._o.set(x, fromY + step, z), this._d); this._ray.far = Infinity;
        const hit = this._ray.intersectObjects(this.ground, true)[0];
        return hit ? hit.point.y : -Infinity;
      }
      /** Độ cao lúc đặt nhân vật; nhân vật đặt ngoài mặt đất thì báo lỗi ngay thay vì rơi mãi. */
      spawnY(x, z) { const y = this.groundAt(x, z, 1e3, 0); if (!Number.isFinite(y)) throw new Error(`Không có mặt đất tại (${x}, ${z}). Kiểm tra World.ground.`); return y; }
      resolve(p, r) {
        for (const c of this.colliders) {
          if (c.off) continue;
          if (c.r !== undefined) {
            const dx = p.x - c.x, dz = p.z - c.z, d = hypot(dx, dz), m = c.r + r;
            if (d < m) { const k = d > 1e-5 ? m / d : 0; p.x = c.x + (k ? dx * k : m); p.z = c.z + dz * k; }
          } else {
            const hx = c.w / 2, hz = c.d / 2, dx = p.x - c.x, dz = p.z - c.z;
            const nx = clamp(dx, -hx, hx), nz = clamp(dz, -hz, hz), ox = dx - nx, oz = dz - nz, d = hypot(ox, oz);
            if (d === 0) { // lọt vào trong hộp: đẩy ra cạnh gần nhất
              if (hx - abs(dx) < hz - abs(dz)) p.x = c.x + (sign(dx) || 1) * (hx + r); else p.z = c.z + (sign(dz) || 1) * (hz + r);
            } else if (d < r) { p.x += ox / d * (r - d); p.z += oz / d * (r - d); }
          }
        }
        const b = this.bounds;
        if (typeof b === 'number') { const d = hypot(p.x, p.z), m = b - r; if (d > m) { p.x *= m / d; p.z *= m / d; } }
        else if (b) { p.x = clamp(p.x, b.x - b.w / 2 + r, b.x + b.w / 2 - r); p.z = clamp(p.z, b.z - b.d / 2 + r, b.z + b.d / 2 - r); }
      }
    }

    /* ───────── 4. ĐỘNG CƠ DI CHUYỂN (không biết gì về hình ảnh) ───────── */
    class Motor {
      constructor({ world, x = 0, z = 0, heading = 0, height = 1.4, radius, walk, run, jump, accel = 11, brake = 14, turn = 11, step } = {}) {
        this.world = world; this.height = height;
        this.radius = radius ?? height * 0.22; this.walk = walk ?? height * 0.82; this.run = run ?? height * 2.3;
        this.jumpSpeed = jump ?? sqrt(2 * 22 * height * 0.62); this.gravity = 22;
        this.accel = accel; this.brake = brake; this.turn = turn; this.step = step ?? height * 0.32;
        this.pos = new THREE.Vector3(x, 0, z); this.pos.y = world.spawnY(x, z);
        this.vel = new THREE.Vector3(); this.heading = wrap(heading); this.speed = 0; this.vy = 0;
        this.grounded = true; this.airTime = 0; this.turnRate = 0; this.fwdAccel = 0; this.travelled = 0;
        this.landed = 0; this.jumped = false; this._buf = 0; this._coy = 0; this.faceTo = null;
      }
      teleport(x, z, heading = this.heading) { this.pos.set(x, this.world.spawnY(x, z), z); this.vel.set(0, 0, 0); this.vy = 0; this.speed = 0; this.heading = wrap(heading); this.grounded = true; }
      /** intent = { x, z: hướng trong THẾ GIỚI (dài 0..1), run, jump, face?: góc muốn nhìn (đi ngang/lùi mà vẫn nhìn bảng) } */
      update(dt, intent = {}) {
        dt = min(dt, 0.1); this.landed = 0; this.jumped = false;
        const h0 = this.heading, s0 = this.speed, n = max(1, Math.ceil(dt * 120)), h = dt / n;
        let ix = intent.x || 0, iz = intent.z || 0; const m = hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
        const top = intent.run ? this.run : this.walk;
        this._buf = intent.jump ? 0.14 : this._buf;          // bấm nhảy sớm một chút vẫn nhận
        for (let i = 0; i < n; i++) {
          const k = (m > 0.01 ? this.accel : this.brake) * (this.grounded ? 1 : 0.25);
          this.vel.x = damp(this.vel.x, ix * top, k, h); this.vel.z = damp(this.vel.z, iz * top, k, h);
          if (m <= 0.01 && hypot(this.vel.x, this.vel.z) < 0.02) this.vel.set(0, 0, 0);
          const ox = this.pos.x, oz = this.pos.z, p = this.pos;
          p.x += this.vel.x * h; p.z += this.vel.z * h; this.world.resolve(p, this.radius);
          let g = this.world.groundAt(p.x, p.z, p.y, this.step);
          if (g - p.y > this.step || g === -Infinity) { // bậc quá cao hoặc hụt mép: thử trượt theo từng trục
            const tx = p.x, tz = p.z; let ok = false;
            for (const [a, b] of [[tx, oz], [ox, tz]]) { const gg = this.world.groundAt(a, b, p.y, this.step); if (gg !== -Infinity && gg - p.y <= this.step) { p.x = a; p.z = b; g = gg; ok = true; break; } }
            if (!ok) { p.x = ox; p.z = oz; g = this.world.groundAt(ox, oz, p.y, this.step); }
          }
          // vận tốc THẬT sau va chạm: đi đâm vào tường thì chân cũng phải dừng
          const rx = (p.x - ox) / h, rz = (p.z - oz) / h;
          if (hypot(rx, rz) < hypot(this.vel.x, this.vel.z) * 0.98) { this.vel.x = rx; this.vel.z = rz; }
          this.travelled += hypot(p.x - ox, p.z - oz);
          this._coy = this.grounded ? 0.1 : this._coy - h; this._buf -= h;
          if (this._buf > 0 && this._coy > 0) { this.vy = this.jumpSpeed; this.grounded = false; this.jumped = true; this._buf = 0; this._coy = 0; this.airTime = 0; }
          if (this.grounded) { if (p.y - g > this.step) { this.grounded = false; this.vy = 0; this.airTime = 0; } else p.y = g; }
          if (!this.grounded) {
            this.vy -= this.gravity * h; p.y += this.vy * h; this.airTime += h;
            if (p.y <= g && this.vy <= 0) { this.landed = max(this.landed, -this.vy); p.y = g; this.vy = 0; this.grounded = true; }
          }
          const face = intent.face ?? this.faceTo;
          if (face !== null && face !== undefined) this.heading = dampAngle(this.heading, face, this.turn, h);
          else if (m > 0.01) this.heading = dampAngle(this.heading, atan2(ix, iz), this.turn, h);
        }
        this.speed = hypot(this.vel.x, this.vel.z);
        if (dt > 0) { this.turnRate = damp(this.turnRate, wrap(this.heading - h0) / dt, 12, dt); this.fwdAccel = damp(this.fwdAccel, (this.speed - s0) / dt, 10, dt); }
      }
    }

    /* ───────── 5. DÁNG ĐI: bàn chân khoá xuống đất ───────── */
    /** Vị trí bàn chân theo pha 0..1. Trả s = -0.5..0.5 (dọc hướng đi), lift 0..1, stance = đang trụ. */
    function footCurve(p, duty) {
      if (p < duty) return { s: 0.5 - p / duty, lift: 0, stance: true, u: p / duty };
      const u = (p - duty) / (1 - duty), m = -(1 - duty) / duty, u2 = u * u, u3 = u2 * u;
      // Hermite: vận tốc lúc nhấc và lúc đặt chân khớp với pha trụ nên chân không giật
      const s = (2 * u3 - 3 * u2 + 1) * -0.5 + (u3 - 2 * u2 + u) * m + (-2 * u3 + 3 * u2) * 0.5 + (u3 - u2) * m;
      return { s, lift: sin(PI * Math.pow(u, 0.85)), stance: false, u };
    }

    /* ───────── 6. NHÂN VẬT 3D DỰNG BẰNG KHỐI (không cần tệp ngoài) ───────── */
    const clay = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0, ...o });
    const mesh = (geo, mat, x = 0, y = 0, z = 0, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent && parent.add(m); return m; };
    const group = (x = 0, y = 0, z = 0, parent) => { const g = new THREE.Group(); g.position.set(x, y, z); parent && parent.add(g); return g; };
    const ball = (r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 28, 20).scale(sx, sy, sz);
    /** Ống bo tròn treo xuống dưới từ gốc (0,0,0) tới (0,-len,0) */
    const limb = (r, len) => new THREE.CapsuleGeometry(r, max(0.001, len), 6, 16).translate(0, -len / 2, 0);

    const PUPPETS = {
      /** Linh vật giọt màu: thân giọt sơn, mũ nồi lệch */
      'giot-mau': (c) => ({
        legs: [{ x: -0.12, z: 0, phase: 0 }, { x: 0.12, z: 0, phase: 0.5 }], leg: 0.30, legR: 0.052, foot: [0.085, 0.055, 0.13], arms: { x: 0.27, y: 0.21, len: 0.24, r: 0.045, splay: 0.35 },
        color: { than: '#f0522b', chan: '#c93a1a', tay: '#f0522b', giay: '#2b3a67', mu: '#2b3a67', ...c },
        body(k, b) {
          const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * PI; pts.push(new THREE.Vector2(max(0, 0.375 * sin(a) * Math.pow(max(0, cos(a / 2)), 1.25)), -0.06 + 0.92 * (1 - cos(a)) / 2)); }
          mesh(new THREE.LatheGeometry(pts, 40), k.than, 0, 0, 0, b.torso);
          b.head.position.set(0, 0.34, 0); b.faceZ = 0.262; b.faceY = 0.0; b.faceR = 0.105; b.eye = 0.043;
          const mu = group(0.085, 0.255, -0.015, b.head); mu.rotation.z = -0.5;
          mesh(ball(0.165, 1, 0.42, 1), k.mu, 0, 0, 0, mu); mesh(new THREE.TorusGeometry(0.118, 0.024, 10, 28).rotateX(PI / 2), k.mu, -0.012, -0.045, 0, mu);
          const cu = group(0, 0.062, 0, mu); mesh(new THREE.CapsuleGeometry(0.014, 0.035, 4, 8), k.mu, 0, 0.02, 0, cu); b.springs.push({ node: cu, gain: 1.6, f: 3.2, z: 0.25 });
        },
      }),
      /** Học sinh tiểu học: áo trắng, khăn quàng đỏ */
      'hoc-sinh': (c) => ({
        legs: [{ x: -0.075, z: 0, phase: 0 }, { x: 0.075, z: 0, phase: 0.5 }], leg: 0.37, legR: 0.055, foot: [0.066, 0.05, 0.12], arms: { x: 0.165, y: 0.235, len: 0.27, r: 0.04, splay: 0.12 },
        color: { ao: '#fdfaf2', quan: '#27406f', chan: '#27406f', tay: '#fdfaf2', da: '#f2c19a', toc: '#2a1d18', khan: '#d8232a', giay: '#6b4a34', ...c }, hand: 'da',
        body(k, b, o) {
          mesh(new THREE.CapsuleGeometry(0.135, 0.15, 8, 24).scale(1, 1, 0.82), k.ao, 0, 0.14, 0, b.torso);
          if (o.vay) mesh(new THREE.CylinderGeometry(0.128, 0.225, 0.15, 28), k.quan, 0, -0.005, 0, b.torso); else mesh(ball(0.142, 1, 0.72, 0.86), k.quan, 0, 0.015, 0, b.torso);
          mesh(new THREE.TorusGeometry(0.075, 0.026, 10, 24).rotateX(PI / 2), k.khan, 0, 0.285, 0.005, b.torso).scale.set(1.15, 1, 1);
          for (const s of [-1, 1]) { const d = group(s * 0.018, 0.268, 0.108, b.torso); d.rotation.set(-0.08, 0, s * 0.24); mesh(new THREE.ConeGeometry(0.03, 0.13, 4).rotateX(PI), k.khan, 0, -0.055, 0, d).scale.z = 0.35; b.springs.push({ node: d, gain: 0.7, f: 2.6, z: 0.3, base: [-0.08, 0, s * 0.24] }); }
          b.head.position.set(0, 0.32, 0);
          mesh(ball(0.205, 1, 0.95, 0.95), k.da, 0, 0.175, 0, b.head); for (const s of [-1, 1]) mesh(ball(0.036), k.da, s * 0.2, 0.155, 0, b.head);
          mesh(new THREE.SphereGeometry(0.218, 30, 18, 0, TAU, 0, PI * 0.5).scale(1, 0.98, 1), k.toc, 0, 0.19, -0.018, b.head).rotation.x = -0.30;
          mesh(ball(0.2, 1, 0.8, 0.62), k.toc, 0, 0.2, -0.085, b.head);
          for (const [x, y, z, r] of [[-0.12, 0.275, 0.125, 0.5], [-0.045, 0.292, 0.158, 0.22], [0.04, 0.297, 0.155, -0.12], [0.115, 0.282, 0.125, -0.45]]) { const q = mesh(ball(0.066, 0.85, 0.95, 0.5), k.toc, x, y, z, b.head); q.rotation.set(-0.35, x * 3.2, r); }
          if (o.toc === 'bim') for (const s of [-1, 1]) { const g = group(s * 0.185, 0.16, -0.06, b.head); g.rotation.z = s * 0.35; mesh(ball(0.032), k.khan, 0, 0, 0, g); mesh(limb(0.042, 0.13), k.toc, 0, -0.03, 0, g); b.springs.push({ node: g, gain: 1.3, f: 2.2, z: 0.25, base: [0, 0, s * 0.35] }); }
          else { const g = group(0.02, 0.395, -0.02, b.head); mesh(new THREE.ConeGeometry(0.035, 0.09, 8), k.toc, 0, 0.02, 0, g).rotation.z = -0.5; b.springs.push({ node: g, gain: 1.2, f: 3.4, z: 0.25 }); }
          b.faceZ = 0.192; b.faceY = 0.16; b.faceR = 0.076; b.eye = 0.029;
        },
      }),
      /** Con trâu: bốn chân, đuôi và tai theo lò xo */
      'con-trau': (c) => ({
        quad: true, gaitWalk: [0, 0.5, 0.25, 0.75], gaitRun: [0, 0.12, 0.5, 0.62],
        legs: [{ x: -0.115, z: 0.21, phase: 0 }, { x: 0.115, z: 0.21, phase: 0.5 }, { x: -0.12, z: -0.24, phase: 0.75, back: true }, { x: 0.12, z: -0.24, phase: 0.25, back: true }], leg: 0.40, legR: 0.055, foot: [0.062, 0.05, 0.075],
        color: { than: '#5b5661', chan: '#4c4752', bung: '#6d6772', sung: '#e3d5b4', mom: '#8d828b', giay: '#2f2b33', ...c },
        body(k, b) {
          mesh(new THREE.CapsuleGeometry(0.205, 0.36, 10, 28).rotateX(PI / 2).scale(1, 1.02, 1), k.than, 0, 0.12, -0.01, b.torso); mesh(ball(0.17, 1, 0.75, 1), k.than, 0, 0.245, 0.17, b.torso);
          b.head.position.set(0, 0.25, 0.37); mesh(limb(0.115, 0.16), k.than, 0, 0.03, -0.02, b.head).rotation.x = -0.95 + PI;
          mesh(ball(0.135, 0.95, 0.95, 1.05), k.than, 0, 0.065, 0.07, b.head); mesh(ball(0.1, 1.05, 0.8, 0.95), k.mom, 0, 0.005, 0.185, b.head);
          for (const s of [-1, 1]) {
            mesh(ball(0.013), k.giay, s * 0.04, 0.02, 0.272, b.head);
            const cur = new THREE.CatmullRomCurve3([[0.08, 0.14, 0.03], [0.2, 0.17, 0.0], [0.27, 0.25, -0.05], [0.235, 0.36, -0.1]].map(([x, y, z]) => new THREE.Vector3(x * s, y, z)));
            const h = mesh(new THREE.TubeGeometry(cur, 22, 0.032, 10), k.sung, 0, 0, 0, b.head), P = h.geometry.attributes.position, q = new THREE.Vector3(), e = new THREE.Vector3();
            for (let i = 0; i < P.count; i++) { const t = floor(i / 11) / 22; cur.getPointAt(t, e); q.fromBufferAttribute(P, i).sub(e).multiplyScalar(1.15 - t * 1.1).add(e); P.setXYZ(i, q.x, q.y, q.z); } h.geometry.computeVertexNormals();
            const ear = group(s * 0.12, 0.1, 0.02, b.head); ear.rotation.z = -s * 0.35; mesh(ball(0.07, 1.25, 0.5, 0.35), k.than, s * 0.07, 0, 0, ear); b.springs.push({ node: ear, gain: 0.9, f: 3, z: 0.25, base: [0, 0, -s * 0.35] });
          }
          const t = group(0, 0.2, -0.375, b.torso); t.rotation.x = 0.16; mesh(limb(0.02, 0.3), k.than, 0, 0, 0, t); mesh(ball(0.036, 1, 1.5, 1), k.giay, 0, -0.32, 0, t); b.springs.push({ node: t, gain: 1.6, f: 1.5, z: 0.2, base: [0.16, 0, 0], sway: 0.22 });
          b.faceZ = 0.17; b.faceY = 0.105; b.faceR = 0.082; b.eye = 0.022; b.noMouth = true;
        },
      }),
    };

    /** Động tác biểu cảm: chỉ ghi đè tay, thân, đầu nên vẫn chạy được trong lúc đi. t = giây, trả tư thế đích. */
    const EMOTES = {
      vay:     { dur: 1.9, pose: (t) => ({ R: [-0.15, 0, 2.5 + 0.32 * sin(t * 13)], Re: -0.35, headZ: -0.12, twist: -0.08 }) },
      reo:     { dur: 1.7, pose: (t) => ({ R: [-0.2, 0, 2.4 + 0.18 * sin(t * 15)], L: [-0.2, 0, -2.4 - 0.18 * sin(t * 15)], hop: abs(sin(t * PI * 2.35)), headX: -0.16, smile: 1 }) },
      nghi:    { dur: 2.8, pose: (t) => ({ R: [-1.15, 0, -0.42], Re: -1.95, L: [-0.6, 0, 0.45], Le: -1.2, headZ: 0.16 + 0.03 * sin(t * 2), headX: -0.12, headY: 0.18 }) },
      chi:     { dur: 2.2, pose: (t) => ({ R: [-1.5 + 0.06 * sin(t * 7), 0, 0.42], Re: -0.05, headY: 0.22, twist: 0.12, lean: 0.06 }) },
      ve:      { dur: 3.2, pose: (t) => ({ R: [-1.28 + 0.2 * sin(t * 5.2), 0, 0.12 + 0.3 * cos(t * 3.4)], Re: -0.5, L: [-0.85, 0, -0.2], Le: -1.1, headY: 0.1 * cos(t * 3.4), headX: 0.05, lean: 0.05 }) },
      gat:     { dur: 1.2, pose: (t) => ({ headX: 0.26 * abs(sin(t * 7.5)) }) },
      lac:     { dur: 1.2, pose: (t) => ({ headY: 0.42 * sin(t * 11) }) },
      cui:     { dur: 1.6, pose: (t) => ({ lean: 0.62 * sin(PI * clamp(t / 1.6, 0, 1)), headX: 0.2, R: [-0.25, 0, 0.05], L: [-0.25, 0, -0.05] }) },
    };

    class PuppetActor {
      constructor({ kieu = 'giot-mau', mau = {}, height = 1.4, bounce = 1, ...opt } = {}) {
        const make = PUPPETS[kieu]; if (!make) throw new Error('Không có mẫu nhân vật: ' + kieu);
        const S = (this.spec = make(mau)), k = {}; for (const n in S.color) k[n] = clay(S.color[n]); this.mats = k;
        this.kind = '3d'; this.root = new THREE.Group(); this.rig = group(0, 0, 0, this.root); this.bounce = bounce;
        const b = (this.b = { torso: null, head: null, springs: [] });
        b.hips = group(0, 0, 0, this.rig); b.torso = group(0, 0, 0, b.hips); b.head = group(0, 0, 0, b.torso);
        S.body(k, b, opt); this._face(b, k); this.ankle = S.foot[1]; this.L1 = S.leg * 0.5; this.L2 = S.leg * 0.5;
        this.legs = S.legs.map((l) => {
          const hip = group(l.x, 0, l.z, b.hips); hip.rotation.order = 'ZXY'; mesh(limb(S.legR, this.L1), k.chan || k.than, 0, 0, 0, hip);
          const knee = group(0, -this.L1, 0, hip); mesh(limb(S.legR * 0.9, this.L2), k.chan || k.than, 0, 0, 0, knee);
          const foot = group(0, -this.L2, 0, knee); mesh(ball(1, S.foot[0], S.foot[1], S.foot[2]), k.giay, 0, 0, S.quad ? 0.01 : S.foot[2] * 0.38, foot);
          return { ...l, hip, knee, foot, side: sign(l.x), world: new THREE.Vector3(), stance: true };
        });
        this.arms = !S.arms ? [] : [-1, 1].map((s) => {
          const A = S.arms, sh = group(s * A.x, A.y, 0, b.torso); mesh(limb(A.r, A.len * 0.5), k.tay, 0, 0, 0, sh);
          const el = group(0, -A.len * 0.5, 0, sh); mesh(limb(A.r * 0.9, A.len * 0.4), k.tay, 0, 0, 0, el); mesh(ball(A.r * 1.35), k[S.hand] || k.tay, 0, -A.len * 0.5, 0, el);
          return { s, sh, el, rest: s * A.splay };
        });
        // đo chiều cao thật rồi thu phóng cho đúng "height"
        this.unit = 1; this._pose({ dt: 0 }, 0, 0, 0, 0); this.root.updateMatrixWorld(true);
        const top = new THREE.Box3().setFromObject(this.rig).max.y; this.unit = height / top; this.rig.scale.setScalar(this.unit); this.height = height;
        this.phase = 0; this.run = 0; this.on = 0; this.time = Math.random() * 9; this.squash = new Spring(3.4, 0.34); this.lean = 0; this.bank = 0; this.air = 0; this.look = [0, 0]; this.lookAt = null;
        this.talking = 0; this.blink = 2; this.emote = null; this.emW = 0; this.lv = [0, 1]; this.shadow = blobShadow(height * (S.quad ? 0.42 : 0.3)); this.root.add(this.shadow);
        for (const s of b.springs) { s.sx = new Spring(s.f, s.z); s.sz = new Spring(s.f, s.z); s.base = s.base || [s.node.rotation.x, s.node.rotation.y, s.node.rotation.z]; }
      }
      _face(b, k) {
        const dark = new THREE.MeshStandardMaterial({ color: '#241a1c', roughness: 0.25 }), white = new THREE.MeshBasicMaterial({ color: '#ffffff' }); b.eyes = [];
        this.rig.updateMatrixWorld(true); const ray = new THREE.Raycaster(), hy = b.head.getWorldPosition(new THREE.Vector3()), stick = (g, sink) => { ray.set(new THREE.Vector3(hy.x + g.position.x, hy.y + g.position.y, 5), new THREE.Vector3(0, 0, -1)); const h = ray.intersectObject(this.rig, true)[0]; if (h) { g.position.z = h.point.z - hy.z - sink; g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), h.face.normal.clone().transformDirection(h.object.matrixWorld)); } return g; };
        for (const s of [-1, 1]) { const e = stick(group(s * b.faceR, b.faceY + 0.012, b.faceZ, b.head), b.eye * 0.12); mesh(ball(b.eye, 0.86, 1.15, 0.55), dark, 0, 0, 0, e).castShadow = false; const g = mesh(ball(b.eye * 0.3), white, b.eye * 0.28, b.eye * 0.42, b.eye * 0.45, e); g.castShadow = false; b.eyes.push(e); }
        if (b.noMouth) return;
        b.mouth = stick(group(0, b.faceY - b.eye * 1.75, b.faceZ, b.head), 0);
        b.smile = mesh(new THREE.TorusGeometry(b.eye * 0.95, b.eye * 0.2, 8, 20, PI * 0.8).rotateZ(PI * 1.1), dark, 0, b.eye * 0.5, 0, b.mouth); b.smile.castShadow = false;
        b.open = mesh(ball(b.eye * 0.75, 1, 1, 0.3), new THREE.MeshStandardMaterial({ color: '#7d1f2a', roughness: 0.5 }), 0, 0, 0, b.mouth); b.open.castShadow = false; b.open.scale.y = 0.01; b.open.visible = false;
      }
      play(name, { loop = false } = {}) { if (!EMOTES[name]) return false; this.emote = { name, t: 0, loop }; return true; }
      stop() { if (this.emote) { this.emote.loop = false; this.emote.t = max(this.emote.t, EMOTES[this.emote.name].dur - 0.2); } }
      /** Sải chân của MỘT chu kì (2 bước), theo mét, ở tốc độ đang chạy. */
      stride(speed, m) {
        const l = this.spec.leg * this.unit, quad = this.spec.quad, sw = smooth(0, m.walk, speed), base = lerp(0.9, quad ? 1.45 : 1.55, sw) * l;
        return lerp(base, l * (quad ? 2.9 : 2.75), this.run);
      }
      update(dt, m) {
        this.time += dt; const U = this.unit;
        this.run = damp(this.run, smooth(m.walk * 1.15, m.run * 0.9, m.speed), 9, dt);
        this.on = damp(this.on, m.speed > 0.03 ? 1 : 0, m.speed > 0.03 ? 16 : 9, dt);
        const L = this.stride(m.speed, m); this.phase = frac(this.phase + (m.speed * dt) / L);
        // hướng đi so với thân (để đi lùi, đi ngang chân vẫn bám đất)
        if (m.speed > 0.03) { const a = wrap(atan2(m.vel.x, m.vel.z) - m.heading); this.lv = [sin(a), cos(a)]; }
        this.air = damp(this.air, m.grounded ? 0 : 1, m.grounded ? 22 : 12, dt);
        if (m.jumped) this.squash.kick(2.6 * this.bounce); if (m.landed) this.squash.kick(-min(4.2, m.landed * 0.55) * this.bounce);
        this.squash.step(m.grounded ? 0 : clamp(m.vy * 0.018, -0.05, 0.08), dt);
        this.lean = damp(this.lean, clamp(m.fwdAccel * 0.018 + this.run * 0.2 + m.speed / m.run * 0.05, -0.22, 0.34) * this.lv[1], 8, dt);
        this.bank = damp(this.bank, clamp(-m.turnRate * m.speed * 0.022, -0.26, 0.26), 9, dt);
        // liếc nhìn mục tiêu (đầu quay trước, thân theo sau)
        let ly = 0, lx = 0; if (this.lookAt) { const p = this.lookAt.position || this.lookAt, dx = p.x - m.pos.x, dz = p.z - m.pos.z, a = wrap(atan2(dx, dz) - m.heading); if (abs(a) < 1.9) { ly = clamp(a, -1.0, 1.0); lx = clamp(-atan2((p.y ?? 0) - m.pos.y - this.height * 0.75, hypot(dx, dz)), -0.45, 0.45); } }
        this.look[0] = damp(this.look[0], ly, 6, dt); this.look[1] = damp(this.look[1], lx, 6, dt);
        this.root.position.copy(m.pos); this.root.rotation.y = m.heading; this._pose(m, dt, L / U, this.on, 1);
        this.shadow.position.y = 0.02 + (m.world.groundAt(m.pos.x, m.pos.z, m.pos.y) - m.pos.y); const f = clamp(1 + this.shadow.position.y / (this.height * 1.6), 0.35, 1); this.shadow.scale.setScalar(f); this.shadow.material.opacity = 0.42 * f;
      }
      _pose(m, dt, L, on, live) {
        const S = this.spec, b = this.b, run = this.run || 0, ph = this.phase || 0, quad = S.quad, duty = lerp(quad ? 0.66 : 0.62, quad ? 0.42 : 0.37, run), l = S.leg, an = this.ankle, lmax = l * 0.995, air = this.air || 0, t = this.time || 0;
        /* — hông: thấp nhất ngay sau "chạm đất", cao nhất lúc "hai chân đi qua nhau" (chạy thì ngược lại: cao nhất khi bay) — */
        const ext = (L * duty) / 2, reach = sqrt(max(0.05 * l * l, lmax * lmax - ext * ext)), A = (quad ? 0.012 : lerp(0.026, 0.036, run)) * (l / 0.35), low = lerp((duty - 0.5) / 2, duty / 2, run);
        const mid = min(reach * 0.985 + A * cos(4 * PI * low) - A * 0.1, lmax - A), hipMove = mid - A * cos(4 * PI * (ph - low)), hipIdle = lmax * 0.985 + (live ? 0.004 * sin(t * 2.1) : 0);
        let hipY = lerp(hipIdle, hipMove, on || 0) + an; const sq = live ? this.squash.x : 0;
        let hop = 0, E = {}; if (this.emote && live) { const e = EMOTES[this.emote.name]; this.emote.t += dt; const T = this.emote.t; E = e.pose(T); this.emW = this.emote.loop ? damp(this.emW, 1, 9, dt) : smooth(0, 0.18, T) * (1 - smooth(e.dur - 0.28, e.dur, T)); if (!this.emote.loop && T >= e.dur) { this.emote = null; this.emW = 0; } hop = (E.hop || 0) * this.emW * 0.16; }
        const w = this.emote ? this.emW : 0;
        b.hips.position.y = hipY + hop - (sq < 0 ? -sq * l * 0.9 : 0); this.lowest = 0;
        const c2 = cos(TAU * ph) * (on || 0), s2 = sin(TAU * ph) * (on || 0);
        b.hips.position.x = quad ? 0 : -s2 * 0.018 * (1 - run); b.hips.rotation.set(0, quad ? 0 : c2 * lerp(0.1, 0.2, run) * -1, quad ? s2 * 0.03 : s2 * 0.045);
        /* — chân: IK hai đốt, cổ chân đi đúng đường của footCurve — */
        const dirX = this.lv ? this.lv[0] : 0, dirZ = this.lv ? this.lv[1] : 1, gW = S.gaitWalk, liftH = lerp(0.2, 0.34, run) * l; b.hips.updateMatrix(); const inv = _m4.copy(b.hips.matrix).invert();
        this.legs.forEach((g, i) => {
          const off = gW ? lerp([0, 0.5, 0.75, 0.25][i], [0.0, 0.14, 0.55, 0.69][i], smooth(0.35, 0.9, run)) : g.phase, f = footCurve(frac(ph + off), duty), o = on || 0;
          let along = f.s * L * duty * o, y = f.lift * liftH * o, pitch = 0;
          if (f.stance) pitch = -0.32 * (1 - smooth(0, 0.18, f.u)) + 0.62 * smooth(0.72, 1, f.u); else pitch = lerp(0.62 + run * 0.7, -0.32, smooth(0.1, 0.95, f.u));
          pitch *= o * (quad ? 0.35 : 1) * dirZ * (1 - air);
          // xoay quanh mũi/gót nên cổ chân nhấc lên thay vì bàn chân đâm xuống đất
          y += pitch > 0 ? sin(pitch) * S.foot[2] * 1.05 : sin(-pitch) * S.foot[2] * 0.55;
          const T = _v.set(g.x * (1 - 0.12 * run) + along * dirX, an + y, g.z + along * dirZ); T.y += hop;
          if (air > 0.001) { const tuck = clamp(0.5 + (m.vy || 0) * 0.09, 0.12, 0.85), lead = (i % 2 ? -1 : 1) * 0.16; T.x = lerp(T.x, g.x, air); T.y = lerp(T.y, an + l * (0.12 + 0.36 * tuck) * (i % 2 ? 0.8 : 1), air); T.z = lerp(T.z, g.z + l * lead, air); }
          T.applyMatrix4(inv); this._ik(g, T.x - g.x, T.y, T.z - g.z, pitch); g.stance = f.stance && air < 0.05; g.off = along;
        });
        /* — thân, đầu: vai xoay ngược hông, đầu giữ thăng bằng — */
        const breathe = sin(t * 2.1) * 0.012 * (1 - (on || 0)), tw = quad ? 0 : c2 * lerp(0.16, 0.34, run);
        b.torso.rotation.set((this.lean || 0) * (quad ? 0.35 : 1) + (E.lean || 0) * w, tw + (E.twist || 0) * w, (this.bank || 0) - s2 * (quad ? 0.02 : 0.03));
        b.torso.scale.set(1 - sq * 0.55 - breathe * 0.4, 1 + sq + breathe, 1 - sq * 0.55 - breathe * 0.4);
        const lk = this.look || [0, 0]; b.head.rotation.set(-(this.lean || 0) * 0.7 + lk[1] + (E.headX || 0) * w + (quad ? 0.07 * sin(4 * PI * ph + 0.8) * (on || 0) : 0), -tw * 0.8 + lk[0] * 0.75 + (E.headY || 0) * w, -(this.bank || 0) * 0.6 + (E.headZ || 0) * w); b.torso.rotation.y += quad ? 0 : lk[0] * 0.22;
        /* — tay vung ngược chân cùng bên, khuỷu trễ hơn vai một nhịp (chồng lấp) — */
        const idleSwing = sin(t * 2.1 - 0.5) * 0.03;
        for (const a of this.arms) {
          const same = cos(TAU * ph) * (a.s < 0 ? 1 : -1), late = cos(TAU * (ph - 0.07)) * (a.s < 0 ? 1 : -1), amp = lerp(0.55, 1.05, run) * (on || 0) * (dirZ < -0.3 ? 0.55 : 1);
          let x = same * amp + idleSwing, z = a.rest * (1 - 0.3 * run) + a.s * (air * 0.95 + breathe), e = -0.12 - run * 1.15 * (on || 0) - max(0, -late) * 0.42 * amp; x -= air * 0.5;
          const P = a.s > 0 ? E.R : E.L, Pe = a.s > 0 ? E.Re : E.Le; if (P) { x = lerp(x, P[0], w); z = lerp(z, P[2], w); e = lerp(e, Pe ?? -0.15, w); }
          a.sh.rotation.set(x, 0, z); a.el.rotation.set(e, 0, 0);
        }
        /* — chuyển động thứ cấp + mặt — */
        if (!live) return; const drive = -(m.fwdAccel || 0) * 0.05 - (m.speed || 0) * 0.05 + clamp(-(m.vy || 0) * 0.05, -0.5, 0.5) + sin(4 * PI * ph) * 0.09 * (on || 0), side = clamp((m.turnRate || 0) * 0.06, -0.5, 0.5);
        for (const s of b.springs) { s.sx.step(clamp(drive * s.gain, -0.8, 0.8), dt); s.sz.step(side * s.gain + (s.sway ? s.sway * sin(t * 2.4) : 0), dt); s.node.rotation.set(s.base[0] - s.sx.x, s.base[1], s.base[2] + s.sz.x); }
        this.blink -= dt; if (this.blink < -0.13) this.blink = 1.6 + Math.random() * 3.2; const shut = this.blink < 0 ? 0.1 : 1; for (const e of b.eyes) e.scale.y = damp(e.scale.y, shut, 60, dt);
        if (b.mouth) { const open = max(this.talking * (0.35 + 0.65 * abs(sin(t * 11) * sin(t * 6.3 + 1))), (E.smile || 0) * w * 0.9); b.open.scale.y = damp(b.open.scale.y, max(0.01, open), 30, dt); b.open.visible = b.open.scale.y > 0.08; b.smile.visible = !b.open.visible; }
      }
      _ik(g, x, y, z, pitch) {
        const a = this.L1, c = this.L2, D0 = sqrt(x * x + y * y + z * z), D = clamp(D0, abs(a - c) + 1e-3, a + c - 1e-4); g.over = max(0, D0 - D);
        const roll = atan2(x, -y), p = atan2(-z, hypot(x, y)), A = acos(clamp((a * a + D * D - c * c) / (2 * a * D), -1, 1)), C = acos(clamp((c * c + D * D - a * a) / (2 * c * D), -1, 1)), dir = g.back ? 1 : 1;
        g.hip.rotation.set(p - A * dir, 0, roll); g.knee.rotation.x = (A + C) * dir; g.foot.rotation.x = -(p - A * dir) - (A + C) * dir + pitch;
      }
    }
    const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m4 = new THREE.Matrix4();

    let _blobTex = null;
    function blobShadow(r) {
      if (!_blobTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 3, 32, 32, 31); q.addColorStop(0, 'rgba(20,16,30,1)'); q.addColorStop(0.55, 'rgba(20,16,30,.55)'); q.addColorStop(1, 'rgba(20,16,30,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); _blobTex = new THREE.CanvasTexture(c); }
      const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: _blobTex, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.renderOrder = 1; m.name = 'bong'; return m;
    }

    /* ───────── 7. NHÂN VẬT 2.5D: TẤM ẢNH NHIỀU HƯỚNG ───────── */
    /** meta (từ cat_sheet.py / bake_sprites.py): { cot, hang, chan, cao, tile, huong:[...], dong_tac:{dung,di,chay,nhay,...}, sai_chan } */
    class SpriteActor {
      constructor({ texture, meta, height = 1.4, lit = false, tilt = 0.4 } = {}) {
        this.kind = '2.5d'; this.meta = meta; this.height = height; this.tilt = tilt; this.root = new THREE.Group(); this.dir = -1; this.phase = 0; this.time = Math.random() * 5; this.squash = new Spring(3.6, 0.32); this.lean = 0; this.on = 0; this.emote = null; this.frame = -1; this.talking = 0;
        texture.colorSpace = THREE.SRGBColorSpace; texture.generateMipmaps = true; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.anisotropy = 4;
        // "cao" = phần ô ảnh mà nhân vật chiếm; "chan" = khoảng trống dưới bàn chân. Thiếu hai số này là nhân vật bị lún hoặc bay.
        const H = height / (meta.cao || 1), W = H * (meta.tile || 1), geo = new THREE.PlaneGeometry(W, H).translate(0, H / 2 - (meta.chan || 0) * H, 0);
        const mat = lit ? new THREE.MeshLambertMaterial({ map: texture, alphaTest: 0.5, side: THREE.DoubleSide }) : new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false });
        this.plane = new THREE.Mesh(geo, mat); this.uv = geo.attributes.uv; this.root.add(this.plane); this.shadow = blobShadow(height * 0.28); this.root.add(this.shadow);
        this.rows = DIRS.map((_, d) => pickRow(meta.huong, d));
      }
      play(name, { loop = false } = {}) { const f = this.meta.dong_tac[name]; if (!f && !['reo', 'vay', 'gat'].includes(name)) return false; this.emote = { name, t: 0, loop, dur: f ? max(0.9, f.length / 8) : 1.3 }; return true; }
      stop() { this.emote = null; }
      update(dt, m, camera) {
        this.time += dt; const M = this.meta, A = M.dong_tac, run = A.chay && m.speed > (m.walk + m.run) / 2, moving = m.speed > 0.05; this.on = damp(this.on, moving ? 1 : 0, 14, dt);
        // sải chân trong ảnh là cố định nên quãng đường mỗi chu kì cũng cố định; chỉ nới khi nhịp vượt 2,6 chu kì/giây
        const stride = max((run ? M.sai_chay || (M.sai_chan || 0.6) * 1.8 : M.sai_chan || 0.6) * this.height, m.speed / 2.6); this.phase = frac(this.phase + m.speed * dt / stride);
        let seq, i; const pick = (s, ph) => s[floor(ph * s.length) % s.length];
        if (!m.grounded && A.nhay) { seq = A.nhay; i = seq[min(seq.length - 1, m.vy > 0 ? 0 : seq.length - 1)]; }
        else if (this.emote && A[this.emote.name]) { this.emote.t += dt; seq = A[this.emote.name]; i = pick(seq, frac(this.emote.t * 8 / seq.length)); }
        else if (moving) i = pick(run ? A.chay : A.di, this.phase); else i = pick(A.dung, frac(this.time * (M.nhip_dung || 1.5) / A.dung.length));
        const cam = camera.getWorldPosition(_w), rel = viewAngle(m.heading, m.pos, cam); this.rel = rel; this.dir = viewDir(rel, this.dir); this._uv(i, this.rows[this.dir]);
        // hai khung hình một bước vẫn "có trọng lượng" nhờ nhún + co giãn thêm bằng mã
        if (m.jumped) this.squash.kick(2.4); if (m.landed) this.squash.kick(-min(4, m.landed * 0.5)); const sq = this.squash.step(0, dt), br = sin(this.time * 2.2) * 0.012 * (1 - this.on), few = (A.di.length < 6 ? 1 : 0.25);
        let hop = abs(sin(TAU * this.phase)) * 0.022 * few * this.on * this.height, em = 0; if (this.emote) { if (!A[this.emote.name]) this.emote.t += dt; const T = this.emote.t; if (!A[this.emote.name]) { em = abs(sin(T * 7.4)); hop += em * 0.12 * this.height; } if (!this.emote.loop && T > this.emote.dur) this.emote = null; }
        const sway = sin(TAU * this.phase) * 0.03 * few * this.on; this.lean = damp(this.lean, clamp(-sin(rel) * m.speed / m.run * 0.11, -0.12, 0.12), 8, dt);
        const s = 1 + sq + br; this.plane.scale.set(1 - (sq + br) * 0.6, s, 1); this.plane.position.y = hop;
        // xoay quanh trục đứng để chân luôn chạm đất; chỉ ngả nhẹ theo máy quay khi nhìn từ trên xuống
        const dx = cam.x - m.pos.x, dz = cam.z - m.pos.z, el = atan2(cam.y - m.pos.y - this.height / 2, hypot(dx, dz)); this.plane.rotation.set(-max(0, el) * this.tilt, atan2(dx, dz), this.lean + sway, 'YXZ');
        this.root.position.copy(m.pos); shadowUnder(this, m);
      }
      _uv(col, r) {
        const key = col + r.row * 100 + (r.flip ? 1e4 : 0); if (key === this.frame) return; this.frame = key; this.col = col; this.view = r; const M = this.meta, e = 0.0012, u0 = col / M.cot + e, u1 = (col + 1) / M.cot - e, v1 = 1 - r.row / M.hang - e, v0 = 1 - (r.row + 1) / M.hang + e, [a, b] = r.flip ? [u1, u0] : [u0, u1], U = this.uv;
        U.setXY(0, a, v1); U.setXY(1, b, v1); U.setXY(2, a, v0); U.setXY(3, b, v0); U.needsUpdate = true;
      }
    }
    function shadowUnder(a, m) { const g = m.world.groundAt(m.pos.x, m.pos.z, m.pos.y); a.shadow.position.y = 0.02 + g - m.pos.y; const f = clamp(1 + a.shadow.position.y / (a.height * 1.6), 0.35, 1); a.shadow.scale.setScalar(f); a.shadow.material.opacity = 0.42 * f; }

    /* ───────── 8. NHÂN VẬT 2.5D: MỘT BỨC TRANH THÀNH HÌNH GIẤY BIẾT ĐI ───────── */
    class PaperActor {
      /** nhin: hướng nhân vật nhìn TRONG TRANH: 'truoc' | 'phai' | 'trai'.  quay: 'may-quay' (luôn thấy rõ) | 'huong-di' (tấm bìa thật, xoay cạnh thì mỏng) */
      constructor({ texture, backTexture = null, height = 1.4, nhin = 'truoc', quay = 'may-quay', day = 0.03, vien = '#e9dfca', chan = 0, tile = null } = {}) {
        this.kind = 'giay'; this.height = height; this.nhin = nhin; this.quay = quay; this.root = new THREE.Group(); this.phase = 0; this.time = Math.random() * 5; this.squash = new Spring(3.2, 0.28); this.bend = new Spring(2.4, 0.3); this.turn = 0; this.side = 1; this.on = 0; this.emote = null; this.talking = 0;
        texture.colorSpace = THREE.SRGBColorSpace; const im = texture.image, W = height * (tile || (im ? im.width / im.height : 0.75)); this.seg = 14; this.geo = new THREE.PlaneGeometry(W, height, 1, this.seg).translate(0, height / 2 - chan * height, 0); this.base = this.geo.attributes.position.array.slice();
        this.card = new THREE.Group(); this.root.add(this.card); const M = (map) => new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false }), n = day > 0 ? 6 : 1;
        for (let i = 0; i < n; i++) { const edge = i > 0 && i < n - 1, mat = i === 0 && backTexture ? M(backTexture) : M(texture); if (edge) { mat.color.set(vien); mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = diffuse;'); }; } if (backTexture) backTexture.colorSpace = THREE.SRGBColorSpace; const q = new THREE.Mesh(this.geo, mat); q.position.z = n > 1 ? (i / (n - 1) - 0.5) * day : 0; this.card.add(q); }
        this.shadow = blobShadow(height * 0.26); this.root.add(this.shadow);
      }
      play(name, { loop = false } = {}) { this.emote = { name, t: 0, loop }; return true; }
      stop() { this.emote = null; }
      update(dt, m, camera) {
        this.time += dt; const moving = m.speed > 0.05; this.on = damp(this.on, moving ? 1 : 0, 12, dt); const run = smooth(m.walk, m.run, m.speed); this.phase = frac(this.phase + m.speed * dt / (this.height * lerp(0.8, 1.35, run)));
        const cam = camera.getWorldPosition(_w), cy = atan2(cam.x - m.pos.x, cam.z - m.pos.z), rel = viewAngle(m.heading, m.pos, cam), s = sin(rel); this.rel = rel;
        let yaw; if (this.quay === 'huong-di') yaw = m.heading - (this.nhin === 'phai' ? PI / 2 : this.nhin === 'trai' ? -PI / 2 : 0);
        else if (this.nhin === 'truoc') { this.turn = damp(this.turn, s * 0.5 * this.on, 8, dt); yaw = cy + this.turn; }
        else { if (abs(s) > 0.25) this.side = sign(s); const want = this.side === (this.nhin === 'phai' ? 1 : -1) ? 0 : PI; this.turn = damp(this.turn, want, 11, dt); yaw = cy + this.turn; } // lật như lật trang giấy
        if (m.jumped) this.squash.kick(3); if (m.landed) this.squash.kick(-min(5, m.landed * 0.7)); const sq = this.squash.step(0, dt);
        const step = abs(sin(TAU * this.phase)); let hop = step * this.height * lerp(0.05, 0.11, run) * this.on, rock = sin(TAU * this.phase) * lerp(0.1, 0.07, run) * this.on;
        if (this.emote) { this.emote.t += dt; const T = this.emote.t, k = this.emote.loop ? 1 : 1 - smooth(1.1, 1.4, T); if (this.emote.name === 'reo') hop += abs(sin(T * 7.4)) * 0.16 * this.height * k; else if (this.emote.name === 'gat') this.bend.kick(sin(T * 10) * 3 * dt * k); else rock += sin(T * 10) * 0.14 * k; if (!this.emote.loop && T > 1.4) this.emote = null; }
        const face = cos(this.turn) >= 0 ? 1 : -1, b = this.bend.step(clamp(-s * face * (m.speed / m.run * 0.16 + m.fwdAccel * 0.012), -0.25, 0.25) + 0.012 * sin(this.time * 1.7), dt), P = this.geo.attributes.position; // phần trên trễ hơn phần chân
        for (let i = 0; i < P.count; i++) { const y = this.base[i * 3 + 1], v = clamp(y / this.height, 0, 1); P.array[i * 3] = this.base[i * 3] + b * v * v * this.height; } P.needsUpdate = true;
        this.card.rotation.set(0, yaw, rock * 1, 'YXZ'); this.card.position.y = hop + abs(sin(rock)) * this.height * 0.06; const br = sin(this.time * 2) * 0.01 * (1 - this.on); this.card.scale.set(1 - (sq + br) * 0.6, 1 + sq + br, 1);
        this.root.position.copy(m.pos); shadowUnder(this, m);
      }
    }

    /* ───────── 9. NHÂN VẬT 3D CÓ XƯƠNG (GLB) ───────── */
    /** Đo tốc độ "thật" của clip đi tại chỗ: bàn chân đang trụ lùi nhanh bao nhiêu thì người phải tiến bấy nhiêu. */
    function clipGait(model, clip, feet, samples = 48) {
      if (!feet.length || !clip) return { v: 0 }; const mx = new THREE.AnimationMixer(model), a = mx.clipAction(clip); a.play(); const tr = feet.map(() => []), P = model.parent, inv = new THREE.Matrix4();
      for (let i = 0; i <= samples; i++) { mx.setTime(clip.duration * i / samples * 0.9999); model.updateMatrixWorld(true); inv.copy(model.matrixWorld).invert(); feet.forEach((f, j) => tr[j].push(f.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv).multiply(model.scale))); }
      a.stop(); mx.uncacheRoot(model); const v = [], dt = clip.duration / samples;
      for (const t of tr) { const lo = min(...t.map((p) => p.y)), hi = max(...t.map((p) => p.y)); for (let i = 1; i < t.length; i++) if ((t[i].y + t[i - 1].y) / 2 < lo + (hi - lo) * 0.18) v.push(hypot(t[i].x - t[i - 1].x, t[i].z - t[i - 1].z) / dt); }
      if (!v.length) return { v: 0 }; v.sort((x, y) => x - y); const mid = v[floor(v.length / 2)];
      // đường cong tốc độ theo pha: clip nào chân trụ lúc nhanh lúc chậm thì phát clip nhanh chậm bù lại
      const lo = tr.map((t) => min(...t.map((p) => p.y))), hi = tr.map((t) => max(...t.map((p) => p.y))); let c = [];
      for (let i = 0; i < samples; i++) { let best = null, bh = 0.25; tr.forEach((t, j) => { const h = ((t[i].y + t[i + 1].y) / 2 - lo[j]) / max(1e-5, hi[j] - lo[j]); if (h < bh) { bh = h; best = t; } }); c.push(best ? clamp(hypot(best[i + 1].x - best[i].x, best[i + 1].z - best[i].z) / dt, mid * 0.45, mid * 1.7) : mid); }
      for (let q = 0; q < 2; q++) c = c.map((x, i) => (c[(i + samples - 1) % samples] + 2 * x + c[(i + 1) % samples]) / 4);
      return { v: mid, curve: c };
    }
    const measureClipSpeed = (...a) => clipGait(...a).v;
    const curveAt = (c, ph, d) => { if (!c) return d; const x = ph * c.length - 0.5, i = floor(x), n = c.length; return lerp(c[((i % n) + n) % n], c[(((i + 1) % n) + n) % n], x - i); };
    class RigActor {
      /** gltf từ GLTFLoader. clips: { dung, di, chay, nhay, vay... } = tên clip; bỏ trống thì tự dò. quay: bù góc nếu mẫu không nhìn về +Z (Soldier.glb cần Math.PI). clone: SkeletonUtils.clone khi cần nhiều bản. */
      constructor({ gltf, height = 1.4, clips = {}, quay = 0, clone = null, speeds = {} } = {}) {
        this.kind = 'glb'; this.height = height; this.root = new THREE.Group(); const model = (this.model = clone ? clone(gltf.scene) : gltf.scene); this.turner = group(0, 0, 0, this.root); this.turner.rotation.y = quay; this.turner.add(model);
        model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
        const find = (re, not) => gltf.animations.find((c) => re.test(c.name) && !(not && not.test(c.name))), by = (n) => gltf.animations.find((c) => c.name === n), auto = { dung: find(/idle|stand|breath|dung/i), di: find(/walk/i, /jump|back/i), chay: find(/run|jog|sprint/i, /jump|back/i), nhay: find(/jump/i, /walk|run/i), vay: find(/wave|hello|greet/i), reo: find(/cheer|dance|victory|celebrat/i), gat: find(/yes|nod/i), lac: find(/\bno\b|^no$/i), chi: find(/point/i) };
        this.clips = {}; for (const k in { ...auto, ...clips }) { const c = clips[k] ? by(clips[k]) : auto[k]; if (clips[k] && !c) throw new Error(`Không thấy clip "${clips[k]}". Có: ` + gltf.animations.map((x) => x.name).join(', ')); if (c) this.clips[k] = k === 'di' || k === 'chay' ? inPlace(c) : c; }
        if (!this.clips.dung && !this.clips.di) throw new Error('Tệp GLB không có hoạt hình đứng/đi. Có: ' + gltf.animations.map((x) => x.name).join(', '));
        this.mixer = new THREE.AnimationMixer(model); this.act = {}; for (const k in this.clips) this.act[k] = this.mixer.clipAction(this.clips[k]);
        // chiều cao phải đo ở tư thế ĐỨNG: hộp bao của lưới có xương trong tệp thường sai
        const first = this.act.dung || this.act.di; first.play(); this.mixer.update(0.001); this.root.updateMatrixWorld(true); const box = skinnedBox(model), k = height / max(1e-4, box.max.y - box.min.y); model.scale.multiplyScalar(k); model.position.y -= box.min.y * k; first.stop();
        this.feet = []; model.traverse((o) => { if (o.isBone && /(foot|ankle)/i.test(o.name) && !/end|ik|pole|ctrl|target/i.test(o.name)) this.feet.push(o); }); this.feet = this.feet.slice(0, 2);
        const gd = clipGait(model, this.clips.di, this.feet), gc = clipGait(model, this.clips.chay, this.feet); this.v = { di: speeds.di || gd.v || height * 0.85, chay: speeds.chay || gc.v || height * 2.2 }; this.curve = { di: speeds.di ? null : gd.curve, chay: speeds.chay ? null : gc.curve };
        for (const n of ['dung', 'di', 'chay']) if (this.act[n]) { this.act[n].play(); this.act[n].setEffectiveWeight(n === 'dung' ? 1 : 0); } for (const n of ['di', 'chay']) if (this.act[n]) this.act[n].setEffectiveTimeScale(0);
        this.phase = 0; this.w = { dung: 1, di: 0, chay: 0 }; this.one = null; this.oneW = 0; this.lean = 0; this.talking = 0; this.shadow = blobShadow(height * 0.3); this.root.add(this.shadow);
      }
      play(name, { loop = false } = {}) { const a = this.act[name] || (this.clips[name] && this.mixer.clipAction(this.clips[name])); if (!a || ['dung', 'di', 'chay'].includes(name)) return false; if (this.one && this.one.a !== a) this.one.a.stop(); a.reset().setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.play(); this.one = { a, name, t: 0, loop, dur: a.getClip().duration }; return true; }
      stop() { if (this.one) { this.one.loop = false; this.one.t = max(this.one.t, this.one.dur - 0.2); } }
      update(dt, m) {
        const v = m.speed, A = this.act, hasRun = !!A.chay, mv = smooth(0.02, min(this.v.di, m.walk) * 0.55, v), r = hasRun ? smooth(this.v.di * 1.05, max(this.v.di * 1.3, min(this.v.chay, m.run) * 0.95), v) : 0;
        for (const [n, to] of [['dung', 1 - mv], ['di', mv * (1 - r)], ['chay', mv * r]]) this.w[n] = damp(this.w[n], to, 12, dt);
        // hai clip dùng CHUNG một pha: chân trái của đi trùng chân trái của chạy, nên trộn không bị rối chân
        const Lw = curveAt(this.curve.di, this.phase, this.v.di) * (this.clips.di ? this.clips.di.duration : 1), Lr = hasRun ? curveAt(this.curve.chay, this.phase, this.v.chay) * this.clips.chay.duration : Lw, q = this.w.chay / max(1e-3, this.w.di + this.w.chay); this.phase = frac(this.phase + v * dt / lerp(Lw, Lr, q));
        if (m.jumped && A.nhay) this.play('nhay'); let o = 0; if (this.one) { const O = this.one; O.t += dt; o = O.loop ? smooth(0, 0.2, O.t) : smooth(0, 0.15, O.t) * (1 - smooth(O.dur - 0.22, O.dur, O.t)); if (O.name === 'nhay' && m.grounded && O.t > 0.2) o = this.oneW = damp(this.oneW, 0, 14, dt); else this.oneW = o; if (!O.loop && (O.t >= O.dur || (O.name === 'nhay' && m.grounded && O.t > 0.2 && o < 0.02))) { O.a.stop(); this.one = null; o = 0; } else O.a.setEffectiveWeight(o); }
        for (const n of ['dung', 'di', 'chay']) if (A[n]) A[n].setEffectiveWeight(max(1e-4, this.w[n] * (1 - o))); if (A.di) A.di.time = this.phase * this.clips.di.duration; if (A.chay) A.chay.time = this.phase * this.clips.chay.duration;
        this.mixer.update(dt); this.lean = damp(this.lean, clamp(-m.turnRate * v * 0.018, -0.2, 0.2), 9, dt); this.root.position.copy(m.pos); this.root.rotation.set(0, m.heading, 0); this.turner.rotation.z = this.lean; shadowUnder(this, m);
      }
    }
    /** Bỏ phần tịnh tiến ngang của hông: di chuyển là việc của Motor, clip chỉ diễn tại chỗ. */
    function inPlace(clip) { const c = clip.clone(); for (const t of c.tracks) if (/(hips|pelvis|root)[^.]*\.position$/i.test(t.name)) { const a = t.values, n = a.length / 3; if (n < 2) continue; const up = 1, dx = a[(n - 1) * 3] - a[0], dz = a[(n - 1) * 3 + 2] - a[2]; for (let i = 0; i < n; i++) { const u = t.times[i] / c.duration; a[i * 3] -= dx * u; a[i * 3 + 2] -= dz * u; } } return c; }
    function skinnedBox(model) { const box = new THREE.Box3(), v = new THREE.Vector3(); model.traverse((o) => { if (!o.isMesh || !o.visible) return; const P = o.geometry.attributes.position, st = max(1, floor(P.count / 1500)); for (let i = 0; i < P.count; i += st) { if (o.isSkinnedMesh && o.getVertexPosition) o.getVertexPosition(i, v); else v.fromBufferAttribute(P, i); box.expandByPoint(v.applyMatrix4(o.matrixWorld)); } }); return box; }

    /* ───────── 10. MÁY QUAY: mỗi góc nhìn chỉ là một bộ số ───────── */
    // d = khoảng cách (lần chiều cao nhân vật), p = góc cúi (độ), y = độ cao điểm nhìn, s = lệch ngang, yaw = khoá hướng
    const VIEWS = {
      'theo-sau':  { ten: 'Theo sau',        d: 4.2, p: 16, y: 0.78, s: 0,    fov: 50, k: 9, follow: 0.85 },
      'qua-vai':   { ten: 'Qua vai',         d: 2.1, p: 8,  y: 0.92, s: 0.52, fov: 52, k: 12, follow: 2.2 },
      'tren-cao':  { ten: 'Trên cao',        d: 11,  p: 48, y: 0.45, s: 0,    fov: 30, k: 7, yaw: PI / 4 },
      'canh-ngang':{ ten: 'Cảnh ngang',      d: 7.5, p: 7,  y: 0.8,  s: 0,    fov: 34, k: 7, yaw: 0 },
      'mat-nhan-vat': { ten: 'Mắt nhân vật', d: 0.0, p: 0,  y: 0.88, s: 0,    fov: 64, k: 16, first: true, follow: 0 },
      'trien-lam': { ten: 'Xoay quanh',      d: 3.2, p: 9,  y: 0.55, s: 0,    fov: 38, k: 6, orbit: 0.5 },
      'dien-anh':  { ten: 'Điện ảnh',        d: 5,   p: 10, y: 0.65, s: 0,    fov: 40, k: 4, shot: true },
    };
    class CameraRig {
      constructor({ camera, world, view = 'theo-sau', yaw = PI, shots = [] } = {}) { this.camera = camera; this.world = world; this.shots = shots; this.yaw = yaw; this.goalYaw = yaw; this.pitchUser = 0; this.zoom = 1; this.cur = null; this.hold = 0; this.focus = new THREE.Vector3(); this.clip = 1; this._ray = new THREE.Raycaster(); this._basis = null; this.calm = reducedMotion(); this.setView(view); }
      setView(name) { if (!VIEWS[name]) throw new Error('Không có góc nhìn: ' + name); if (this.view && this.view !== name) this._basis = this.moveYaw(); this.view = name; this.pitchUser = 0; this.zoom = 1; const V = VIEWS[name]; if (V.yaw !== undefined) this.goalYaw = V.yaw; return this; }
      drag(dx, dy) { const V = VIEWS[this.view]; if (V.shot) return; this.goalYaw = wrap(this.goalYaw - dx * 0.0052); this.yaw = wrap(this.yaw - dx * 0.0052); this.pitchUser = clamp(this.pitchUser + dy * 0.0036 * (V.first ? -1 : 1), -0.6, 0.9); this.hold = 1.6; }
      wheel(dy) { this.zoom = clamp(this.zoom * exp(dy * 0.0011), 0.45, 2.2); }
      /** Góc gốc để đổi phím bấm thành hướng đi: "lên" = đi xa khỏi máy quay. */
      moveYaw() { return wrap(this.yaw + PI); }
      /** (ix, iy) từ phím/cần điều khiển: ix phải +, iy lên +. Trả hướng thế giới. */
      toWorld(ix, iy) {
        // vừa đổi góc nhìn mà còn giữ phím: giữ hệ hướng cũ, tránh nhân vật quay ngoắt giữa chừng
        if (this._basis !== null && hypot(ix, iy) < 0.05) this._basis = null; const a = this._basis ?? this.moveYaw(); return { x: sin(a) * iy - cos(a) * ix, z: cos(a) * iy + sin(a) * ix };
      }
      update(dt, m, actor) {
        const V = VIEWS[this.view], H = m.height; this.hold -= dt; const portrait = this.camera.aspect < 1 ? Math.pow(1 / this.camera.aspect, 0.65) : 1; // màn hình dọc hẹp ngang: lùi máy ra
        let want = { d: V.d * H * portrait * (V.first ? 1 : this.zoom), p: V.p * PI / 180 + this.pitchUser, y: V.y * H, s: V.s * H / portrait, fov: V.fov };
        if (V.orbit && this.hold < 0 && !this.calm) this.goalYaw = wrap(this.goalYaw + V.orbit * dt);
        if (V.follow && m.speed > 0.2 && this.hold < 0) { const behind = wrap(m.heading + PI), off = wrap(behind - this.goalYaw); if (abs(off) < 2.4) this.goalYaw = wrap(this.goalYaw + off * (1 - exp(-V.follow * dt * min(1, m.speed / m.walk)))); } // đi ngược về phía máy quay thì KHÔNG xoay, tránh chóng mặt
        if (V.shot && this.shots.length) { let best = this.shots[0], bd = Infinity; for (const s of this.shots) { const q = hypot(s.x - m.pos.x, s.z - m.pos.z) - (s === this.shot ? 1.5 : 0); if (q < bd) { bd = q; best = s; } } if (this.shot !== best) { if (this.shot) this._basis = this.moveYaw(); this.shot = best; } const dx = best.x - m.pos.x, dz = best.z - m.pos.z, h = hypot(dx, dz); this.goalYaw = atan2(dx, dz); want.d = hypot(h, best.y - m.pos.y - want.y); want.p = atan2(best.y - m.pos.y - want.y, h); want.fov = best.fov || clamp(70 - want.d * 3, 24, 50); }
        want.p = clamp(want.p, V.first ? -0.9 : -0.12, 1.45); const c = this.cur || (this.cur = { ...want }), k = this.calm ? 40 : V.k; for (const n in want) c[n] = damp(c[n], want[n], this.calm ? 40 : 5.5, dt); this.yaw = dampAngle(this.yaw, this.goalYaw, k, dt);
        const f = this.focus; if (!this._init) { f.copy(m.pos); this._init = 1; } f.x = damp(f.x, m.pos.x, V.first ? 60 : 18, dt); f.z = damp(f.z, m.pos.z, V.first ? 60 : 18, dt); f.y = damp(f.y, m.pos.y, m.grounded ? 10 : 4, dt); // trục Y theo chậm hơn: nhảy không làm máy quay giật
        const cp = cos(c.p), dir = _v.set(sin(this.yaw) * cp, sin(c.p), cos(this.yaw) * cp), rx = cos(this.yaw), rz = -sin(this.yaw), tx = f.x + rx * c.s, ty = f.y + c.y, tz = f.z + rz * c.s; let d = max(0.001, c.d);
        // có tường/cây chắn: kéo lại NHANH, nhả ra CHẬM
        let clip = 1; if (this.world.occluders.length && d > 0.3) { this._ray.set(_w.set(tx, ty, tz), dir); this._ray.far = d; const hit = this._ray.intersectObjects(this.world.occluders, true)[0]; if (hit) clip = clamp((hit.distance - 0.18) / d, 0.12, 1); } this.clip = damp(this.clip, clip, clip < this.clip ? 26 : 3, dt); d *= this.clip;
        const cam = this.camera; cam.position.set(tx + dir.x * d, ty + dir.y * d, tz + dir.z * d); const gy = this.world.groundAt(cam.position.x, cam.position.z, cam.position.y + 2) + 0.18; if (gy > cam.position.y && !V.first) cam.position.y = gy;
        if (d < 0.35 * H) { cam.position.set(tx + dir.x * d, ty + dir.y * d, tz + dir.z * d); cam.lookAt(cam.position.x - dir.x, cam.position.y - dir.y, cam.position.z - dir.z); } else cam.lookAt(tx, ty, tz);
        if (abs(cam.fov - c.fov) > 0.01) { cam.fov = c.fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); if (actor) actor.root.visible = cam.position.distanceTo(_w.set(m.pos.x, m.pos.y + H * 0.7, m.pos.z)) > H * 0.55;
      }
    }

    /* ───────── 11. ĐIỀU KHIỂN: phím, cần ảo, chạm để đi ───────── */
    class Input {
      constructor({ dom, rig, onTap = null, keys = true } = {}) {
        this.k = new Set(); this.stick = { x: 0, y: 0, id: null }; this.jump = false; this.runHeld = false; this.rig = rig; this.onTap = onTap; this.dom = dom; dom.style.touchAction = 'none'; const off = (this._off = []), on = (t, e, f, o) => { t.addEventListener(e, f, o); off.push(() => t.removeEventListener(e, f, o)); };
        const MAP = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run' }, typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
        if (keys) { on(window, 'keydown', (e) => { if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; if (MAP[e.code]) { this.k.add(MAP[e.code]); e.code.startsWith('Arrow') && e.preventDefault(); } if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { this.jump = !e.repeat || this.jump; e.preventDefault(); } }); on(window, 'keyup', (e) => MAP[e.code] && this.k.delete(MAP[e.code])); }
        on(window, 'blur', () => this.clear()); // chuyển thẻ khi đang giữ phím: không để nhân vật chạy mãi
        const ui = (this.ui = document.createElement('div')); ui.style.cssText = 'position:absolute;width:112px;height:112px;margin:-56px 0 0 -56px;border-radius:50%;border:2px solid rgba(255,255,255,.75);background:rgba(30,30,50,.18);display:none;pointer-events:none;z-index:5'; const nub = document.createElement('div'); nub.style.cssText = 'position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px;border-radius:50%;background:rgba(255,255,255,.9)'; ui.append(nub); (dom.parentElement || document.body).append(ui);
        const P = new Map(); on(dom, 'pointerdown', (e) => { const r = dom.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, st = e.pointerType !== 'mouse' && x < r.width * 0.45 && y > r.height * 0.35 && this.stick.id === null; P.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), st, moved: 0 }); try { dom.setPointerCapture(e.pointerId); } catch (_) { /* con trỏ giả lập */ } if (st) { this.stick.id = e.pointerId; ui.style.left = x + 'px'; ui.style.top = y + 'px'; } });
        on(dom, 'pointermove', (e) => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.moved = max(p.moved, hypot(e.clientX - p.x0, e.clientY - p.y0)); if (p.st) { if (p.moved > 6) ui.style.display = 'block'; let sx = (e.clientX - p.x0) / 46, sy = -(e.clientY - p.y0) / 46; const l = hypot(sx, sy); if (l > 1) { sx /= l; sy /= l; } this.stick.x = l < 0.16 ? 0 : sx; this.stick.y = l < 0.16 ? 0 : sy; this.stickFull = l > 1.55; nub.style.transform = `translate(${sx * 34}px,${-sy * 34}px)`; } else if (p.moved > 6) rig && rig.drag(dx, dy); p.x = e.clientX; p.y = e.clientY; });
        const up = (e) => { const p = P.get(e.pointerId); if (!p) return; P.delete(e.pointerId); if (p.st) { this.stick.x = this.stick.y = 0; this.stick.id = null; this.stickFull = false; ui.style.display = 'none'; } if (e.type === 'pointerup' && p.moved < 7 && performance.now() - p.t < 350 && this.onTap) { const r = dom.getBoundingClientRect(); this.onTap(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); } }; on(dom, 'pointerup', up); on(dom, 'pointercancel', up);
        on(dom, 'wheel', (e) => { rig && rig.wheel(e.deltaY); e.preventDefault(); }, { passive: false });
      }
      clear() { this.k.clear(); this.stick.x = this.stick.y = 0; this.runHeld = false; this.jump = false; }
      read() { const k = this.k; let x = (k.has('r') ? 1 : 0) - (k.has('l') ? 1 : 0) + this.stick.x, y = (k.has('u') ? 1 : 0) - (k.has('d') ? 1 : 0) + this.stick.y; const l = hypot(x, y); if (l > 1) { x /= l; y /= l; } const w = this.rig ? this.rig.toWorld(x, y) : { x, z: -y }, j = this.jump; this.jump = false; return { x: w.x, z: w.z, run: k.has('run') || this.runHeld || !!this.stickFull, jump: j, active: l > 0.05 }; }
      dispose() { this._off.forEach((f) => f()); this.ui.remove(); }
    }

    /* ───────── 12. HÀNH VI TỰ ĐỘNG: trả về intent giống hệt người chơi ───────── */
    const Behavior = {
      /** Đi tới một điểm (chạm bảng tương tác để dẫn nhân vật). done() gọi khi tới nơi hoặc bị kẹt. */
      goTo(x, z, { stop = 0.25, run = false, done } = {}) { let stuck = 0, end = false; return (m, dt) => { const dx = x - m.pos.x, dz = z - m.pos.z, d = hypot(dx, dz); stuck = m.speed < 0.12 ? stuck + dt : 0; if (!end && (d < stop || stuck > 0.9)) { end = true; done && done(d < stop); } if (end) return { x: 0, z: 0, done: true }; const k = clamp(d / (m.walk * 0.35), 0.3, 1); return { x: dx / d * k, z: dz / d * k, run: run && d > m.run * 0.6 }; }; },
      follow(target, { gap = 1.6 } = {}) { let go = false; return (m) => { const dx = target.pos.x - m.pos.x, dz = target.pos.z - m.pos.z, d = hypot(dx, dz); go = go ? d > gap : d > gap * 1.45; if (!go || d < 1e-3) return { x: 0, z: 0 }; const k = clamp((d - gap * 0.8) / gap, 0.35, 1); return { x: dx / d * k, z: dz / d * k, run: d > gap * 3 }; }; },
      path(points, { loop = true, wait = 0.8 } = {}) { let i = 0, t = 0; return (m, dt) => { const p = points[i]; if (!p) return { x: 0, z: 0 }; const dx = p[0] - m.pos.x, dz = p[1] - m.pos.z, d = hypot(dx, dz); if (d < 0.35) { t += dt; if (t > wait) { t = 0; i = loop ? (i + 1) % points.length : i + 1; } return { x: 0, z: 0 }; } const k = clamp(d / (m.walk * 0.4), 0.35, 1); return { x: dx / d * k, z: dz / d * k }; }; },
      wander(cx, cz, r, { rest = 2 } = {}) { let go = null, t = Math.random() * rest; return (m, dt) => { if (!go) { t -= dt; if (t > 0) return { x: 0, z: 0 }; const a = Math.random() * TAU, q = sqrt(Math.random()) * r; go = Behavior.goTo(cx + sin(a) * q, cz + cos(a) * q); } const i = go(m, dt); if (i.done) { go = null; t = rest * (0.6 + Math.random()); } return { x: i.x * 0.7, z: i.z * 0.7 }; }; },
    };

    /* ───────── 13. GHÉP LẠI ───────── */
    class Character {
      constructor({ scene, world, actor, name = '', ...motor }) { this.actor = actor; this.name = name; this.motor = new Motor({ world, height: actor.height, ...motor }); this.brain = null; scene.add(actor.root); }
      get pos() { return this.motor.pos; }
      play(n, o) { return this.actor.play(n, o); }
      update(dt, camera, intent) { // người chơi bấm phím thì giành lại quyền điều khiển từ hành vi tự động
        const tay = intent && hypot(intent.x || 0, intent.z || 0) > 0.01; if (tay) this.brain = null; const i = this.brain ? { ...this.brain(this.motor, dt), jump: intent && intent.jump } : intent || {}; this.motor.update(dt, i); this.actor.update(min(dt, 0.1), this.motor, camera); }
      setActor(actor) { const p = this.actor.root.parent; p.remove(this.actor.root); this.actor = actor; p.add(actor.root); }
      dispose() { this.actor.root.removeFromParent(); this.actor.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => { if (m.map && m.map !== _blobTex) m.map.dispose(); m.dispose(); }); }); }
    }
    const loadTexture = (url) => new Promise((ok, no) => new THREE.TextureLoader().load(url, ok, undefined, () => no(new Error('Không tải được ảnh: ' + String(url).slice(0, 120)))));

    /** Cho kiem_tra.py đo đạc: tự bước thời gian thay vì chờ khung hình. */
    function exposeTest({ character, rig, camera, renderer, scene, others = [], pause }) {
      window.TKTest = { TK: api, THREE, character, rig, camera, renderer, scene, pause,
        step(dt, intent) { character.update(dt, camera, intent); for (const o of others) o.update(dt, camera); rig.update(dt, character.motor, character.actor); },
        render() { renderer.render(scene, camera); return true; } };
    }

    const api = { version: '1.0', DIRS, VIEWS, PUPPETS, EMOTES, Spring, World, Motor, PuppetActor, SpriteActor, PaperActor, RigActor, CameraRig, Input, Behavior, Character, footCurve, viewAngle, viewDir, pickRow, measureClipSpeed, blobShadow, loadTexture, exposeTest, util: { clamp, lerp, damp, dampAngle, wrap, smooth, frac } };
    return api;
  };
});
