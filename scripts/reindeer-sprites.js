// Writes public/sprites/reindeer.svg, the spritesheet for the flying reindeer in Meraklis mode.
// Run it with `node scripts/reindeer-sprites.js` after changing the drawing.
//
// The sheet has FRAMES columns of one flying gallop, facing right. Row 0 is a plain reindeer,
// row 1 the one with the glowing red nose. Each frame is W × H units; reindeer.js reads the
// frame size, the nose position and the rise and fall from the sheet's data attributes.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const W = 128, H = 118, FRAMES = 8;
const OX = 2, OY = 32;                 // where the drawing sits in its frame
const NOSE = { x: 117.5, y: 20.5 };    // in drawing units, before OX/OY
const LIFT = 1.6;                      // how far the body rises and falls over the cycle

// Light comes from above: every colour has a lit, base and shaded tone.
const C = {
  coatLit: '#c9945f', coat: '#a8733f', coatShade: '#7d5029', coatDeep: '#5e3a1d',
  cream: '#f3e6cc', creamShade: '#d9c3a0',
  antler: '#8a735c', antlerLit: '#b29a7e', antlerFar: '#6b5645',
  hoof: '#2b201a', eye: '#1c1410', nose: '#2b1d17',
  collar: '#b3362a', collarShade: '#86241b',
};

const f = (n) => n.toFixed(2);
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (p, q, t) => p.map((v, i) => lerp(v, q[i], t));

// A tapered limb through joints [x, y, width], filled as one smooth shape.
function limb(joints, fill) {
  const n = joints.length, left = [], right = [];
  joints.forEach(([x, y, w], i) => {
    const [px, py] = joints[Math.max(0, i - 1)], [nx, ny] = joints[Math.min(n - 1, i + 1)];
    const dx = nx - px, dy = ny - py, len = Math.hypot(dx, dy) || 1;
    const ux = -dy / len, uy = dx / len;
    left.push([x + ux * w / 2, y + uy * w / 2]);
    right.push([x - ux * w / 2, y - uy * w / 2]);
  });
  const through = (pts) => pts.map(([x, y], i) => {
    if (i === 0) return '';
    const [px, py] = pts[i - 1];
    return ` Q${f(px)} ${f(py)} ${f((px + x) / 2)} ${f((py + y) / 2)}`;
  }).join('') + ` L${f(pts[pts.length - 1][0])} ${f(pts[pts.length - 1][1])}`;
  const ew = joints[n - 1][2], sw = joints[0][2];
  const r = right.slice().reverse();
  return `<path d="M${f(left[0][0])} ${f(left[0][1])}${through(left)} A${f(ew / 2)} ${f(ew / 2)} 0 0 1 ${f(r[0][0])} ${f(r[0][1])}${through(r)} A${f(sw / 2)} ${f(sw / 2)} 0 0 1 ${f(left[0][0])} ${f(left[0][1])} Z" fill="${fill}"/>`;
}

// A hoof: a small dark wedge at the end of the leg, pointing along its last segment.
function hoof([ax, ay], [bx, by], size, fill) {
  const a = Math.atan2(by - ay, bx - ax);
  const x = bx + Math.cos(a) * size * 0.4, y = by + Math.sin(a) * size * 0.4;
  return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(size * 0.75)}" ry="${f(size * 0.5)}" transform="rotate(${f((a * 180) / Math.PI)} ${f(x)} ${f(y)})" fill="${fill}"/>`;
}

// The two poses the flying gallop swings between. Joints are [x, y, width].
const POSES = {
  // Front legs folded up under the chest, hind legs stretched out behind: the leap.
  leap: {
    front: [[82, 52, 11], [86, 62, 7], [95, 63, 4.6], [90, 71, 3.6], [88.5, 74, 3.4]],
    hind: [[38, 50, 15], [44, 61, 8.5], [31, 65, 5], [20, 68, 3.6], [16.5, 68.5, 3.4]],
  },
  // Front legs reaching forward and hind legs drawn under: gathering for the next leap.
  gather: {
    front: [[82, 52, 11], [88, 61, 7], [99, 67, 4.6], [107, 71, 3.6], [110, 71.5, 3.4]],
    hind: [[38, 50, 15], [46, 61, 8.5], [39, 69, 5], [41, 76, 3.6], [42, 79, 3.4]],
  },
};

function legs(t, far) {
  // 0 → leap → gather → leap, eased so the pose lingers at each end.
  const k = (1 - Math.cos((t + (far ? 0.12 : 0)) * Math.PI * 2)) / 2;
  const shift = far ? [-5, -1.5, -0.8] : [0, 0, 0];
  const pose = (name) => POSES.leap[name].map((p, i) => mix(p, POSES.gather[name][i], k)).map(([x, y, w]) => [x + shift[0], y + shift[1], w + shift[2]]);
  const front = pose('front'), hind = pose('hind');
  const base = far ? C.coatDeep : C.coatShade, upper = far ? C.coatShade : C.coat;
  const sock = (p) => `<ellipse cx="${f(p[0])}" cy="${f(p[1])}" rx="2.4" ry="1.9" fill="${far ? C.creamShade : C.cream}"/>`;
  return [
    limb(front.slice(1), base), limb(front.slice(0, 3), upper), sock(front[3]), hoof(front[3], front[4], 4.4, C.hoof),
    limb(hind.slice(1), base), limb(hind.slice(0, 2).concat([hind[2]]), upper), sock(hind[3]), hoof(hind[3], hind[4], 4.4, C.hoof),
  ].join('');
}

// Antlers: a beam sweeping back and up, curling forward at the top, with tines to the front.
function antler(dx, dy, color, lit) {
  const at = (x, y) => [x + dx, y + dy];
  const beam = [[...at(98, 12), 3.8], [...at(94, 4), 3.3], [...at(87, -3), 2.8], [...at(82, -10), 2.4], [...at(82, -16), 1.9], [...at(86.5, -20.5), 1.3]];
  const tines = [
    [[...at(97, 8.5), 2.6], [...at(102, 5), 2], [...at(107, 5.5), 1.2]],        // brow tine, reaching over the face
    [[...at(90.5, -0.5), 2.3], [...at(95, -5.5), 1.7], [...at(97.5, -10.5), 1.1]],
    [[...at(84, -7.5), 2], [...at(79, -9), 1.5], [...at(75.5, -8), 1]],          // one pointing back
    [[...at(82, -13), 1.8], [...at(87.5, -15), 1.3], [...at(91, -18.5), 0.9]],
  ];
  return limb(beam, color) + tines.map((tn) => limb(tn, color)).join('')
    + (lit ? limb(beam.map(([x, y, w]) => [x - 0.5, y - 0.3, w * 0.35]).slice(0, 4), lit) : '');
}

function reindeer(i, row) {
  const t = i / FRAMES;
  const lift = Math.sin(t * Math.PI * 2) * LIFT; // the body rises as the legs push off
  const tail = Math.sin(t * Math.PI * 2 + 1) * 6;
  const nose = row === 1
    ? `<circle cx="${NOSE.x}" cy="${NOSE.y}" r="9" fill="url(#glow)"/>
       <circle cx="${NOSE.x}" cy="${NOSE.y}" r="3.9" fill="url(#red)"/>
       <ellipse cx="${NOSE.x - 1.2}" cy="${NOSE.y - 1.4}" rx="1.3" ry="0.9" fill="#fff" opacity="0.8"/>`
    : `<ellipse cx="${NOSE.x - 0.6}" cy="${NOSE.y}" rx="2.6" ry="2.1" fill="${C.nose}"/>
       <ellipse cx="${NOSE.x - 1.2}" cy="${NOSE.y - 0.9}" rx="0.9" ry="0.5" fill="#fff" opacity="0.35"/>`;
  return `
  <g transform="translate(${i * W + OX} ${row * H + OY + lift})">
    ${legs(t, true)}
    ${antler(-5, -1.5, C.antlerFar)}
    <!-- tail, flicking -->
    <path d="M29 41 C22 ${f(34 + tail * 0.3)} 16 ${f(33 + tail)} 14 ${f(37 + tail)} C17 42 23 44 29 45 Z" fill="${C.cream}"/>
    <!-- body and neck -->
    <path d="M27 42 C34 34 56 32 70 33 C78 33.5 83 30 87 24 C90 19 93 15 97 14
             L103 27 C100 32 98 40 94 48 C91 56 86 61.5 77 62.8 C68 63.8 60 61.2 52 60.2 C46 59.6 42 60.6 38 59.8
             C31 58.4 25 55 24 50 C23 47 24 44 27 42 Z"
          fill="url(#coat)"/>
    <!-- light along the back, shade under the belly -->
    <path d="M32 39 C42 34.5 58 34 70 35 C79 35.5 84 31 88 25 C86 32 80 38 70 38 C58 38 44 38 32 39 Z" fill="${C.coatLit}" opacity="0.55"/>
    <path d="M40 58 C50 59 62 60.5 80 60 C72 63.6 62 62.4 52 61 C46 60.4 42 60.2 40 58 Z" fill="${C.coatDeep}" opacity="0.35"/>
    <!-- cream rump patch -->
    <path d="M26.5 43.5 C28.5 41 31.5 40.8 32.6 42.8 C32.4 46.5 30.6 50.5 27.4 51.6 C25.4 49.6 25.2 46.4 26.5 43.5 Z" fill="${C.cream}" opacity="0.7"/>
    <!-- shaggy cream ruff down the front of the neck -->
    <path d="M100 26 C100 34 97 42 92 50 C90 54 87 57 84 58.5 C86 55 85.5 53 88 50 C86 50.5 85 50 84 50.5
             C87 46 88 43 89 39 C88 40 87 40 86 40.5 C89 35 92 31 95 26 Z" fill="${C.cream}"/>
    <path d="M99 30 C98 37 95 44 90 51 C93 45 95 38 96 31 Z" fill="${C.creamShade}" opacity="0.7"/>
    ${legs(t, false)}
    <!-- collar with a brass bell -->
    <path d="M86.5 27 C89 33 96 35 101.5 31" stroke="${C.collar}" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    <path d="M87.5 29.5 C90 34 96 35.6 101 33" stroke="${C.collarShade}" stroke-width="1" fill="none" stroke-linecap="round" opacity="0.8"/>
    <circle cx="94.5" cy="37" r="3.3" fill="url(#brass)"/>
    <path d="M92.3 38.3 C93.5 39.6 95.5 39.6 96.7 38.3" stroke="#6e5428" stroke-width="0.8" fill="none"/>
    <!-- ear -->
    <path d="M98 14.5 C93 8 87 6.5 85 8 C87 12.5 92 16 98 17.5 Z" fill="${C.coat}"/>
    <path d="M96 14.6 C92.5 10.6 89 9.2 87.6 9.8 C89.4 12.6 92.6 14.8 96 15.6 Z" fill="${C.creamShade}"/>
    <!-- head: forehead, long face and soft muzzle -->
    <path d="M95 15 C97 10.5 103 9.5 107 12.5 C110 14.5 114 16 117.5 17.5 C120.5 19 121 23 118 25
             C115.5 26.5 111 27 107 27 C103 27 99.5 26 97 23.5 C94.8 21 94 18 95 15 Z" fill="url(#coat)"/>
    <path d="M97 14 C100 11 105 11 108 13.5 C104 13 100 13.5 97 16 Z" fill="${C.coatLit}" opacity="0.7"/>
    <path d="M108 24 C111 26 115.5 26 118 24.5 C116.5 26.8 112 27.6 108.5 26.8 Z" fill="${C.cream}" opacity="0.85"/>
    <!-- eye: dark, almond-shaped, with a catchlight and a lid -->
    <path d="M103.2 16.6 C104.4 15.2 106.6 15.2 107.4 16.8 C106.4 18.2 104.4 18.2 103.2 16.6 Z" fill="${C.eye}"/>
    <circle cx="106" cy="16.3" r="0.6" fill="#fff"/>
    <path d="M102.8 15.9 C104.2 14.3 106.8 14.3 107.8 16.1" stroke="${C.coatDeep}" stroke-width="0.7" fill="none" stroke-linecap="round"/>
    ${nose}
    <path d="M114 24.2 C115 25 116.4 25.1 117.4 24.5" stroke="${C.coatDeep}" stroke-width="0.6" fill="none" stroke-linecap="round" opacity="0.7"/>
    ${antler(0, 0, C.antler, C.antlerLit)}
  </g>`;
}

const frames = [0, 1].flatMap((row) => Array.from({ length: FRAMES }, (_, i) => reindeer(i, row)));
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * FRAMES}" height="${H * 2}" viewBox="0 0 ${W * FRAMES} ${H * 2}"
     data-frame-width="${W}" data-frame-height="${H}" data-frames="${FRAMES}" data-nose-x="${NOSE.x + OX}" data-nose-y="${NOSE.y + OY}" data-lift="${LIFT}">
  <!-- Generated by scripts/reindeer-sprites.js; edit that instead. -->
  <defs>
    <linearGradient id="coat" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${C.coatLit}"/><stop offset="0.45" stop-color="${C.coat}"/><stop offset="1" stop-color="${C.coatShade}"/>
    </linearGradient>
    <radialGradient id="brass" cx="0.35" cy="0.3" r="0.75">
      <stop offset="0" stop-color="#fbe8ad"/><stop offset="0.6" stop-color="#c9a45a"/><stop offset="1" stop-color="#8a6d34"/>
    </radialGradient>
    <radialGradient id="red" cx="0.35" cy="0.3" r="0.75">
      <stop offset="0" stop-color="#ff8a70"/><stop offset="0.55" stop-color="#e5251a"/><stop offset="1" stop-color="#a3120b"/>
    </radialGradient>
    <radialGradient id="glow">
      <stop offset="0" stop-color="#ff4a30" stop-opacity="0.75"/><stop offset="1" stop-color="#ff4a30" stop-opacity="0"/>
    </radialGradient>
  </defs>${frames.join('')}
</svg>
`;

const out = join(dirname(fileURLToPath(import.meta.url)), '../public/sprites/reindeer.svg');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, svg);
console.log(`wrote ${out}`);
