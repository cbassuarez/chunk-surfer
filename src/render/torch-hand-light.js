// THE LIGHT ON THE HAND THAT CARRIES THE TORCH. Pure: no three.js, no GL.
//
// The hand and torch are drawn in their own overlay (render/torch-rig.js), but
// they are lit by the room they are in, with the world's own formulas
// (props3d.js): ambient, then each practical lamp with its (1 - d/r)^2 falloff,
// its spot cone and its wall, then the outdoor sky term. Every lamp is
// evaluated once at the fist; at arm's length from a lamp metres away, the
// direction and falloff across a 25 cm hand are the same to within a few per cent.
//
// The torch's own beam leaves the lens forward, away from the hand. What comes
// back is what it lights ahead, bounced. The world has no bounce, so this is the
// one term it does not already compute: a lit disc of diffuse surface at the
// beam's hit distance d returns E = rho * I * tan^2(theta) / d^2 to the hand.

const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
const normalize = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };

// World <-> view for the camera basis torch-optics.js resolveTorchFrame returns.
export function viewTransform({ eye, right, up, forward }) {
  return {
    toView: (w) => { const d = w.map((v, i) => v - eye[i]); return [dot(d, right), dot(d, up), -dot(d, forward)]; },
    directionToView: (w) => [dot(w, right), dot(w, up), -dot(w, forward)],
    toWorld: ([x, y, z]) => right.map((r, i) => eye[i] + r * x + up[i] * y - forward[i] * z),
    directionToWorld: ([x, y, z]) => right.map((r, i) => r * x + up[i] * y - forward[i] * z),
  };
}

// Is there a solid plan cell between two world points (metres)? Walks the plan
// in steps finer than a cell. isSolid takes runtime cells (metres / cell).
export function planClear(from, to, { isSolid, cell = .5, step = .2 } = {}) {
  if (typeof isSolid !== 'function') return true;
  const dx = to[0] - from[0], dz = to[2] - from[2], length = Math.hypot(dx, dz);
  const steps = Math.ceil(length / step);
  // The lamp's own cell and the hand's own cell never count: a fitting is
  // mounted on a wall and the hand can be against one.
  for (let i = 1; i < steps; i++) {
    const t = i / steps, x = from[0] + dx * t, z = from[2] + dz * t;
    if (isSolid(x / cell, z / cell)) return false;
  }
  return true;
}

// lamps: r3dLightingDebug().lights (world metres). Returns the strongest few,
// each as a view-space direction toward the lamp and the irradiance it lays
// on the hand, in the world's units.
export function practicalLightOnHand(lamps, hand, { toViewDirection, isSolid, cell = .5, limit = 4 } = {}) {
  const out = [];
  for (const lamp of Array.isArray(lamps) ? lamps : []) {
    const radius = Math.max(.01, finite(lamp?.radius)), intensity = finite(lamp?.intensity);
    if (!(intensity > 0)) continue;
    const delta = [finite(lamp.x) - hand[0], finite(lamp.y) - hand[1], finite(lamp.z) - hand[2]];
    const d = Math.hypot(...delta), att = clamp(1 - d / radius, 0, 1) ** 2;
    if (!(att > 0)) continue;
    let cone = 1;
    const dir = Array.isArray(lamp.direction) ? lamp.direction : [0, 0, 0];
    if (dot(dir, dir) >= .5) cone = smoothstep(finite(lamp.coneOuterCos, -1), finite(lamp.coneInnerCos, 1), dot(normalize(delta.map((v) => -v)), dir));
    if (!(cone > 0)) continue;
    if (!planClear(hand, [lamp.x, lamp.y, lamp.z], { isSolid, cell })) continue;
    const toward = normalize(delta);
    out.push({ direction: toViewDirection ? toViewDirection(toward) : toward,
      color: Array.isArray(lamp.color) ? lamp.color.slice(0, 3) : [1, 1, 1],
      irradiance: intensity * att * cone, emergency: finite(lamp.emergency) });
  }
  return out.sort((a, b) => b.irradiance - a.irradiance).slice(0, limit);
}

// How far the beam runs before it meets a wall or the floor (metres).
export function beamHitDistance(origin, forward, { isSolid, floorY = null, cell = .5, step = .1, far = 12 } = {}) {
  let floorHit = far;
  if (Number.isFinite(floorY) && forward[1] < -1e-4) floorHit = Math.min(far, (origin[1] - floorY) / -forward[1]);
  if (typeof isSolid === 'function') {
    for (let t = step; t < floorHit; t += step) {
      if (isSolid((origin[0] + forward[0] * t) / cell, (origin[2] + forward[2] * t) / cell)) return t;
    }
  }
  return floorHit;
}

// The light the torch's own lit patch throws back, as irradiance at the hand.
// The world's beam term on a facing surface is 3 * falloff * power (props3d:
// lambert * falloff * 3 * beam), with falloff from torch-optics.js at the hit
// distance. A uniformly lit diffuse disc filling the cone, seen from beside the
// lens, returns rho * E * sin^2(theta): the disc grows with distance exactly as
// the light on it would thin, so distance enters only through the beam's falloff.
export const BOUNCE_ALBEDO = .30;
export function torchBounce({ power = 0, falloff = 1, coneOuter = .94 } = {}) {
  const p = clamp(finite(power), 0, 1);
  if (!(p > 0)) return 0;
  const cos = clamp(finite(coneOuter, .94), .2, .9999);
  return BOUNCE_ALBEDO * 3 * clamp(finite(falloff, 1), 0, 1) * p * (1 - cos * cos);
}

// THE BEAM'S OWN LIGHT, BACK ON THE HAND, sampled properly. Most of what a torch
// returns in a corridor is not the hotspot far ahead but its spill on the near
// walls and floor, so one hit distance undercounts it badly. This casts rays
// across the world's own beam profile (torch-optics.js torchAngularSample: core,
// corona and spill), uniformly in solid angle, finds what each one meets in the
// plan (walls, the floor, the ceiling), lights it with the world's beam term
// (3 * falloff * profile * cos, through torchReceive's shoulder), and gathers
// it at the lens as one diffuse bounce: rho/pi * E * solid angle per ray.
// The hand sits a few centimetres behind the lens, so it sees what the lens sees.
// Returns the irradiance and the direction it mostly comes from (unit, world).
export function torchBounceField({ origin, forward, right, up, power = 1, optics = {}, isSolid, floorY = null, ceilY = null,
  cell = .5, rings = 8, azimuths = 12, cosMin = .25, step = .1, far = 12, albedo = BOUNCE_ALBEDO,
  angular, falloff, shoulder = .65 } = {}) {
  const p = clamp(finite(power), 0, 1);
  if (!(p > 0) || typeof angular !== 'function' || typeof falloff !== 'function') return { irradiance: 0, direction: forward, hits: 0 };
  const omega = 2 * Math.PI * (1 - cosMin) / (rings * azimuths);
  const sum = [0, 0, 0];
  let irradiance = 0, hits = 0;
  for (let ring = 0; ring < rings; ring++) {
    const cos = 1 - (1 - cosMin) * (ring + .5) / rings, sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    for (let k = 0; k < azimuths; k++) {
      const azimuth = (k + .5 * (ring % 2)) / azimuths * Math.PI * 2;
      const profile = angular({ axis: cos, azimuth, coneInner: optics.coneInner, coneOuter: optics.coneOuter, spill: optics.spill });
      if (!(profile > 1e-4)) continue;
      const lateral = right.map((r, i) => r * Math.cos(azimuth) + up[i] * Math.sin(azimuth));
      const dir = forward.map((f, i) => f * cos + lateral[i] * sin);
      let t = far, normal = null;
      if (Number.isFinite(floorY) && dir[1] < -1e-4) { const tf = (origin[1] - floorY) / -dir[1]; if (tf < t) { t = tf; normal = [0, 1, 0]; } }
      if (Number.isFinite(ceilY) && dir[1] > 1e-4) { const tc = (ceilY - origin[1]) / dir[1]; if (tc < t) { t = tc; normal = [0, -1, 0]; } }
      if (typeof isSolid === 'function') {
        let px = Math.floor(origin[0] / cell), pz = Math.floor(origin[2] / cell);
        for (let s = step; s < t; s += step) {
          const x = origin[0] + dir[0] * s, z = origin[2] + dir[2] * s, cx = Math.floor(x / cell), cz = Math.floor(z / cell);
          if ((cx !== px || cz !== pz) && isSolid(x / cell, z / cell)) {
            t = s; normal = cx !== px ? [-Math.sign(dir[0]) || 1, 0, 0] : [0, 0, -Math.sign(dir[2]) || 1];
            break;
          }
          px = cx; pz = cz;
        }
      }
      if (!normal) continue;
      const incidence = Math.max(0, -dot(dir, normal));
      if (!(incidence > 0)) continue;
      const lit = 3 * falloff(t) * profile * incidence * p;
      const received = lit / (1 + Math.max(0, shoulder) * lit);
      const back = albedo / Math.PI * received * omega;
      irradiance += back; hits++;
      dir.forEach((v, i) => { sum[i] += v * back; });
    }
  }
  return { irradiance, direction: irradiance > 0 ? normalize(sum) : forward, hits };
}

// The outdoor sky term (props3d OUTDOORS): base * (.30,.36,.47) * mix(.30, 1, n.y*.5+.5).
export const OUTDOOR_SKY = Object.freeze({ sky: Object.freeze([.30, .36, .47]), groundShare: .30 });
