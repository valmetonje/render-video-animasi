import * as THREE from "three";
import { box, cyl, mat, mesh, rnd, sph, tube } from "./util";

export type Face = "normal" | "happy" | "squint" | "angry" | "wow" | "talk";
export type Kind = "boy" | "girl" | "granny" | "oldman" | "ojek" | "cowboy" | "butler" | "lady" | "boater" | "kid";

/** Model height (feet to top of head) */
export const H = 2.55;

export interface Actor {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  arms: THREE.Group[];
  legs: THREE.Group[];
  parts: Record<string, THREE.Object3D>;
  face: (f: Face) => void;
}

const outlineMat = new THREE.MeshBasicMaterial({ color: "#2a1710", side: THREE.BackSide });
function outline(m: THREE.Mesh, s = 1.045) {
  const o = new THREE.Mesh(m.geometry, outlineMat);
  o.scale.setScalar(s);
  m.add(o);
}

export function makeActor(kind: Kind): Actor {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const parts: Record<string, THREE.Object3D> = {};
  const skinC = { boy: "#c4906a", girl: "#e0b696", granny: "#dcb092", oldman: "#d9ab8a", ojek: "#a9683f", cowboy: "#c98d63", butler: "#efd0b4", lady: "#e2a982", boater: "#d8a076", kid: "#e3b28a" }[kind];
  const skin = mat(skinC, 0.65);
  const limb = mat(kind === "butler" || kind === "oldman" ? "#1b1b26" : "#4a2517", 0.7);
  const group = (name: string, p: THREE.Object3D = body) => {
    const g = new THREE.Group();
    p.add(g);
    parts[name] = g;
    return g;
  };

  // legs
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.17, 0.95, 0);
    body.add(g);
    tube([[0, 0, 0], [s * 0.04, -0.45, 0.02], [s * 0.05, -0.86, 0]], 0.042, limb, g);
    const shoe = sph(0.11, mat(kind === "girl" || kind === "granny" ? "#a5562a" : kind === "boy" ? "#2c4a4a" : "#241712"), s * 0.06, -0.88, 0.07, g, 14);
    shoe.scale.set(1, 0.65, 1.5);
    return g;
  });

  // arms
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.32, 1.42, 0);
    body.add(g);
    tube([[0, 0, 0], [s * 0.22, -0.18, 0], [s * 0.3, -0.5, 0.02], [s * 0.26, -0.72, 0.06]], 0.045, limb, g);
    sph(0.075, kind === "ojek" ? mat("#222") : skin, s * 0.26, -0.75, 0.06, g, 10);
    return g;
  });

  const torso = (color: string, parent: THREE.Object3D = body) => {
    const t = mesh(
      new THREE.LatheGeometry(
        [[0, 0.82], [0.28, 0.84], [0.37, 0.96], [0.38, 1.15], [0.32, 1.38], [0.22, 1.55], [0, 1.6]].map(([x, y]) => new THREE.Vector2(x, y)),
        24,
      ),
      mat(color, 0.7),
      0, 0, 0, parent,
    );
    outline(t, 1.03);
    return t;
  };
  const skirt = (color: string, bottom = 0.55, r = 0.56) => {
    const s = mesh(new THREE.CylinderGeometry(0.3, r, 1.12 - bottom, 28, 1), mat(color, 0.8), 0, (1.12 + bottom) / 2, 0, body);
    outline(s, 1.02);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      tube([[Math.sin(a) * 0.31, 1.1, Math.cos(a) * 0.31], [Math.sin(a) * r, bottom + 0.01, Math.cos(a) * r]], 0.012, mat("#0f5f6c"), body, 4);
    }
  };
  const collar = () => {
    const c = mesh(new THREE.TorusGeometry(0.3, 0.085, 10, 28), mat("#f2ead8", 0.9), 0, 1.55, 0, body);
    c.rotation.x = Math.PI / 2;
  };

  if (kind === "boy") {
    const bare = group("bare");
    torso(skinC, bare);
    const sh = cyl(0.385, 0.33, 0.3, mat("#c8382a"), 0, 0.98, 0, bare, 24);
    sh.scale.setScalar(1.02);
    sph(0.022, limb, 0, 1.2, 0.385, bare, 8);
    const jacket = group("jacket");
    torso("#8a4a20", jacket);
    box(0.03, 0.55, 0.02, mat("#4d2a12"), 0, 1.17, 0.38, jacket);
    box(0.17, 0.12, 0.03, mat("#6e3a18"), -0.18, 1.1, 0.34, jacket);
    collar();
    const tail = group("scarf");
    box(0.17, 0.7, 0.05, mat("#f2ead8", 0.9), 0.1, 1.15, -0.42, tail);
  } else if (kind === "girl" || kind === "granny" || kind === "kid") {
    torso("#d79a22");
    box(0.18, 0.46, 0.04, mat("#f4efe2"), 0, 1.27, 0.34, body).rotation.x = -0.12;
    skirt("#16808c", kind === "granny" ? 0.3 : 0.55, kind === "granny" ? 0.66 : 0.56);
  } else if (kind === "lady") {
    torso("#c98a86");
    skirt("#c98a86", 0.12, 0.6);
    const r = rnd(5);
    for (let i = 0; i < 60; i++) {
      const a = r() * 6.28, y = 0.2 + r() * 0.8, rr = 0.3 + (1.12 - y) * 0.3;
      sph(0.022, mat("#f4ddd2"), Math.sin(a) * rr, y, Math.cos(a) * rr, body, 6);
    }
  } else if (kind === "oldman") {
    torso("#1f4a86");
    cyl(0.37, 0.43, 0.3, mat("#1f4a86"), 0, 0.9, 0, body, 24);
    for (let i = 0; i < 4; i++) box(0.18, 0.03, 0.03, mat("#e8e0cc"), 0, 1.4 - i * 0.13, 0.37, body);
  } else if (kind === "ojek") {
    torso("#1d7a43");
    box(0.6, 0.07, 0.03, mat("#dfe8df"), 0, 1.18, 0.37, body);
  } else if (kind === "butler") {
    torso("#1c2238");
    box(0.2, 0.48, 0.04, mat("#f4efe2"), 0, 1.3, 0.34, body).rotation.x = -0.12;
    box(0.22, 0.07, 0.05, mat("#111"), 0, 1.5, 0.34, body);
  } else {
    torso(kind === "cowboy" ? "#6a3f22" : "#b98a6a");
    collar();
  }

  // ---------- head ----------
  const head = new THREE.Group();
  head.position.y = 1.97;
  head.scale.setScalar(0.92);
  body.add(head);
  const skull = sph(0.55, skin, 0, 0, 0, head, 36);
  outline(skull, 1.035);

  const faces: Record<Face, THREE.Group> = {} as Record<Face, THREE.Group>;
  const fg = (n: Face) => (faces[n] = group("face_" + n, head));
  const white = mat("#ffffff", 0.35, "#777777", 0.35);
  const black = mat("#140a08", 0.4);
  const eyes = (g: THREE.Group, r = 0.155, pupil = true) => {
    [-1, 1].forEach((s) => {
      const o = sph(r + 0.016, black, s * 0.17, 0.05, 0.485, g, 20);
      o.scale.z = 0.3;
      const w = sph(r, white, s * 0.17, 0.05, 0.505, g, 20);
      w.scale.z = 0.34;
      if (pupil) sph(0.034, black, s * 0.14, 0.04, 0.558, g, 10);
    });
  };
  const line = (g: THREE.Group, pts: [number, number, number][], r = 0.016) => tube(pts, r, black, g, 10);
  const smile = (g: THREE.Group) => line(g, [[-0.1, -0.21, 0.51], [0, -0.25, 0.5], [0.1, -0.21, 0.51]]);
  const openMouth = (g: THREE.Group, sx: number, sy: number) => {
    const m = sph(0.09, mat("#4a0f0c"), 0, -0.24, 0.485, g, 16);
    m.scale.set(sx, sy, 0.45);
  };
  eyes(fg("normal"));
  smile(faces.normal);
  eyes(fg("talk"));
  openMouth(faces.talk, 1, 0.65);
  eyes(fg("wow"), 0.17);
  openMouth(faces.wow, 0.75, 1.05);
  const happy = fg("happy");
  const squint = fg("squint");
  [-1, 1].forEach((s) => {
    line(happy, [[s * 0.08, 0.03, 0.548], [s * 0.17, 0.11, 0.54], [s * 0.27, 0.03, 0.49]], 0.022);
    line(squint, [[s * 0.27, 0.13, 0.5], [s * 0.1, 0.05, 0.552], [s * 0.27, -0.03, 0.5]], 0.022);
  });
  openMouth(happy, 1.25, 0.8);
  box(0.22, 0.09, 0.04, white, 0, -0.23, 0.5, squint);
  line(squint, [[-0.11, -0.23, 0.53], [0.11, -0.23, 0.53]], 0.008);
  const angry = fg("angry");
  eyes(angry);
  [-1, 1].forEach((s) => {
    const lid = box(0.34, 0.12, 0.05, skin, s * 0.17, 0.17, 0.55, angry);
    lid.rotation.z = s * 0.3;
    line(angry, [[s * 0.33, 0.21, 0.5], [s * 0.04, 0.11, 0.575]], 0.024);
  });
  line(angry, [[-0.09, -0.25, 0.51], [0, -0.22, 0.52], [0.09, -0.25, 0.51]]);

  // ---------- hair & accessories ----------
  const hairC = kind === "granny" || kind === "oldman" ? "#e7ded0" : kind === "lady" || kind === "kid" ? "#7a3f20" : kind === "butler" ? "#14100f" : "#2a150d";
  const hair = mat(hairC, 0.8);
  const cap = (theta: number, tilt = -0.45, p: THREE.Object3D = head) => {
    const c = mesh(new THREE.SphereGeometry(0.575, 32, 16, 0, Math.PI * 2, 0, theta), hair, 0, 0, 0, p);
    c.rotation.x = tilt;
  };
  if (kind === "boy") {
    cap(1.2);
    const r = rnd(9);
    for (let i = 0; i < 70; i++) {
      const th = r() * 1.15, ph = r() * 6.28;
      const d = new THREE.Vector3(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph)).applyAxisAngle(new THREE.Vector3(1, 0, 0), -0.4);
      const c = mesh(new THREE.ConeGeometry(0.085, 0.3, 6), hair, d.x * 0.57, d.y * 0.57, d.z * 0.57, head);
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().add(new THREE.Vector3(r() - 0.5, -0.5, 0.45)).normalize());
    }
    const goggles = (name: string, frame: string, lens: string, y: number, z: number, parent: THREE.Object3D) => {
      const g = group(name, parent);
      [-1, 1].forEach((s) => {
        const t = mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 20), mat(frame, 0.4), s * 0.15, y, z, g);
        t.rotation.x = -0.6;
        const l = sph(0.1, mat(lens, 0.15, lens, 0.25), s * 0.15, y, z, g, 14);
        l.scale.z = 0.35;
        l.rotation.x = -0.6;
      });
      const strap = mesh(new THREE.TorusGeometry(0.62, 0.022, 6, 48), mat(frame), 0, y - 0.07, 0, g);
      strap.rotation.x = Math.PI / 2 - 0.2;
      return g;
    };
    goggles("goggB", "#8a4a12", "#d8901c", 0.43, 0.46, head);
    goggles("gogg", "#14274f", "#3f8fe0", 0.45, 0.45, head);
    goggles("glasses", "#222222", "#e8f4ff", 0.05, 0.6, head);
    const mus = group("mustache", head);
    [-1, 1].forEach((s) => tube([[0, -0.13, 0.56], [s * 0.14, -0.17, 0.55], [s * 0.3, -0.1, 0.48]], 0.04, mat("#1a0d08"), mus));
    const hat = group("hat", head);
    const felt = mat("#8a5428", 0.85);
    const brim = cyl(0.84, 0.84, 0.07, felt, 0, 0.4, 0, hat, 36);
    brim.scale.z = 0.85;
    outline(brim, 1.015);
    const crown = cyl(0.38, 0.52, 0.45, felt, 0, 0.64, 0, hat, 28);
    outline(crown);
    const band = cyl(0.515, 0.525, 0.09, mat("#3d2210"), 0, 0.5, 0, hat, 28);
    band.castShadow = false;
    goggles("goggH", "#14274f", "#3f8fe0", 0.53, 0.52, hat);
  } else if (kind === "girl" || kind === "kid") {
    cap(1.22);
    [-1, 1].forEach((s) => {
      for (let i = 0; i < 6; i++) sph(0.13 - i * 0.012, hair, s * (0.52 + i * 0.022), -0.1 - i * 0.14, -0.08, head, 12);
      sph(0.06, mat("#e6b04a"), s * 0.66, -0.9, -0.08, head, 8);
    });
    line(faces.normal, [[0, 0.56, 0.2], [0, 0.4, 0.43]], 0.006);
  } else if (kind === "granny") {
    cap(1.15);
    sph(0.22, hair, 0, 0.6, -0.1, head);
  } else if (kind === "oldman") {
    cap(1.6, -1.9);
    const beard = mesh(new THREE.ConeGeometry(0.22, 0.65, 12), hair, 0, -0.62, 0.42, head);
    beard.rotation.x = Math.PI - 0.15;
    [-1, 1].forEach((s) => {
      tube([[0, -0.15, 0.55], [s * 0.2, -0.22, 0.54], [s * 0.34, -0.5, 0.42]], 0.035, hair, head);
      tube([[s * 0.3, 0.27, 0.46], [s * 0.08, 0.2, 0.54]], 0.035, hair, head);
    });
  } else if (kind === "ojek") {
    const helmet = mesh(new THREE.SphereGeometry(0.62, 32, 16, 0, Math.PI * 2, 0, 1.3), mat("#146b39", 0.3), 0, 0.03, 0, head);
    helmet.rotation.x = -0.2;
    const rim = mesh(new THREE.TorusGeometry(0.59, 0.035, 8, 40), mat("#e8efe8"), 0, 0.22, -0.04, head);
    rim.rotation.x = Math.PI / 2 - 0.2;
    tube([[-0.5, 0, 0.2], [0, -0.55, 0.28], [0.5, 0, 0.2]], 0.015, black, head);
  } else if (kind === "cowboy" || kind === "boater") {
    cap(1.0);
    const straw = mat(kind === "cowboy" ? "#5a3a20" : "#d9b566", 0.85);
    cyl(0.85, 0.85, 0.06, straw, 0, 0.42, 0, head, 28);
    cyl(0.4, 0.46, 0.35, straw, 0, 0.6, 0, head, 24);
  } else {
    cap(1.2);
    if (kind === "lady") sph(0.25, hair, 0, 0.5, -0.3, head);
  }

  const face = (f: Face) => {
    (Object.keys(faces) as Face[]).forEach((k) => (faces[k].visible = k === f));
  };
  face("normal");
  return { root, body, head, arms, legs, parts, face };
}

/** furled or open green/white umbrella */
export function makeUmbrella() {
  const g = new THREE.Group();
  const open = new THREE.Group();
  const closed = new THREE.Group();
  g.add(open, closed);
  tube([[0, -0.1, 0], [0, 1.6, 0]], 0.025, mat("#333"), g);
  tube([[0, -0.1, 0], [0.03, -0.22, 0], [0.14, -0.2, 0], [0.15, -0.08, 0]], 0.035, mat("#2b1a12"), g);
  for (let i = 0; i < 8; i++) {
    const m = mat(i % 2 ? "#e9ead8" : "#1f6b45", 0.6).clone();
    m.side = THREE.DoubleSide;
    mesh(new THREE.ConeGeometry(0.95, 0.38, 3, 1, true, (i * Math.PI) / 4, Math.PI / 4), m, 0, 1.55, 0, open);
  }
  const m1 = mat("#1f6b45", 0.6);
  mesh(new THREE.ConeGeometry(0.12, 0.85, 10), m1, 0, 1.15, 0, closed);
  const c2 = mesh(new THREE.ConeGeometry(0.12, 0.35, 10), m1, 0, 0.55, 0, closed);
  c2.rotation.x = Math.PI;
  sph(0.035, mat("#ddd"), 0, 1.65, 0, g, 8);
  return { root: g, open, closed };
}
