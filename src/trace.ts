// Browser stand-in for the Appalhack ray tracer. Shading follows the C
// program: a jittered camera ray, Lambert response, a point light with
// inverse-square falloff, and eight soft-shadow samples, then gamma.

export const WIDTH = 480;
export const HEIGHT = 360;
export const PREVIEW_WIDTH = 200;
export const PREVIEW_HEIGHT = 150;

export type View = {
  yaw: number;
  pitch: number;
  distance: number;
};

export const INITIAL_VIEW: View = {
  yaw: 0.85,
  pitch: 0.62,
  distance: 3.5,
};

const TARGET_X = 0.05;
const TARGET_Y = 0.6;
const TARGET_Z = 0.05;

const LIGHT_X = 1.8;
const LIGHT_Y = 4.6;
const LIGHT_Z = -3.2;
const LIGHT_INTENSITY = 34;
const LIGHT_RADIUS = 0.4;
const AMBIENT = 0.16;
const SHADOW_SAMPLES = 8;

const SPHERES = [
  { cx: -0.62, cy: 0.64, cz: 0.15, r: 0.64, cr: 0.71, cg: 0.12, cb: 0.92 },
  { cx: 0.82, cy: 0.36, cz: 0.48, r: 0.36, cr: 0.93, cg: 0.4, cb: 0.14 },
];

const BOX = {
  minx: -0.2,
  miny: 0,
  minz: -1.35,
  maxx: 0.9,
  maxy: 1.15,
  maxz: -0.4,
  cr: 0.2,
  cg: 0.5,
  cb: 0.86,
};

type Basis = {
  ox: number;
  oy: number;
  oz: number;
  fx: number;
  fy: number;
  fz: number;
  rx: number;
  ry: number;
  rz: number;
  ux: number;
  uy: number;
  uz: number;
};

export type Job = {
  width: number;
  height: number;
  y: number;
  samples: number;
  rng: number;
  rgb: Float32Array;
  basis: Basis;
};

type Hit = {
  t: number;
  px: number;
  py: number;
  pz: number;
  nx: number;
  ny: number;
  nz: number;
  cr: number;
  cg: number;
  cb: number;
  ground: boolean;
};

function basisFor(view: View, aspect: number): Basis {
  const cosPitch = Math.cos(view.pitch);
  const sinPitch = Math.sin(view.pitch);
  const cosYaw = Math.cos(view.yaw);
  const sinYaw = Math.sin(view.yaw);
  const ox = TARGET_X + view.distance * cosPitch * sinYaw;
  const oy = TARGET_Y + view.distance * sinPitch;
  const oz = TARGET_Z + view.distance * cosPitch * cosYaw;

  let fx = TARGET_X - ox;
  let fy = TARGET_Y - oy;
  let fz = TARGET_Z - oz;
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl;
  fy /= fl;
  fz /= fl;

  // right = normalize(cross(forward, world up)). That cross is (-fz, 0, fx).
  let rx = -fz;
  let rz = fx;
  const rl = Math.hypot(rx, rz) || 1;
  rx /= rl;
  rz /= rl;

  const ux = -rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy;

  const viewportHeight = 2;
  const viewportWidth = aspect * viewportHeight;
  return {
    ox,
    oy,
    oz,
    fx,
    fy,
    fz,
    rx: rx * viewportWidth,
    ry: 0,
    rz: rz * viewportWidth,
    ux: ux * viewportHeight,
    uy: uy * viewportHeight,
    uz: uz * viewportHeight,
  };
}

export function createJob(view: View, width: number, height: number): Job {
  return {
    width,
    height,
    y: 0,
    samples: 0,
    rng: 1,
    rgb: new Float32Array(width * height * 3),
    basis: basisFor(view, width / height),
  };
}

function nextRng(state: number) {
  let x = state >>> 0;
  x = (x ^ ((x << 13) >>> 0)) >>> 0;
  x = (x ^ (x >>> 17)) >>> 0;
  x = (x ^ ((x << 5) >>> 0)) >>> 0;
  return x >>> 0;
}

function rngFloat(job: Job) {
  job.rng = nextRng(job.rng);
  return (job.rng >>> 8) * (1 / 16777216);
}

function hitSphere(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  tMin: number,
  tMax: number,
) {
  const ocx = ox - cx;
  const ocy = oy - cy;
  const ocz = oz - cz;
  const halfB = ocx * dx + ocy * dy + ocz * dz;
  const c = ocx * ocx + ocy * ocy + ocz * ocz - radius * radius;
  const discrim = halfB * halfB - c;
  if (discrim < 0) return -1;
  const root = Math.sqrt(discrim);
  let t = -halfB - root;
  if (t < tMin || t > tMax) {
    t = -halfB + root;
    if (t < tMin || t > tMax) return -1;
  }
  return t;
}

// Writes the entered interval back through the first two slots of `span`.
// span[2] is the outward normal sign of a face entered on this axis, or 0.
function slab(
  origin: number,
  dir: number,
  min: number,
  max: number,
  span: [number, number, number],
) {
  const tNear = span[0];
  const tFar = span[1];
  if (Math.abs(dir) < 1e-8) {
    if (origin < min || origin > max) {
      span[0] = 1;
      span[1] = 0;
    }
    span[2] = 0;
    return;
  }
  let t1 = (min - origin) / dir;
  let t2 = (max - origin) / dir;
  let face = -1;
  if (t1 > t2) {
    const swap = t1;
    t1 = t2;
    t2 = swap;
    face = 1;
  }
  span[0] = t1 > tNear ? t1 : tNear;
  span[1] = t2 < tFar ? t2 : tFar;
  span[2] = t1 > tNear ? face : 0;
}

const slabSpan: [number, number, number] = [0, 0, 0];

function hitBox(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  tMin: number,
  tMax: number,
  hit: Hit,
) {
  slabSpan[0] = tMin;
  slabSpan[1] = tMax;
  slab(ox, dx, BOX.minx, BOX.maxx, slabSpan);
  if (slabSpan[0] > slabSpan[1]) return false;
  let nx = slabSpan[2];
  let ny = 0;
  let nz = 0;

  slab(oy, dy, BOX.miny, BOX.maxy, slabSpan);
  if (slabSpan[0] > slabSpan[1]) return false;
  if (slabSpan[2] !== 0) {
    nx = 0;
    ny = slabSpan[2];
    nz = 0;
  }

  slab(oz, dz, BOX.minz, BOX.maxz, slabSpan);
  if (slabSpan[0] > slabSpan[1]) return false;
  if (slabSpan[2] !== 0) {
    nx = 0;
    ny = 0;
    nz = slabSpan[2];
  }

  if (nx === 0 && ny === 0 && nz === 0) return false;
  const t = slabSpan[0];
  hit.t = t;
  hit.px = ox + dx * t;
  hit.py = oy + dy * t;
  hit.pz = oz + dz * t;
  hit.nx = nx;
  hit.ny = ny;
  hit.nz = nz;
  hit.cr = BOX.cr;
  hit.cg = BOX.cg;
  hit.cb = BOX.cb;
  hit.ground = false;
  return true;
}

function closestHit(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  tMin: number,
  tMax: number,
  hit: Hit,
) {
  let found = false;
  let closest = tMax;

  if (Math.abs(dy) > 1e-6) {
    const t = (0 - oy) / dy;
    if (t > tMin && t < closest) {
      closest = t;
      found = true;
      hit.t = t;
      hit.px = ox + dx * t;
      hit.py = oy + dy * t;
      hit.pz = oz + dz * t;
      hit.nx = 0;
      hit.ny = 1;
      hit.nz = 0;
      hit.ground = true;
    }
  }

  for (const sphere of SPHERES) {
    const t = hitSphere(
      ox,
      oy,
      oz,
      dx,
      dy,
      dz,
      sphere.cx,
      sphere.cy,
      sphere.cz,
      sphere.r,
      tMin,
      closest,
    );
    if (t < 0) continue;
    closest = t;
    found = true;
    hit.t = t;
    hit.px = ox + dx * t;
    hit.py = oy + dy * t;
    hit.pz = oz + dz * t;
    hit.nx = (hit.px - sphere.cx) / sphere.r;
    hit.ny = (hit.py - sphere.cy) / sphere.r;
    hit.nz = (hit.pz - sphere.cz) / sphere.r;
    hit.cr = sphere.cr;
    hit.cg = sphere.cg;
    hit.cb = sphere.cb;
    hit.ground = false;
  }

  if (
    hitBox(ox, oy, oz, dx, dy, dz, tMin, closest, boxScratch) &&
    boxScratch.t < closest
  ) {
    found = true;
    hit.t = boxScratch.t;
    hit.px = boxScratch.px;
    hit.py = boxScratch.py;
    hit.pz = boxScratch.pz;
    hit.nx = boxScratch.nx;
    hit.ny = boxScratch.ny;
    hit.nz = boxScratch.nz;
    hit.cr = boxScratch.cr;
    hit.cg = boxScratch.cg;
    hit.cb = boxScratch.cb;
    hit.ground = false;
  }

  return found;
}

function groundColor(px: number, pz: number, hit: Hit) {
  const grid = 0.85;
  const x = Math.floor(px / grid);
  const z = Math.floor(pz / grid);
  const checker = (x + z) & 1;
  let cr = checker ? 0.45 : 0.22;
  let cg = checker ? 0.45 : 0.22;
  const cb = 0.82;
  const line = 0.03;
  const fx = Math.abs(px / grid - Math.round(px / grid));
  const fz = Math.abs(pz / grid - Math.round(pz / grid));
  if (fx < line || fz < line) {
    cr = 0;
    cg = 0;
    hit.cb = 0;
    hit.cr = 0;
    hit.cg = 0;
    return;
  }
  hit.cr = cr;
  hit.cg = cg;
  hit.cb = cb;
}

const boxScratch: Hit = {
  t: 0,
  px: 0,
  py: 0,
  pz: 0,
  nx: 0,
  ny: 0,
  nz: 0,
  cr: 0,
  cg: 0,
  cb: 0,
  ground: false,
};

const shadowScratch: Hit = {
  t: 0,
  px: 0,
  py: 0,
  pz: 0,
  nx: 0,
  ny: 0,
  nz: 0,
  cr: 0,
  cg: 0,
  cb: 0,
  ground: false,
};

function occluded(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  tMax: number,
) {
  return closestHit(ox, oy, oz, dx, dy, dz, 0.001, tMax, shadowScratch);
}

function unitJitter(job: Job) {
  for (;;) {
    const x = rngFloat(job) * 2 - 1;
    const y = rngFloat(job) * 2 - 1;
    const z = rngFloat(job) * 2 - 1;
    if (x * x + y * y + z * z < 1) return [x, y, z];
  }
}

function shade(job: Job, hit: Hit) {
  if (hit.ground) groundColor(hit.px, hit.pz, hit);

  let visibility = 0;
  for (let sample = 0; sample < SHADOW_SAMPLES; sample++) {
    const [jx, jy, jz] = unitJitter(job);
    const lx = LIGHT_X + jx * LIGHT_RADIUS - hit.px;
    const ly = LIGHT_Y + jy * LIGHT_RADIUS - hit.py;
    const lz = LIGHT_Z + jz * LIGHT_RADIUS - hit.pz;
    const dist = Math.hypot(lx, ly, lz);
    if (dist < 1e-4) {
      visibility += 1;
      continue;
    }
    const inv = 1 / dist;
    const blocked = occluded(
      hit.px + hit.nx * 0.001,
      hit.py + hit.ny * 0.001,
      hit.pz + hit.nz * 0.001,
      lx * inv,
      ly * inv,
      lz * inv,
      dist - 0.001,
    );
    if (!blocked) visibility += 1;
  }
  visibility /= SHADOW_SAMPLES;

  const ldx = LIGHT_X - hit.px;
  const ldy = LIGHT_Y - hit.py;
  const ldz = LIGHT_Z - hit.pz;
  const mag = Math.hypot(ldx, ldy, ldz) || 1;
  const ndotl = Math.max(0, (hit.nx * ldx + hit.ny * ldy + hit.nz * ldz) / mag);
  const falloff = visibility * ndotl * (LIGHT_INTENSITY / (mag * mag));
  const scale = falloff + AMBIENT;

  return [
    Math.min(1, Math.max(0, hit.cr * scale)),
    Math.min(1, Math.max(0, hit.cg * scale)),
    Math.min(1, Math.max(0, hit.cb * scale)),
  ];
}

function rayDirection(job: Job, u: number, v: number) {
  const { basis } = job;
  // u and v run 0..1 across the focal plane. v is flipped so row 0 is the top.
  const su = u - 0.5;
  const sv = 0.5 - v;
  let dx = basis.fx + basis.rx * su + basis.ux * sv;
  let dy = basis.fy + basis.ry * su + basis.uy * sv;
  let dz = basis.fz + basis.rz * su + basis.uz * sv;
  const len = Math.hypot(dx, dy, dz) || 1;
  dx /= len;
  dy /= len;
  dz /= len;
  return [dx, dy, dz];
}

/** Trace the next `rows` of the current sample. Returns true when a sample finishes. */
export function traceRows(job: Job, rows: number) {
  const { width, height, basis } = job;
  const hit: Hit = {
    t: 0,
    px: 0,
    py: 0,
    pz: 0,
    nx: 0,
    ny: 0,
    nz: 0,
    cr: 0,
    cg: 0,
    cb: 0,
    ground: false,
  };
  const yEnd = Math.min(height, job.y + rows);
  const sw = width - 1;
  const sh = height - 1;

  for (let i = job.y; i < yEnd; i++) {
    for (let j = 0; j < width; j++) {
      const u = (j + rngFloat(job)) / sw;
      const v = (i + rngFloat(job)) / sh;
      const [dx, dy, dz] = rayDirection(job, u, v);
      const index = (i * width + j) * 3;
      if (
        closestHit(basis.ox, basis.oy, basis.oz, dx, dy, dz, 0.001, 1000, hit)
      ) {
        const [r, g, b] = shade(job, hit);
        job.rgb[index] += r;
        job.rgb[index + 1] += g;
        job.rgb[index + 2] += b;
      } else {
        job.rgb[index] += 0.8;
        job.rgb[index + 1] += 0.8;
        job.rgb[index + 2] += 1;
      }
    }
  }

  job.y = yEnd;
  if (job.y < height) return false;
  job.y = 0;
  job.samples += 1;
  return true;
}

export function writePixels(job: Job, out: Uint8ClampedArray) {
  const count = job.samples;
  const pending = job.y;
  const pixels = job.width * job.height;
  for (let i = 0; i < pixels; i++) {
    const row = (i / job.width) | 0;
    // Rows not yet touched by the sample in progress still have `count` values.
    const n = pending === 0 || row >= pending ? count : count + 1;
    const base = i * 3;
    const dst = i * 4;
    if (n <= 0) {
      out[dst] = 26;
      out[dst + 1] = 26;
      out[dst + 2] = 26;
      out[dst + 3] = 255;
      continue;
    }
    out[dst] = Math.min(255, Math.sqrt(job.rgb[base] / n) * 255);
    out[dst + 1] = Math.min(255, Math.sqrt(job.rgb[base + 1] / n) * 255);
    out[dst + 2] = Math.min(255, Math.sqrt(job.rgb[base + 2] / n) * 255);
    out[dst + 3] = 255;
  }
}
