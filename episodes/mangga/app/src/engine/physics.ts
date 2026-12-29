// physics.ts — fisika tabrakan tanah 2D (x,z) deterministik, reusable.
//
// Aturan user: karakter/objek DILARANG tembus; bila tabrakan dengan objek
// atau karakter lain harus MEMANTUL (kecuali adegan berkelahi, yang diatur
// koreografi fight.ts dengan kontak tepat di permukaan badan).
//
// Model: body lingkaran tanah (posisi x,z + radius footprint) melawan
// collider statis lingkaran & kotak berotasi (OBB), dan antar-body dinamis
// dengan impuls dua arah berdasar massa. Setiap langkah:
//   1. substep otomatis anti-tunneling (perpindahan per substep < radius/2,
//      jadi mobil cepat pun tidak bisa melompati gerobak/pohon tipis),
//   2. integrasi velocity,
//   3. deteksi kontak -> dorong keluar sampai overlap = 0 (penetrasi akhir
//      selalu 0), pantulkan komponen velocity normal x restitution
//      (0,35-0,55 untuk karakter; benda keras boleh lebih rendah) dan
//      redam komponen tangensial (gesekan),
//   4. catat peristiwa pantulan untuk SFX/laporan.
//
// Deterministik murni: tanpa Math.random, tanpa jam dinding; langkah tetap
// yang sama menghasilkan hasil yang sama (render offline __seek aman bila
// dunia di-pre-simulasi, lihat fight.ts).
//
// Contoh pakai episode (mobil vs gerobak vs karakter):
//   const world = new PhysicsWorld();
//   const car = world.addBody({ id: 'mobil', x: 6, z: 0, vx: -7, radius: 0.95, mass: 900, restitution: 0.25 });
//   const cart = world.addBody({ id: 'gerobak', x: 0, z: 0, radius: 0.85, mass: 120, restitution: 0.35 });
//   const hero = world.addBody({ id: 'kakek', x: -1.6, z: 0.4, radius: 0.36, mass: 60 });
//   world.addStaticCircles(intersection.colliders, 'perempatan'); // pohon/tiang/halte
//   // tiap frame: world.step(1/30); rig.root.position.set(body.x, 0, body.z);
//   // peristiwa world.events (baru sejak langkah terakhir: world.lastEvents)
//   // -> SFX tabrakan + recoilPoseAt() untuk pose condong/terhuyung.

export interface Vec2 {
  x: number;
  z: number;
}

export interface PhysicsBody {
  id: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Radius footprint tanah (karakter 0,36; gerobak ±0,85; mobil ±0,95). */
  radius: number;
  mass: number;
  /** Kelentingan pantulan 0..1. Karakter 0,35-0,55 (default 0,45). */
  restitution: number;
  /** Redaman tangensial saat kontak 0..1 (gesekan permukaan). */
  friction: number;
  /** Redaman velocity per detik (exp) — langkah kaki/gesekan tanah. */
  damping: number;
  /** Batas kecepatan opsional (m/dtk); 0 = tanpa batas. */
  maxSpeed: number;
  /** Body kinematik: tidak digerakkan fisika, tapi menabrak yang lain. */
  kinematic: boolean;
}

export interface BodySpec {
  id: string;
  x: number;
  z: number;
  vx?: number;
  vz?: number;
  radius: number;
  mass?: number;
  restitution?: number;
  friction?: number;
  damping?: number;
  maxSpeed?: number;
  kinematic?: boolean;
}

export type StaticCollider =
  | {
      kind: 'circle';
      id: string;
      x: number;
      z: number;
      radius: number;
      restitution?: number;
    }
  | {
      kind: 'box';
      id: string;
      x: number;
      z: number;
      halfX: number;
      halfZ: number;
      /** Rotasi kotak mengelilingi sumbu Y (rad, konvensi yaw three.js). */
      rotationY: number;
      restitution?: number;
    };

export interface BounceEvent {
  /** Waktu dunia saat kontak (detik). */
  time: number;
  /** [id body yang memantul, id lawan/statis]. */
  pair: [string, string];
  /** Normal kontak (dari lawan ke body), satuan. */
  normal: Vec2;
  /** Kecepatan normal mendekat sebelum pantulan (positif = mendekat). */
  normalSpeedBefore: number;
  /** Kecepatan normal menjauh sesudah pantulan (positif = menjauh). */
  normalSpeedAfter: number;
  /** Overlap terukur saat kontak terdeteksi (sebelum didorong keluar). */
  penetrationBefore: number;
  /** Overlap sesudah resolusi — wajib 0. */
  penetrationAfter: number;
  /** Besar impuls normal yang diterapkan (kg·m/dtk). */
  impulse: number;
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

export function createBody(spec: BodySpec): PhysicsBody {
  return {
    id: spec.id,
    x: spec.x,
    z: spec.z,
    vx: spec.vx ?? 0,
    vz: spec.vz ?? 0,
    radius: spec.radius,
    mass: spec.mass ?? 60,
    restitution: clamp(spec.restitution ?? 0.45, 0, 1),
    friction: clamp(spec.friction ?? 0.18, 0, 1),
    damping: spec.damping ?? 0,
    maxSpeed: spec.maxSpeed ?? 0,
    kinematic: spec.kinematic ?? false,
  };
}

/** Jarak permukaan-ke-permukaan dua lingkaran tanah (negatif = tembus). */
export function circleSeparation(
  ax: number, az: number, ar: number,
  bx: number, bz: number, br: number,
): number {
  return Math.hypot(ax - bx, az - bz) - ar - br;
}

interface Contact {
  nx: number;
  nz: number;
  penetration: number;
}

/** Kontak body lingkaran vs collider statis; null bila tidak overlap. */
function contactStatic(body: PhysicsBody, s: StaticCollider): Contact | null {
  if (s.kind === 'circle') {
    const dx = body.x - s.x;
    const dz = body.z - s.z;
    const d = Math.hypot(dx, dz);
    const pen = body.radius + s.radius - d;
    if (pen <= 0) return null;
    if (d < 1e-9) return { nx: 1, nz: 0, penetration: pen };
    return { nx: dx / d, nz: dz / d, penetration: pen };
  }
  // Kotak berotasi (OBB): ubah ke ruang lokal kotak.
  const cos = Math.cos(-s.rotationY);
  const sin = Math.sin(-s.rotationY);
  const rx = body.x - s.x;
  const rz = body.z - s.z;
  const lx = rx * cos - rz * sin;
  const lz = rx * sin + rz * cos;
  const cx = clamp(lx, -s.halfX, s.halfX);
  const cz = clamp(lz, -s.halfZ, s.halfZ);
  const ddx = lx - cx;
  const ddz = lz - cz;
  const d2 = ddx * ddx + ddz * ddz;
  let lnx: number;
  let lnz: number;
  let pen: number;
  if (d2 > 1e-12) {
    const d = Math.sqrt(d2);
    pen = body.radius - d;
    if (pen <= 0) return null;
    lnx = ddx / d;
    lnz = ddz / d;
  } else {
    // Pusat body di dalam kotak: keluar lewat sisi terdekat.
    const exitX = s.halfX - Math.abs(lx);
    const exitZ = s.halfZ - Math.abs(lz);
    if (exitX < exitZ) {
      lnx = lx >= 0 ? 1 : -1;
      lnz = 0;
      pen = exitX + body.radius;
    } else {
      lnx = 0;
      lnz = lz >= 0 ? 1 : -1;
      pen = exitZ + body.radius;
    }
  }
  // Normal lokal -> dunia (rotasi balik +rotationY).
  const wcos = Math.cos(s.rotationY);
  const wsin = Math.sin(s.rotationY);
  return {
    nx: lnx * wcos - lnz * wsin,
    nz: lnx * wsin + lnz * wcos,
    penetration: pen,
  };
}

export interface PhysicsWorldOptions {
  /** Kecepatan normal minimum agar pantulan dicatat & restitution berlaku. */
  bounceThreshold?: number;
  /** Iterasi resolusi kontak per substep (sudut/kerumunan). */
  iterations?: number;
  /** Batas substep anti-tunneling per langkah. */
  maxSubsteps?: number;
}

export class PhysicsWorld {
  bodies: PhysicsBody[] = [];
  statics: StaticCollider[] = [];
  time = 0;
  /** Semua peristiwa pantulan sejak dunia dibuat. */
  events: BounceEvent[] = [];
  /** Peristiwa pada langkah step() terakhir saja (untuk SFX per frame). */
  lastEvents: BounceEvent[] = [];
  /** Jumlah substep yang dipakai langkah terakhir (bukti anti-tunneling). */
  lastSubsteps = 1;
  private bounceThreshold: number;
  private iterations: number;
  private maxSubsteps: number;

  constructor(opts: PhysicsWorldOptions = {}) {
    this.bounceThreshold = opts.bounceThreshold ?? 0.25;
    this.iterations = opts.iterations ?? 3;
    this.maxSubsteps = opts.maxSubsteps ?? 256;
  }

  addBody(spec: BodySpec): PhysicsBody {
    const body = createBody(spec);
    this.bodies.push(body);
    return body;
  }

  addStatic(collider: StaticCollider): StaticCollider {
    this.statics.push(collider);
    return collider;
  }

  /**
   * Masukkan collider katalog latar ({x,z,r} dari buildings/episodeAssets)
   * sebagai lingkaran statis. offsetX/offsetZ = posisi grup latar di dunia.
   */
  addStaticCircles(
    colliders: { x: number; z: number; r: number }[],
    prefix: string,
    offsetX = 0,
    offsetZ = 0,
  ): void {
    colliders.forEach((c, i) => {
      if (c.r <= 0) return;
      this.addStatic({
        kind: 'circle',
        id: `${prefix}-${i}`,
        x: c.x + offsetX,
        z: c.z + offsetZ,
        radius: c.r,
      });
    });
  }

  /** Impuls sesaat (pukulan/dorongan/tabrak): Δv = impuls / massa. */
  applyImpulse(body: PhysicsBody, ix: number, iz: number): void {
    if (body.kinematic) return;
    body.vx += ix / body.mass;
    body.vz += iz / body.mass;
  }

  /** Dorongan kecepatan langsung (Δv), praktis untuk koreografi. */
  applyVelocityKick(body: PhysicsBody, dvx: number, dvz: number): void {
    if (body.kinematic) return;
    body.vx += dvx;
    body.vz += dvz;
  }

  kineticEnergy(): number {
    let e = 0;
    for (const b of this.bodies) {
      if (!b.kinematic) e += 0.5 * b.mass * (b.vx * b.vx + b.vz * b.vz);
    }
    return e;
  }

  /** Penetrasi terdalam saat ini di seluruh dunia (0 = tidak ada tembus). */
  maxPenetration(): number {
    let worst = 0;
    for (const b of this.bodies) {
      for (const s of this.statics) {
        const c = contactStatic(b, s);
        if (c) worst = Math.max(worst, c.penetration);
      }
    }
    for (let i = 0; i < this.bodies.length; i++) {
      for (let j = i + 1; j < this.bodies.length; j++) {
        const a = this.bodies[i];
        const b = this.bodies[j];
        const pen = -circleSeparation(a.x, a.z, a.radius, b.x, b.z, b.radius);
        if (pen > worst) worst = pen;
      }
    }
    return worst;
  }

  /**
   * Majukan dunia dt detik. Substep otomatis: perpindahan body tercepat per
   * substep dijaga < radius/2 body terkecil yang bergerak, sehingga tidak
   * ada tunneling walau dt besar / kecepatan tinggi.
   */
  step(dt: number): BounceEvent[] {
    this.lastEvents = [];
    if (dt <= 0) return this.lastEvents;
    let needed = 1;
    for (const b of this.bodies) {
      if (b.kinematic) continue;
      const speed = Math.hypot(b.vx, b.vz);
      const maxStep = Math.max(0.02, b.radius / 2);
      needed = Math.max(needed, Math.ceil((speed * dt) / maxStep));
    }
    const substeps = clamp(needed, 1, this.maxSubsteps);
    this.lastSubsteps = substeps;
    const h = dt / substeps;
    for (let s = 0; s < substeps; s++) {
      this.time += h;
      this.integrate(h);
      for (let it = 0; it < this.iterations; it++) {
        this.resolveStatics();
        this.resolvePairs();
      }
    }
    return this.lastEvents;
  }

  private integrate(h: number): void {
    for (const b of this.bodies) {
      if (b.kinematic) continue;
      if (b.damping > 0) {
        const k = Math.exp(-b.damping * h);
        b.vx *= k;
        b.vz *= k;
      }
      if (b.maxSpeed > 0) {
        const speed = Math.hypot(b.vx, b.vz);
        if (speed > b.maxSpeed) {
          b.vx *= b.maxSpeed / speed;
          b.vz *= b.maxSpeed / speed;
        }
      }
      b.x += b.vx * h;
      b.z += b.vz * h;
    }
  }

  private record(event: BounceEvent): void {
    this.events.push(event);
    this.lastEvents.push(event);
  }

  private resolveStatics(): void {
    for (const body of this.bodies) {
      if (body.kinematic) continue;
      for (const s of this.statics) {
        const c = contactStatic(body, s);
        if (!c) continue;
        const penBefore = c.penetration;
        // Dorong keluar sampai overlap tepat 0 — tidak pernah tembus.
        body.x += c.nx * penBefore;
        body.z += c.nz * penBefore;
        const vn = body.vx * c.nx + body.vz * c.nz;
        if (vn < 0) {
          const approach = -vn;
          const e = approach >= this.bounceThreshold
            ? Math.min(body.restitution, s.restitution ?? body.restitution)
            : 0; // sentuhan pelan: berhenti menempel, tidak bergetar
          // Refleksi komponen normal x restitution.
          body.vx -= (1 + e) * vn * c.nx;
          body.vz -= (1 + e) * vn * c.nz;
          // Redam tangensial (gesekan permukaan).
          const tx = -c.nz;
          const tz = c.nx;
          const vt = body.vx * tx + body.vz * tz;
          body.vx -= vt * body.friction * tx;
          body.vz -= vt * body.friction * tz;
          if (approach >= this.bounceThreshold) {
            const after = contactStatic(body, s);
            this.record({
              time: this.time,
              pair: [body.id, s.id],
              normal: { x: c.nx, z: c.nz },
              normalSpeedBefore: approach,
              normalSpeedAfter: body.vx * c.nx + body.vz * c.nz,
              penetrationBefore: penBefore,
              penetrationAfter: after ? after.penetration : 0,
              impulse: body.mass * (1 + e) * approach,
            });
          }
        }
      }
    }
  }

  private resolvePairs(): void {
    for (let i = 0; i < this.bodies.length; i++) {
      for (let j = i + 1; j < this.bodies.length; j++) {
        const a = this.bodies[i];
        const b = this.bodies[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        const pen = a.radius + b.radius - d;
        if (pen <= 0) continue;
        const nx = d > 1e-9 ? dx / d : 1;
        const nz = d > 1e-9 ? dz / d : 0;
        const invA = a.kinematic ? 0 : 1 / a.mass;
        const invB = b.kinematic ? 0 : 1 / b.mass;
        const invSum = invA + invB;
        if (invSum <= 0) continue;
        // Koreksi posisi dibagi menurut massa terbalik: yang ringan
        // terdorong lebih jauh; overlap akhir tepat 0.
        a.x -= nx * pen * (invA / invSum);
        a.z -= nz * pen * (invA / invSum);
        b.x += nx * pen * (invB / invSum);
        b.z += nz * pen * (invB / invSum);
        const rvx = b.vx - a.vx;
        const rvz = b.vz - a.vz;
        const rvn = rvx * nx + rvz * nz;
        if (rvn >= 0) continue; // sudah saling menjauh
        const approach = -rvn;
        const e = approach >= this.bounceThreshold
          ? Math.min(a.restitution, b.restitution)
          : 0;
        const jImp = (-(1 + e) * rvn) / invSum;
        a.vx -= jImp * invA * nx;
        a.vz -= jImp * invA * nz;
        b.vx += jImp * invB * nx;
        b.vz += jImp * invB * nz;
        // Gesekan tangensial antar-body (redam selip menyamping).
        const tx = -nz;
        const tz = nx;
        const rvt = (b.vx - a.vx) * tx + (b.vz - a.vz) * tz;
        const mu = Math.min(a.friction, b.friction);
        const jt = (-rvt * mu) / invSum;
        a.vx -= jt * invA * tx;
        a.vz -= jt * invA * tz;
        b.vx += jt * invB * tx;
        b.vz += jt * invB * tz;
        if (approach >= this.bounceThreshold) {
          const penAfter = Math.max(
            0,
            -circleSeparation(a.x, a.z, a.radius, b.x, b.z, b.radius),
          );
          this.record({
            time: this.time,
            pair: [a.id, b.id],
            normal: { x: nx, z: nz },
            normalSpeedBefore: approach,
            normalSpeedAfter:
              (b.vx - a.vx) * nx + (b.vz - a.vz) * nz,
            penetrationBefore: pen,
            penetrationAfter: penAfter,
            impulse: jImp,
          });
        }
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Pose recoil: condong menjauh + langkah pemulihan                    */
/* ------------------------------------------------------------------ */

export interface RecoilPose {
  /** Condong badan menjauh arah impuls (rad, maksimum di awal lalu meluruh). */
  lean: number;
  /** Geser posisi pemulihan sepanjang arah impuls (m, naik lalu meluruh). */
  offset: Vec2;
  /** Angkat badan sesaat (m) — terhuyung/jatuh ringan. */
  lift: number;
  /** Fase langkah pemulihan 0..1 untuk ayun kaki terhuyung. */
  stepPhase: number;
  /** Kekuatan sisa 0..1 (untuk ekspresi/alis dsb). */
  strength01: number;
}

/**
 * Pose recoil murni dari (arah impuls, kekuatan, umur sejak impuls).
 * Deterministik & seek-able: terapkan sebagai rotasi/posisi ABSOLUT sesudah
 * rig.animate() (jangan +=, akumulasi antar frame membuat pose rusak).
 *
 * strength: 0,3 sentuhan ringan, 0,6 pukulan sparring, 1,0 tabrakan keras.
 */
export function recoilPoseAt(
  dirX: number,
  dirZ: number,
  strength: number,
  age: number,
): RecoilPose {
  const len = Math.hypot(dirX, dirZ) || 1;
  const dx = dirX / len;
  const dz = dirZ / len;
  if (age < 0) {
    return { lean: 0, offset: { x: 0, z: 0 }, lift: 0, stepPhase: 0, strength01: 0 };
  }
  const s = clamp(strength, 0, 1.5);
  // Condong: naik cepat sesudah kontak (±80 ms, bukan meloncat di frame
  // dampak), lalu meluruh + overshoot kecil.
  const lean = 0.55 * s * (1 - Math.exp(-age / 0.06)) *
    Math.exp(-2.6 * age) * Math.cos(4.6 * age);
  // Langkah pemulihan: badan bergeser menjauh lalu kembali ke tempat.
  const slide = 0.42 * s * (1 - Math.exp(-7 * age)) * Math.exp(-1.7 * age);
  const lift = 0.1 * s * Math.sin(Math.min(1, age / 0.32) * Math.PI) *
    Math.exp(-1.2 * age);
  return {
    lean,
    offset: { x: dx * slide, z: dz * slide },
    lift,
    stepPhase: clamp(age / 0.9, 0, 1),
    strength01: clamp(s * Math.exp(-2.2 * age), 0, 1),
  };
}

/**
 * Pencatat impuls terakhir untuk satu karakter/objek: trigger() saat kena,
 * sample(t) memberi pose recoil deterministik dari waktu absolut.
 */
export class RecoilTracker {
  private dirX = 1;
  private dirZ = 0;
  private strength = 0;
  private at = -Infinity;

  trigger(dirX: number, dirZ: number, strength: number, time: number): void {
    this.dirX = dirX;
    this.dirZ = dirZ;
    this.strength = strength;
    this.at = time;
  }

  sample(time: number): RecoilPose {
    return recoilPoseAt(this.dirX, this.dirZ, this.strength, time - this.at);
  }
}

/**
 * Terapkan pose recoil ke grup badan rig secara absolut.
 * facingYaw = arah hadap karakter (rad); impuls dunia diubah ke ruang lokal:
 * condong menjauh impuls = rotation.x negatif bila impuls dari depan, dan
 * miring menyamping (rotation.z) bila impuls dari samping.
 */
export function applyRecoilPose(
  bodyGroup: { rotation: { x: number; y: number; z: number }; position: { x: number; y: number; z: number } },
  pose: RecoilPose,
  facingYaw: number,
  baseY = 0,
  baseLeanX = 0,
): void {
  // Arah offset dunia -> lokal karakter (depan = +Z lokal).
  const cos = Math.cos(-facingYaw);
  const sin = Math.sin(-facingYaw);
  const localX = pose.offset.x * cos - pose.offset.z * sin;
  const localZ = pose.offset.x * sin + pose.offset.z * cos;
  const mag = Math.hypot(localX, localZ);
  const fwd = mag > 1e-9 ? localZ / mag : 0;
  const side = mag > 1e-9 ? localX / mag : 0;
  bodyGroup.rotation.x = baseLeanX + pose.lean * fwd;
  bodyGroup.rotation.z = -pose.lean * side;
  bodyGroup.position.y = baseY + pose.lift;
}
