// The cinema camera, modelled in code (no model files to download).
// Lens axis is +z. Every separable part is a group with a `spread` distance
// that the explode amount multiplies.
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const std = (color, metalness, roughness, extra) =>
  new T.MeshStandardMaterial({ color, metalness, roughness, ...extra });

const mat = {
  body: std(0x3a3d44, 0.6, 0.38),
  panel: std(0x24262b, 0.45, 0.5),
  rubber: std(0x18191c, 0.1, 0.68),
  steel: std(0xb9bec6, 1, 0.24),
  dark: std(0x4a4e57, 0.95, 0.3),
  red: std(0xe3261b, 0.75, 0.28),
  white: new T.MeshBasicMaterial({ color: 0xffffff }),
  tally: new T.MeshBasicMaterial({ color: 0xff3b2e }),
};

const mesh = (geo, m, x = 0, y = 0, z = 0) => {
  const o = new T.Mesh(geo, m);
  o.position.set(x, y, z);
  return o;
};
const box = (w, h, d, r, m, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z);

// tube around z: profile is [radius, z] pairs
const lathe = (profile, m, seg = 72) => {
  const g = new T.LatheGeometry(profile.map(([r, z]) => new T.Vector2(r, z)), seg);
  g.rotateX(Math.PI / 2);
  return new T.Mesh(g, m);
};
const ring = (ri, ro, z0, z1, m, b = 0.018) =>
  lathe([[ri, z0], [ro - b, z0], [ro, z0 + b], [ro, z1 - b], [ro - b, z1], [ri, z1], [ri, z0]], m);

const knurl = (radius, z, len, count, m, h = 0.035) => {
  const g = new T.BoxGeometry(h, (Math.PI * 2 * radius) / count * 0.55, len);
  const inst = new T.InstancedMesh(g, m, count);
  const d = new T.Object3D();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    d.position.set(Math.cos(a) * radius, Math.sin(a) * radius, z);
    d.rotation.z = a;
    d.updateMatrix();
    inst.setMatrixAt(i, d.matrix);
  }
  return inst;
};

const lenses = [];
const glass = (r, bulge, tint, film) => {
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const x = (i / 14) * r;
    pts.push([x, bulge * (1 - (x / r) ** 2) + 0.02]);
  }
  for (let i = 14; i >= 0; i--) {
    const x = (i / 14) * r;
    pts.push([x, -bulge * 0.45 * (1 - (x / r) ** 2) - 0.02]);
  }
  const m = new T.MeshPhysicalMaterial({
    color: tint, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.6, blending: T.AdditiveBlending,
    iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessMinimum: film, iridescenceThicknessMaximum: film + 160,
    specularIntensity: 1, envMapIntensity: 1.5, depthWrite: false,
  });
  lenses.push(m);
  return lathe(pts, m, 56);
};

// nine-blade iris drawn in a shader so the blades overlap like the real thing
const irisMaterial = () => new T.ShaderMaterial({
  side: T.DoubleSide,
  uniforms: { open: { value: 0.35 } },
  vertexShader: `varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `
    varying vec2 p; uniform float open;
    void main(){
      float a = open * .62, turn = open * 1.5, hit = -1., edge = 0.;
      for (int i = 0; i < 9; i++) {
        float t = (float(i) / 9.) * 6.2831853 + turn, u = t + 6.2831853 / 9.;
        float d = dot(p, vec2(cos(t), sin(t))) - a;
        float e = dot(p, vec2(cos(u), sin(u))) - a;
        if (d > 0. && e <= 0.) { hit = float(i); edge = d; }
      }
      if (hit < 0.) discard;
      float sheen = .5 + .5 * cos(hit * 2.1 + atan(p.y, p.x) * 2.);
      vec3 c = mix(vec3(.018), vec3(.16,.165,.18), sheen * .6);
      c += vec3(.55) * smoothstep(.012, .0, edge);
      c *= .55 + .45 * smoothstep(0., .12, edge);
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
});

const canvasTexture = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return [c.getContext("2d"), t];
};

const cover = (ctx, img, x, y, w, h) => {
  const s = Math.max(w / img.width, h / img.height), iw = w / s, ih = h / s;
  ctx.drawImage(img, (img.width - iw) / 2, (img.height - ih) / 2, iw, ih, x, y, w, h);
};

export function buildCamera() {
  const root = new T.Group();
  const parts = [];
  const part = (spread, ...kids) => {
    const g = new T.Group();
    if (kids.length) g.add(...kids);
    g.userData.spread = spread;
    parts.push(g);
    root.add(g);
    return g;
  };

  /* ---------- body ---------- */
  const body = part(-0.9);
  body.add(
    box(2.1, 1.9, 2.3, 0.14, mat.body, 0, 0, -1.2),
    box(2.16, 1.2, 1.5, 0.08, mat.panel, 0, -0.1, -1.25),
    box(1.5, 1.5, 0.12, 0.05, mat.dark, 0, 0, -0.04),
    box(1.5, 1.25, 0.75, 0.1, mat.rubber, 0, 0, -2.65), // battery
    box(1.2, 0.07, 0.05, 0.02, mat.red, 0, 0.35, -3.03),
  );
  // vents on the right side
  const vents = new T.InstancedMesh(new T.BoxGeometry(0.04, 0.72, 0.045), mat.rubber, 12);
  const d = new T.Object3D();
  for (let i = 0; i < 12; i++) { d.position.set(1.085, -0.1, -0.75 - i * 0.09); d.updateMatrix(); vents.setMatrixAt(i, d.matrix); }
  body.add(vents);
  // screws
  const screw = new T.CylinderGeometry(0.045, 0.045, 0.03, 6);
  const screws = new T.InstancedMesh(screw, mat.steel, 8);
  let n = 0;
  for (const x of [-0.9, 0.9]) for (const y of [-0.8, 0.8]) {
    d.position.set(x, y, -0.04); d.rotation.set(Math.PI / 2, 0, 0); d.updateMatrix(); screws.setMatrixAt(n++, d.matrix);
    d.position.set(x * 1.17, y * 0.9, -0.3); d.rotation.set(0, 0, Math.PI / 2); d.updateMatrix(); screws.setMatrixAt(n++, d.matrix);
  }
  body.add(screws);
  // top handle
  body.add(
    box(0.26, 0.5, 0.26, 0.06, mat.dark, 0, 1.15, -0.5),
    box(0.26, 0.5, 0.26, 0.06, mat.dark, 0, 1.15, -1.95),
    box(0.4, 0.26, 2.3, 0.12, mat.rubber, 0, 1.45, -1.15),
    mesh(new T.SphereGeometry(0.075, 16, 12), mat.tally, 0, 1.47, 0.02),
  );
  // rods and baseplate
  const rod = new T.CylinderGeometry(0.075, 0.075, 4.1, 20).rotateX(Math.PI / 2);
  body.add(
    mesh(rod, mat.steel, -0.42, -1.2, 0.35), mesh(rod, mat.steel, 0.42, -1.2, 0.35),
    box(1.5, 0.3, 1.5, 0.08, mat.dark, 0, -1.1, -1.1),
  );
  // name plate on the right side
  const [nctx, ntex] = canvasTexture(512, 128);
  const plate = () => {
    nctx.fillStyle = "#e3261b"; nctx.fillRect(0, 0, 512, 128);
    nctx.fillStyle = "#fff"; nctx.font = "900 104px Archivo, Arial"; nctx.textAlign = "center"; nctx.textBaseline = "middle";
    nctx.fillText("RUDRA", 256, 70, 460); ntex.needsUpdate = true;
  };
  plate();
  document.fonts?.ready.then(plate);
  const np = mesh(new T.PlaneGeometry(0.92, 0.23), std(0xffffff, 0.1, 0.5, { map: ntex }), 1.056, 0.68, -1.2);
  np.rotation.y = Math.PI / 2;
  body.add(np);

  /* ---------- flip-out monitor on the left side ---------- */
  const [lctx, ltex] = canvasTexture(768, 512);
  const monitor = new T.Group();
  monitor.position.set(-1.32, 0.12, -1.1);
  monitor.rotation.y = -Math.PI / 2;
  const face = mesh(new T.PlaneGeometry(2.1, 1.4), new T.MeshBasicMaterial({ map: ltex, toneMapped: false }), 0, 0, 0.085);
  monitor.add(box(2.28, 1.58, 0.16, 0.07, mat.rubber, 0, 0, 0), face);
  body.add(monitor, box(0.3, 0.3, 0.3, 0.05, mat.dark, -1.12, 0.12, -1.1));

  let shot = null, tint = null;
  const drawMonitor = () => {
    const c = lctx;
    c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
    c.fillStyle = "#222"; c.fillRect(0, 0, 768, 512);
    if (shot) cover(c, shot, 0, 0, 768, 512);
    if (tint) {
      c.globalCompositeOperation = "soft-light"; c.fillStyle = "#fff"; c.globalAlpha = 0.35; c.fillRect(0, 0, 768, 512);
      c.globalCompositeOperation = "overlay"; c.fillStyle = tint; c.globalAlpha = 0.62; c.fillRect(0, 0, 768, 512);
      c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
    }
    c.strokeStyle = "#fff"; c.lineWidth = 4;
    for (const [x, y, sx, sy] of [[50, 50, 1, 1], [718, 50, -1, 1], [50, 462, 1, -1], [718, 462, -1, -1]]) {
      c.beginPath(); c.moveTo(x + 60 * sx, y); c.lineTo(x, y); c.lineTo(x, y + 60 * sy); c.stroke();
    }
    c.fillStyle = "#ff3b2e"; c.beginPath(); c.arc(92, 92, 13, 0, 7); c.fill();
    ltex.needsUpdate = true;
  };
  drawMonitor();

  /* ---------- sensor: shows the videos ---------- */
  const [sctx, stex] = canvasTexture(1024, 640);
  sctx.fillStyle = "#0c0b0d"; sctx.fillRect(0, 0, 1024, 640);
  const sensorFace = mesh(new T.PlaneGeometry(1.0, 0.625), new T.MeshBasicMaterial({ map: stex, toneMapped: false }), 0, 0, 0.061);
  const wall = mesh(new T.PlaneGeometry(8, 8), new T.MeshBasicMaterial({ color: 0x0c0b0d, toneMapped: false }), 0, 0, -0.05);
  wall.visible = false;
  const sensor = part(0.15, wall, box(1.18, 0.8, 0.07, 0.03, mat.steel, 0, 0, 0.022), sensorFace);

  /* ---------- lens ---------- */
  part(0.7, ring(0.62, 0.74, 0.1, 0.24, mat.steel), ring(0.62, 0.88, 0.24, 0.62, mat.body), knurl(0.885, 0.43, 0.22, 60, mat.rubber));
  part(1.25, glass(0.6, 0.12, 0x02080c, 260), ring(0.6, 0.68, -0.05, 0.05, mat.steel)).userData.base = 0.5;

  const irisMat = irisMaterial();
  const iris = part(1.75, mesh(new T.CircleGeometry(0.64, 64), irisMat, 0, 0, 0), ring(0.63, 0.76, -0.05, 0.05, mat.red));
  iris.userData.base = 0.78;

  part(2.35,
    ring(0.7, 0.92, 0.66, 1.5, mat.body), ring(0.7, 0.955, 0.7, 0.76, mat.red),
    knurl(0.94, 0.98, 0.26, 64, mat.dark, 0.06), knurl(0.93, 1.32, 0.2, 80, mat.rubber));
  part(3.0, glass(0.74, 0.16, 0x07030c, 380), ring(0.74, 0.82, -0.05, 0.05, mat.steel)).userData.base = 1.3;
  part(3.5, ring(0.84, 1.0, 1.5, 1.95, mat.body), ring(0.84, 1.015, 1.9, 1.96, mat.steel), glass(0.85, 0.2, 0x0c0603, 460).translateZ(1.74));

  /* ---------- matte box ---------- */
  const frame = (w, h, r) => {
    const s = new T.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y).lineTo(x + w - r, y).quadraticCurveTo(x + w, y, x + w, y + r).lineTo(x + w, y + h - r)
      .quadraticCurveTo(x + w, y + h, x + w - r, y + h).lineTo(x + r, y + h).quadraticCurveTo(x, y + h, x, y + h - r)
      .lineTo(x, y + r).quadraticCurveTo(x, y, x + r, y);
    return s;
  };
  const shell = frame(2.7, 2.16, 0.16);
  shell.holes.push(frame(2.34, 1.8, 0.1));
  const hood = new T.Mesh(new T.ExtrudeGeometry(shell, { depth: 0.62, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 6 }), mat.panel);
  hood.position.z = 2.02;
  const back = frame(2.6, 2.06, 0.14);
  back.holes.push(new T.Path().absarc(0, 0, 0.98, 0, Math.PI * 2, true));
  const plateBack = new T.Mesh(new T.ExtrudeGeometry(back, { depth: 0.06, bevelEnabled: false, curveSegments: 48 }), mat.rubber);
  plateBack.position.z = 1.98;
  const flap = box(2.66, 0.045, 1.0, 0.02, mat.panel, 0, 1.3, 2.98);
  flap.rotation.x = -0.36;
  const matte = part(4.5, hood, plateBack, flap, box(0.5, 0.3, 0.3, 0.05, mat.dark, 0, -1.16, 2.2));

  // rings built at their real z keep base 0; discs carry their own
  for (const p of parts) p.position.z = p.userData.base ||= 0;

  return {
    root, parts, body, sensor, iris, matte,
    set(explode, open) {
      for (const p of parts) p.position.z = p.userData.base + p.userData.spread * explode;
      irisMat.uniforms.open.value = open;
    },
    // inside the lens: clear the glare and black out the set around the sensor
    dive(t, inside) { for (const m of lenses) m.opacity = 0.6 * (1 - t) ** 2; wall.visible = inside; },
    setShot(img) { shot = img; drawMonitor(); },
    setTint(c) { tint = c; drawMonitor(); },
    setWall(images) {
      sctx.fillStyle = "#0c0b0d"; sctx.fillRect(0, 0, 1024, 640);
      const cols = 4, rows = 2, w = 1024 / cols, h = 640 / rows;
      for (let i = 0; i < cols * rows; i++) {
        const img = images[i % images.length];
        if (img) cover(sctx, img, (i % cols) * w + 4, Math.floor(i / cols) * h + 4, w - 8, h - 8);
      }
      stex.needsUpdate = true;
    },
  };
}

// softboxes for reflections
export function studio(renderer) {
  const s = new T.Scene();
  s.background = new T.Color(0x0a0a0b);
  const lamp = (w, h, power, x, y, z, color = 0xffffff) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  lamp(7, 3, 9, 0, 7, 2);
  lamp(1.6, 8, 12, -7, 1, 3);
  lamp(1.2, 8, 9, 7, 2, 2);
  lamp(5, 1, 5, 2, -5, 5);
  lamp(3, 3, 5, 4, 4, 8);
  lamp(10, 2, 2.2, 0, -1, 10);
  lamp(6, 4, 3, 0, 1, -8);
  const pm = new T.PMREMGenerator(renderer);
  const env = pm.fromScene(s, 0.03).texture;
  pm.dispose();
  return env;
}
