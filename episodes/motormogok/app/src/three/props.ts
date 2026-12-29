import * as THREE from "three";
import { bake, box, cyl, glow, mat, mesh, sph, textPlane, tube } from "./util";

export function makePlane() {
  const root = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: "#b8261a", roughness: 0.45, metalness: 0.15 });
  const dark = mat("#1a1d28", 0.6);
  const yellow = mat("#d89c24", 0.5);
  const lineM = mat("#2a0f0c", 0.6);
  const shell = new THREE.Group();
  root.add(shell);

  // fuselage (nose = +z)
  const prof: [number, number][] = [[0.06, -4.6], [0.3, -3.8], [0.58, -2.4], [0.82, -0.9], [0.92, 0.4], [0.9, 1.8], [0.75, 2.9], [0.6, 3.35], [0, 3.4]];
  const fus = mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 40), paint, 0, 0, 0, shell);
  fus.rotation.x = Math.PI / 2;
  const ring = (z: number, r: number, m: THREE.Material, t = 0.015) => mesh(new THREE.TorusGeometry(r, t, 6, 48), m, 0, 0, z, shell);
  ring(-2.4, 0.585, lineM);
  ring(-0.9, 0.825, lineM);
  ring(2.3, 0.855, lineM);
  const band = mesh(new THREE.CylinderGeometry(0.535, 0.465, 0.3, 40, 1, true), yellow, 0, 0, -2.8, shell);
  band.rotation.x = Math.PI / 2;
  // nose cone
  const nose = mesh(new THREE.ConeGeometry(0.6, 0.85, 32), mat("#77702a", 0.45), 0, 0, 3.8, shell);
  nose.rotation.x = Math.PI / 2;
  nose.userData.nose = true;
  // rivets
  const riv = mat("#3a1510", 0.4, undefined, 1, 0.4);
  for (let i = 0; i < 26; i++) {
    const z = -2 + i * 0.18;
    const r = z < -0.9 ? 0.58 + ((z + 2.4) / 1.5) * 0.24 : z < 0.4 ? 0.82 + ((z + 0.9) / 1.3) * 0.1 : 0.915;
    [0.55, -0.55, 1.35, -1.35].forEach((a) => sph(0.018, riv, Math.sin(a) * r, Math.cos(a) * r, z, shell, 6));
  }
  // exhausts
  [-1, 1].forEach((s) => {
    for (let i = 0; i < 5; i++) box(0.12, 0.12, 0.2, dark, s * 0.88, 0.12, 1.55 + i * 0.25, shell);
  });
  // hatch & antenna
  cyl(0.14, 0.14, 0.05, mat("#8a7a20"), 0, 0.89, 2.1, shell);
  sph(0.09, dark, 0, 0.92, 1.45, shell, 8);

  // wings
  const wing = (s: number) => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 1.5);
    sh.lineTo(s * 5.4, 0.75);
    sh.quadraticCurveTo(s * 6, 0.4, s * 5.4, 0.05);
    sh.lineTo(0, -0.55);
    sh.closePath();
    const w = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 }), paint, 0, -0.3, 0, shell);
    w.rotation.x = Math.PI / 2;
    box(3.4, 0.012, 0.75, dark, s * 2.65, -0.25, 0.3, shell);
    box(4.6, 0.02, 0.14, yellow, s * 2.8, -0.25, 1.22, shell).rotation.y = s * 0.133;
    for (let i = 1; i < 6; i++) box(0.015, 0.012, 1.1, lineM, s * i * 0.85, -0.245, 0.5, shell);
    box(4.5, 0.012, 0.015, lineM, s * 2.7, -0.245, -0.02, shell);
    // tailplane
    const t = box(1.9, 0.08, 0.7, paint, s * 0.95, 0.05, -3.9, shell);
    t.rotation.y = s * 0.12;
    // gear
    tube([[s * 1.4, -0.35, 0.6], [s * 1.55, -1.1, 0.75]], 0.07, dark, shell);
    const wh = cyl(0.28, 0.28, 0.2, mat("#15151a"), s * 1.56, -1.2, 0.77, shell);
    wh.rotation.z = Math.PI / 2;
  };
  wing(1);
  wing(-1);
  // fin
  const fin = new THREE.Shape();
  fin.moveTo(-3.1, 0.3);
  fin.lineTo(-4.0, 2.0);
  fin.quadraticCurveTo(-4.5, 2.35, -4.7, 1.8);
  fin.lineTo(-4.6, 0);
  fin.closePath();
  const fm = mesh(new THREE.ExtrudeGeometry(fin, { depth: 0.09, bevelEnabled: false }), paint, 0.045, 0, 0, shell);
  fm.rotation.y = -Math.PI / 2;

  // decals
  const decals = new THREE.Group();
  root.add(decals);
  const n27: THREE.Object3D[] = [], kilat: THREE.Object3D[] = [];
  [-1, 1].forEach((s) => {
    const a = textPlane("27", 0.9, 0.65, "#f4eee0", null, "bold 300px Arial");
    a.position.set(s * 0.76, 0.12, -1.75);
    a.rotation.y = (s * Math.PI) / 2 + s * -0.16;
    decals.add(a);
    n27.push(a);
    const k = textPlane("KILAT", 1.25, 0.36, "#e8b83a", null, "bold 130px Georgia");
    k.position.set(s * 0.95, 0.4, 0.7);
    k.rotation.set(-0.42, (s * Math.PI) / 2, 0, "YXZ");
    decals.add(k);
    kilat.push(k);
  });

  // cockpit floor / interior
  box(1.1, 0.06, 1.9, mat("#3a2418"), 0, 0.9, 0.55, shell);
  box(0.8, 0.35, 0.12, mat("#4a3020"), 0, 1.05, 2.3 - 0.75, shell).visible = false;

  // canopy frame + glass
  const canopy = new THREE.Group();
  root.add(canopy);
  const frame = new THREE.MeshStandardMaterial({ color: "#c62c20", roughness: 0.4 });
  const arch = (z: number, w: number, h: number) =>
    tube([[-w, 0.55, z], [-w * 0.93, 0.55 + h * 0.65, z], [-w * 0.5, 0.55 + h * 0.95, z], [0, 0.55 + h, z], [w * 0.5, 0.55 + h * 0.95, z], [w * 0.93, 0.55 + h * 0.65, z], [w, 0.55, z]], 0.05, frame, canopy, 32);
  arch(1.55, 0.82, 1.45);
  arch(0.45, 0.85, 1.55);
  arch(-0.55, 0.78, 1.3);
  [-1, 1].forEach((s) => {
    tube([[s * 0.82, 0.57, 1.55], [s * 0.85, 0.57, 0.45], [s * 0.78, 0.57, -0.55]], 0.05, frame, canopy);
    tube([[s * 0.42, 1.93, 1.55], [s * 0.44, 2.02, 0.45], [s * 0.4, 1.78, -0.55]], 0.04, frame, canopy);
  });
  const glassM = new THREE.MeshStandardMaterial({ color: "#cfe8ff", transparent: true, opacity: 0.13, roughness: 0.05, metalness: 0.6, side: THREE.DoubleSide, depthWrite: false });
  const glass = mesh(new THREE.CylinderGeometry(0.81, 0.83, 2.1, 32, 1, true, -Math.PI / 2, Math.PI), glassM, 0, 0.55, 0.5, canopy, false);
  glass.rotation.x = -Math.PI / 2;
  glass.scale.z = 1.75;

  // propeller
  const prop = new THREE.Group();
  prop.position.z = 3.95;
  root.add(prop);
  [0, 1, 2].forEach((i) => {
    const b = new THREE.Group();
    b.rotation.z = (i * Math.PI * 2) / 3;
    prop.add(b);
    const bl = sph(1, mat("#17120f"), 0, 1.15, 0, b, 12);
    bl.scale.set(0.12, 1.1, 0.025);
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.2, 40), new THREE.MeshBasicMaterial({ color: "#ddd", transparent: true, opacity: 0.07, depthWrite: false }));
  prop.add(disc);

  // cracks
  const cracks = new THREE.Group();
  const cm = new THREE.LineBasicMaterial({ color: "#eaf6ff", transparent: true, opacity: 0.9 });
  const crack = (x: number, y: number, r: number) => {
    const p: number[] = [];
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * 6.28, l = r * (0.7 + ((i * 7) % 5) / 8);
      p.push(x, y, 1.62, x + Math.cos(a) * l, y + Math.sin(a) * l, 1.62);
      for (const k of [0.3, 0.55]) {
        const b = ((i + 1) / 13) * 6.28;
        p.push(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k, 1.62, x + Math.cos(b) * r * k, y + Math.sin(b) * r * k, 1.62);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    cracks.add(new THREE.LineSegments(g, cm));
  };
  crack(0.3, 0.95, 0.42);
  crack(-0.35, 1.65, 0.26);
  root.add(cracks);

  return {
    root,
    canopy,
    cracks,
    prop,
    nose,
    paint(body: string, frameC = body, decal: "27" | "kilat" = "27") {
      paint.color.set(body);
      frame.color.set(frameC);
      n27.forEach((o) => (o.visible = decal === "27"));
      kilat.forEach((o) => (o.visible = decal === "kilat"));
    },
  };
}

export function makeDrone() {
  const g = new THREE.Group();
  const black = mat("#14141c", 0.35, undefined, 1, 0.5);
  sph(0.55, black, 0, 0, 0, g).scale.set(1, 0.7, 1);
  const r = mesh(new THREE.TorusGeometry(0.42, 0.1, 10, 28), mat("#c4281c", 0.4, "#801000", 0.6), 0, 0, 0.35, g);
  r.scale.y = 0.75;
  sph(0.17, mat("#200", 0.1, "#ff3018", 1.5), 0, 0, 0.47, g, 12);
  [-1, 1].forEach((s) => {
    tube([[s * 0.4, 0.1, 0], [s * 1.1, 0.45, 0], [s * 1.8, 0.25, 0]], 0.07, black, g);
    tube([[s * 0.35, -0.2, 0], [s * 0.85, -0.45, 0.1], [s * 0.95, -1.05, 0.1]], 0.05, black, g);
    const blade = box(1.4, 0.02, 0.12, black, s * 1.8, 0.35, 0, g);
    blade.userData.spin = true;
    blade.userData.keep = true;
  });
  return g;
}

export function makeBike() {
  const g = new THREE.Group();
  const green = mat("#14603a", 0.25, undefined, 1, 0.4);
  const blk = mat("#101014", 0.5);
  const chrome = mat("#c9ccd2", 0.2, undefined, 1, 0.9);
  [-0.75, 0.75].forEach((x) => {
    mesh(new THREE.TorusGeometry(0.34, 0.09, 10, 28), blk, x, 0.43, 0, g);
    mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 24), chrome, x, 0.43, 0, g);
    const f = mesh(new THREE.TorusGeometry(0.47, 0.07, 8, 24, Math.PI * 0.7), green, x, 0.43, 0, g);
    f.rotation.z = Math.PI * 0.15;
  });
  const tank = sph(0.42, green, -0.15, 0.78, 0, g);
  tank.scale.set(1.5, 0.6, 0.6);
  box(0.9, 0.12, 0.34, blk, -0.45, 1.0, 0, g);
  tube([[0.75, 0.43, 0], [0.55, 1.05, 0], [0.48, 1.35, 0]], 0.07, chrome, g);
  tube([[0.45, 1.34, -0.35], [0.5, 1.36, 0], [0.45, 1.34, 0.35]], 0.04, blk, g);
  sph(0.15, mat("#fff6d0", 0.2, "#ffe9a0", 1.6), 0.66, 1.18, 0, g);
  const gl = glow("#ffe4a0", 0.9, 0.5);
  gl.position.set(0.85, 1.18, 0);
  g.add(gl);
  tube([[-0.75, 0.43, 0.2], [0, 0.5, 0.22], [0.45, 0.85, 0]], 0.07, chrome, g);
  return bake(g) as THREE.Group;
}
