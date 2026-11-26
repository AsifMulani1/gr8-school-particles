// Point-cloud shapes the field morphs between. Each returns { pos, col } for n points.
const C = {
  teal: [0.21, 0.71, 0.72], orange: [0.95, 0.62, 0.29], cream: [0.98, 0.93, 0.84],
  leaf: [0.49, 0.77, 0.48], sky: [0.69, 0.82, 0.88], dim: [0.35, 0.45, 0.62],
};

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Builds a shape from weighted parts; each part places one point.
function shape(n, seed, parts) {
  const r = rng(seed), pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const g = () => (r() + r() + r() - 1.5) / 1.5;
  const total = parts.reduce((s, p) => s + p[0], 0);
  let i = 0;
  parts.forEach(([w, place], k) => {
    const count = k === parts.length - 1 ? n - i : Math.round((w / total) * n);
    for (let j = 0; j < count && i < n; j++, i++) {
      const [x, y, z, c] = place(r, g, j / count);
      pos.set([x, y, z], i * 3);
      const s = 0.82 + r() * 0.3;
      col.set([c[0] * s, c[1] * s, c[2] * s], i * 3);
    }
  });
  return { pos, col };
}

const ring = (cx, cy, R, t, g, k = 0.11) => {
  const a = t * Math.PI * 2;
  return [cx + Math.cos(a) * R + g() * k, cy + Math.sin(a) * R + g() * k, g() * k * 1.6];
};
const dust = (r, g, R = 4.2) => [g() * R, g() * R * 0.8, g() * R * 0.6, C.dim];

export function eight(n, bright = 1) {
  return shape(n, 8, [
    [0.42, (r, g) => [...ring(0, 1.2, 1.05, r(), g), C.teal]],
    [0.46, (r, g) => [...ring(0, -1.15, 1.3, r(), g), C.orange]],
    [0.06 * bright, (r, g) => { const p = ring(0, r() < 0.5 ? 1.2 : -1.15, 1.2, r(), g, 0.5); return [...p, C.cream]; }],
    [0.06, dust],
  ]);
}

export function seed(n) {
  return shape(n, 1, [
    [0.55, (r, g) => [g() * 0.32, g() * 0.32, g() * 0.32, r() < 0.6 ? C.orange : C.cream]],
    [0.3, (r, g) => {
      const u = r() * 2 - 1, a = r() * Math.PI * 2, R = 1.7 + g() * 0.05, s = Math.sqrt(1 - u * u);
      return [Math.cos(a) * s * R, u * R, Math.sin(a) * s * R, C.teal];
    }],
    [0.15, dust],
  ]);
}

export function orbits(n) {
  const tilt = [[0.3, 0.1], [1.2, -0.3], [-0.5, 0.6], [0.9, 0.9], [-1.1, -0.2]];
  const cols = [C.teal, C.orange, C.cream, C.leaf, C.sky];
  return shape(n, 5, [
    ...tilt.map(([ax, az], i) => [0.17, (r, g) => {
      const [x, y, z] = ring(0, 0, 1.0 + i * 0.4, r(), g, 0.05);
      const y1 = y * Math.cos(ax) - z * Math.sin(ax), z1 = y * Math.sin(ax) + z * Math.cos(ax);
      return [x * Math.cos(az) - y1 * Math.sin(az), x * Math.sin(az) + y1 * Math.cos(az), z1, cols[i]];
    }]),
    [0.1, (r, g) => [g() * 0.28, g() * 0.28, g() * 0.28, C.orange]],
    [0.05, dust],
  ]);
}

export function network(n) {
  const nodes = [[0, 0, 0], ...[90, 210, 330].map(d => [Math.cos(d * Math.PI / 180) * 2.2, Math.sin(d * Math.PI / 180) * 2.2, 0])];
  const nc = [C.orange, C.teal, C.leaf, C.sky];
  const edges = [[0, 1], [0, 2], [0, 3], [1, 2], [2, 3], [3, 1]];
  return shape(n, 3, [
    ...nodes.map((p, i) => [i ? 0.11 : 0.16, (r, g) => { const s = i ? 0.34 : 0.45; return [p[0] + g() * s, p[1] + g() * s, p[2] + g() * s, nc[i]]; }]),
    ...edges.map(([a, b]) => [a ? 0.04 : 0.08, (r, g) => {
      const t = r(), A = nodes[a], B = nodes[b];
      return [A[0] + (B[0] - A[0]) * t + g() * 0.05, A[1] + (B[1] - A[1]) * t + g() * 0.05, g() * 0.05, C.cream];
    }]),
    [0.05, dust],
  ]);
}

export function sprout(n) {
  const stem = t => [Math.sin(t * 3) * 0.18, -1.55 + t * 2.55, 0];
  const top = stem(1);
  // A leaf grows from the stem tip along angle a: length 1.35, widest in the middle.
  const leaf = (a, u, v) => {
    const L = 1.35, w = Math.sin(Math.PI * u) * 0.36 * v;
    return [top[0] + Math.cos(a) * u * L - Math.sin(a) * w, top[1] + Math.sin(a) * u * L + Math.cos(a) * w];
  };
  // Seven curling root strands below the waterline.
  const root = (k, t) => {
    const a = (k / 6 - 0.5) * 2.0, curl = Math.sin(t * 4 + k) * 0.12;
    return [Math.sin(a) * t * 1.2 + curl, -1.55 - t * (1.15 - Math.abs(a) * 0.25)];
  };
  return shape(n, 4, [
    [0.14, (r, g) => { const [x, y] = stem(r()); return [x + g() * 0.04, y, g() * 0.04, C.leaf]; }],
    [0.4, (r, g) => {
      const right = r() < 0.5, [x, y] = leaf(right ? 0.55 : Math.PI - 0.55, r(), r() * 2 - 1);
      return [x, y, g() * 0.05, right ? C.leaf : [0.62, 0.85, 0.55]];
    }],
    [0.22, (r, g) => { const [x, y] = root(Math.floor(r() * 7), Math.pow(r(), 0.8)); return [x + g() * 0.025, y + g() * 0.025, g() * 0.05, C.cream]; }],
    [0.16, (r, g) => { const a = r() * Math.PI * 2, R = Math.sqrt(r()) * 2.5; return [Math.cos(a) * R, -1.55 + g() * 0.02, Math.sin(a) * R * 0.5, C.teal]; }],
    [0.04, (r, g) => [1.7 + g() * 0.09, 1.6 + g() * 0.14, g() * 0.09, C.teal]],
    [0.04, dust],
  ]);
}

export function burst(n) {
  const cols = [C.teal, C.orange, C.leaf, C.sky];
  return shape(n, 6, [
    ...Array.from({ length: 8 }, (_, k) => [0.11, (r, g) => {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8, tip = r() < 0.38, t = tip ? 1 : Math.pow(r(), 0.7);
      const R = 0.45 + t * 2.15, s = tip ? 0.2 : 0.04;
      return [Math.cos(a) * R + g() * s, Math.sin(a) * R + g() * s, g() * s, tip ? cols[k % 4] : C.cream];
    }]),
    [0.1, (r, g) => [g() * 0.3, g() * 0.3, g() * 0.3, C.orange]],
    [0.02, dust],
  ]);
}

export function compass(n) {
  return shape(n, 7, [
    [0.3, (r, g) => [...ring(0, 0, 2.3, r(), g, 0.035), C.cream]],
    [0.16, (r, g) => {
      const k = Math.floor(r() * 72), a = (k / 72) * Math.PI * 2, R = 2.05 - r() * (k % 9 ? 0.12 : 0.3);
      return [Math.cos(a) * R, Math.sin(a) * R, 0, C.sky];
    }],
    [0.24, (r, g) => {
      const k = Math.floor(r() * 8), a = Math.PI / 2 - (k / 8) * Math.PI * 2;
      return [Math.cos(a) * 1.6 + g() * 0.13, Math.sin(a) * 1.6 + g() * 0.13, g() * 0.1, k ? C.teal : C.orange];
    }],
    [0.25, (r, g) => {
      const t = r() * 2 - 1, w = (1 - Math.abs(t)) * 0.16, a = Math.PI / 4;
      const along = t * 1.45, side = (r() * 2 - 1) * w;
      return [Math.cos(a) * along - Math.sin(a) * side, Math.sin(a) * along + Math.cos(a) * side, g() * 0.03, t > 0 ? C.orange : C.dim];
    }],
    [0.05, dust],
  ]);
}

// Five years, one column each: grades 6–8 in 2027, then one more grade every year up to 12.
export function stairs(n) {
  const phase = g => (g <= 8 ? C.orange : g <= 10 ? C.teal : C.leaf);
  const blocks = [];
  for (let y = 0; y < 5; y++) for (let g = 6; g <= 8 + y; g++) blocks.push({ x: (y - 2) * 0.95, row: g - 6, g, fresh: g === 8 + y || (y === 0) });
  return shape(n, 9, [
    [0.96, r => {
      const b = blocks[Math.floor(r() * blocks.length)];
      const c = b.fresh ? phase(b.g) : C.dim.map((v, i) => v * 0.6 + phase(b.g)[i] * 0.4);
      return [b.x + (r() - 0.5) * 0.66, -2.1 + b.row * 0.6 + (r() - 0.5) * 0.44, (r() - 0.5) * 0.66, c];
    }],
    [0.04, dust],
  ]);
}

// Globe of points with Kochi (9.93 N, 76.27 E) turned to face the viewer.
export function globe(n) {
  const lat = 9.93 * Math.PI / 180, R = 2.2;
  const kochi = [0, Math.sin(lat) * R, Math.cos(lat) * R];
  return shape(n, 2, [
    [0.72, (r, g, t) => {
      const y = 1 - t * 2, s = Math.sqrt(1 - y * y), a = t * Math.PI * (3 - Math.sqrt(5)) * n * 0.72;
      return [Math.cos(a) * s * R, y * R, Math.sin(a) * s * R, Math.abs(y) < 0.02 ? C.teal : C.dim];
    }],
    [0.12, (r, g) => [kochi[0] + g() * 0.09, kochi[1] + g() * 0.09, kochi[2] + g() * 0.09, C.orange]],
    [0.1, (r, g) => { const t = r() * 1.6; return [kochi[0] + g() * 0.025, kochi[1] + t * Math.sin(lat), kochi[2] + t * Math.cos(lat), C.orange]; }],
    [0.06, dust],
  ]);
}

export const SHAPES = [eight, seed, orbits, network, sprout, burst, compass, stairs, globe, n => eight(n, 2)];
