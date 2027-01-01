// A Christmas tree beside the keyboard in Meraklis mode. Each note that is hit flies
// over from the song roll and hangs on it as an ornament; the star lights up at the end.
import { h } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import htm from 'htm';

const html = htm.bind(h);

const VIEW_W = 180, VIEW_H = 270, CX = 90;
const TIERS = [ // drawn bottom first, so the upper ones overlap the lower
  { top: 104, bottom: 210, half: 78 },
  { top: 66, bottom: 154, half: 60 },
  { top: 32, bottom: 102, half: 42 },
];
const COLORS = ['--terracotta', '--brass', '--blue', '--bone'];
const FLY_MS = 750;
// Each time the tree fills up it's cleared and grows a little for the next round, up to a
// limit. The size lasts as long as the page is open.
const BASE_W = 170, GROW_W = 16;
const MAX_W = 250; // reached on the 6th tree; after that only the presents and reindeer keep coming
const BURST_MS = 380;
// When a full tree is taken down, each ornament shoots up and bursts like a firework.
const RISE_MS = 420, SPARKLE_MS = 1100, STAGGER_MS = 900;

// Same tree every time: a seeded shuffle of spots, so ornaments spread evenly as they come.
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const inside = (x, y, pad) => TIERS.some(({ top, bottom, half }) => (
  y > top + pad * 2.5 && y < bottom - pad && Math.abs(x - CX) < ((y - top) / (bottom - top)) * half - pad * 1.3));
const SLOTS = (() => {
  const rand = seeded(12), slots = [];
  for (let tries = 0; tries < 20000 && slots.length < 160; tries++) {
    const x = CX - 80 + rand() * 160, y = 30 + rand() * 185, r = 3.6 + rand() * 2;
    if (!inside(x, y, r + 1) || slots.some((s) => Math.hypot(s.x - x, s.y - y) < s.r + r + 1.5)) continue;
    slots.push({ x, y, r, color: COLORS[Math.floor(rand() * COLORS.length)] });
  }
  return slots;
})();

// A tier with drooping branch tips along its bottom edge.
function tierPath({ top, bottom, half }) {
  const tips = 4, step = (2 * half) / tips;
  let d = `M${CX} ${top} L${CX + half} ${bottom}`;
  for (let i = 0; i < tips; i++) {
    const x = CX + half - step * i;
    d += ` Q${x - step / 2} ${bottom + 9} ${x - step} ${bottom}`;
  }
  return `${d} Z`;
}
const starPath = (() => {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 5 : 12;
    pts.push(`${(CX + r * Math.cos(a)).toFixed(1)} ${(24 + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join(' L')} Z`;
})();

// Presents under the tree: a few more each time it grows. They're piled up from the floor,
// each one dropped where the pile is lowest, near the middle, so the heap grows evenly.
const FLOOR = 267, PILE_LEFT = -14, PILE_RIGHT = 194;
const WRAPS = [
  ['--terracotta', '--bone'], ['--blue', '--brass'], ['--olive', '--bone'],
  ['--bone', '--terracotta'], ['--brass', '--blue'], ['--blue', '--bone'],
];
const PRESENTS = (() => {
  const rand = seeded(31), heights = new Array(PILE_RIGHT - PILE_LEFT).fill(0), out = [];
  for (let i = 0; i < 160; i++) {
    const w = Math.round(11 + rand() * 11), hgt = Math.round(8 + rand() * 8);
    let best = null;
    for (let x = PILE_LEFT; x + w <= PILE_RIGHT; x += 2) {
      const under = Math.max(...heights.slice(x - PILE_LEFT, x - PILE_LEFT + w));
      const cost = under + hgt + Math.abs(x + w / 2 - CX) * 0.32 + rand() * 3;
      if (!best || cost < best.cost) best = { x, under, cost };
    }
    heights.fill(best.under + hgt, best.x - PILE_LEFT, best.x - PILE_LEFT + w);
    const [paper, ribbon] = WRAPS[Math.floor(rand() * WRAPS.length)];
    out.push({ x: best.x, y: FLOOR - best.under - hgt, w, h: hgt, paper, ribbon, cross: rand() < 0.6, tilt: (rand() - 0.5) * 4 });
  }
  return out;
})();
// 3 to 5 presents for each tree grown so far.
const presentsFor = (round) => {
  let n = 0;
  for (let r = 1; r < round; r++) n += 3 + (r % 3);
  return Math.min(n, PRESENTS.length);
};

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lerp = (a, b, t) => a + (b - a) * t;
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// flightRef.current(from) sends a hit note to the tree: from is its block in window
// coordinates { x, y, w, h, text, size, delay }. Returns false if the tree can't take it
// (hidden on a small screen, or full with ornaments still landing), so the note can fly away instead.
export function ChristmasTree({ flightRef, hits, finished, round, onNextRound, label, countLabel }) {
  const svgRef = useRef(null);
  const canvasRef = useRef(null);
  const [count, setCount] = useState(0);
  const claimed = useRef(0);
  const landed = useRef(0);
  const flights = useRef([]);
  const bursts = useRef([]);
  const rockets = useRef([]);
  const frame = useRef(0);

  // A new start (or a new song) takes the ornaments down; the tree keeps its size.
  useEffect(() => {
    if (hits !== 0) return;
    flights.current = [];
    bursts.current = [];
    rockets.current = [];
    claimed.current = 0;
    landed.current = 0;
    setCount(0);
  }, [hits]);

  const hang = (slot) => {
    landed.current = Math.max(landed.current, slot + 1);
    setCount(landed.current);
  };

  const draw = () => {
    frame.current = 0;
    const canvas = canvasRef.current, svg = svgRef.current;
    if (!canvas || !svg) return;
    const dpr = window.devicePixelRatio || 1;
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    }
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);

    const css = getComputedStyle(document.documentElement);
    const color = (name) => css.getPropertyValue(name).trim();
    const box = svg.getBoundingClientRect(), k = box.width / VIEW_W;
    const now = performance.now();

    flights.current = flights.current.filter((f) => {
      const t = Math.min(1, (now - f.born) / FLY_MS);
      if (t < 0) return true;
      const slot = SLOTS[f.slot];
      const tx = box.left + slot.x * k, ty = box.top + slot.y * k, tr = slot.r * k;
      if (t >= 1) {
        hang(f.slot);
        bursts.current.push({ x: tx, y: ty, born: now, color: slot.color });
        return false;
      }
      const e = ease(t);
      const cx = (f.x + tx) / 2, cy = Math.min(f.y, ty) - 110;
      const x = lerp(lerp(f.x, cx, e), lerp(cx, tx, e), e);
      const y = lerp(lerp(f.y, cy, e), lerp(cy, ty, e), e);
      const w = lerp(f.w, tr * 2, e), hh = lerp(f.h, tr * 2, e);

      f.trail.push([x, y]);
      if (f.trail.length > 10) f.trail.shift();
      g.fillStyle = color('--brass');
      f.trail.forEach(([px, py], i) => {
        g.globalAlpha = (i / f.trail.length) * 0.6;
        g.beginPath(); g.arc(px, py, 1 + i * 0.2, 0, Math.PI * 2); g.fill();
      });

      g.save();
      g.translate(x, y);
      g.rotate(f.spin * Math.sin(Math.PI * t));
      g.shadowColor = color('--terracotta');
      g.shadowBlur = 14 * (1 - e) + 4;
      g.beginPath();
      g.roundRect(-w / 2, -hh / 2, w, hh, (Math.min(w, hh) / 2) * e);
      g.globalAlpha = 1;
      g.fillStyle = color('--olive');
      g.fill();
      g.globalAlpha = e;
      g.fillStyle = color(slot.color);
      g.fill();
      if (f.text != null && t < 0.5) {
        g.shadowBlur = 0;
        g.globalAlpha = 1 - t * 2;
        g.fillStyle = color('--card');
        g.font = `600 ${f.size}px ${color('--sans')}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(f.text, 0, 1);
      }
      g.restore();
      return true;
    });

    rockets.current = rockets.current.filter((r) => {
      const age = now - r.born;
      if (age < 0) { // still hanging, waiting for its turn
        g.globalAlpha = 1;
        g.fillStyle = color(r.color);
        g.beginPath(); g.arc(r.x, r.y, r.r, 0, Math.PI * 2); g.fill();
        return true;
      }
      if (age < RISE_MS) {
        const t = age / RISE_MS, lift = r.height * (1 - (1 - t) ** 2);
        const y = r.y - lift, x = r.x + r.drift * t;
        g.globalAlpha = 0.5;
        g.fillStyle = color('--brass');
        for (let i = 1; i <= 5; i++) g.fillRect(x - 1 + (Math.random() - 0.5) * 3, y + i * 5 * (1 - t * 0.5), 2, 2);
        g.globalAlpha = 1;
        g.fillStyle = color(r.color);
        g.beginPath(); g.arc(x, y, r.r * (1 - t * 0.4), 0, Math.PI * 2); g.fill();
        return true;
      }
      const s = (age - RISE_MS) / 1000;
      if (s * 1000 > SPARKLE_MS) return false;
      const fade = 1 - (s * 1000) / SPARKLE_MS;
      const cx = r.x + r.drift, cy = r.y - r.height;
      r.sparks.forEach((p, i) => {
        const spread = (1 - Math.exp(-3 * s)) / 3; // slows down as it spreads
        const x = cx + p.vx * spread, y = cy + p.vy * spread + 90 * s * s;
        g.globalAlpha = fade * (0.6 + 0.4 * Math.sin(age * 0.05 + i)); // twinkle
        g.fillStyle = i % 3 ? color(r.color) : color('--brass');
        g.fillRect(x - p.size / 2, y - p.size / 2, p.size, p.size);
      });
      return true;
    });

    bursts.current = bursts.current.filter((b) => {
      const age = (now - b.born) / BURST_MS;
      if (age >= 1) return false;
      g.globalAlpha = 1 - age;
      g.fillStyle = color(b.color);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4, d = 4 + age * 16;
        g.fillRect(b.x + Math.cos(a) * d - 1, b.y + Math.sin(a) * d - 1, 2, 2);
      }
      return true;
    });
    g.globalAlpha = 1;

    if (flights.current.length || bursts.current.length || rockets.current.length) frame.current = requestAnimationFrame(draw);
  };

  flightRef.current = (from) => {
    const svg = svgRef.current;
    if (!svg || !svg.getClientRects().length) return false;
    if (claimed.current >= SLOTS.length) {
      if (landed.current < SLOTS.length) return false;
      // The full tree has had its moment: its ornaments go up as fireworks, and a bigger tree follows.
      if (!reducedMotion()) {
        const box = svg.getBoundingClientRect(), k = box.width / VIEW_W, start = performance.now();
        rockets.current.push(...SLOTS.map((slot) => ({
          x: box.left + slot.x * k, y: box.top + slot.y * k, r: slot.r * k, color: slot.color,
          born: start + Math.random() * STAGGER_MS,
          height: 90 + Math.random() * 140, drift: (Math.random() - 0.5) * 80,
          sparks: Array.from({ length: 22 }, () => {
            const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 220;
            return { vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: 1.5 + Math.random() * 2 };
          }),
        })));
      }
      claimed.current = 0;
      landed.current = 0;
      setCount(0);
      onNextRound();
    }
    const slot = claimed.current++;
    if (reducedMotion()) { hang(slot); return true; }
    flights.current.push({
      ...from, slot, born: performance.now() + (from.delay || 0), trail: [],
      spin: (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 3),
    });
    if (!frame.current) frame.current = requestAnimationFrame(draw);
    return true;
  };

  useEffect(() => () => {
    cancelAnimationFrame(frame.current);
    flightRef.current = null;
  }, []);

  const lit = count > 0 && (finished || count >= SLOTS.length);
  return html`
    <div class="tree-side" style=${{ width: `${Math.min(BASE_W + GROW_W * (round - 1), MAX_W)}px` }}>
      <svg ref=${svgRef} class="tree" viewBox=${`0 0 ${VIEW_W} ${VIEW_H}`} role="img" aria-label=${`${label}: ${countLabel(count, round)}`}>
        <rect x="81" y="200" width="18" height="26" class="tree-trunk" />
        ${TIERS.map((tier) => html`
          <g>
            <path d=${tierPath(tier)} class="tree-tier" />
            <path d=${`M${CX} ${tier.top} L${CX + tier.half} ${tier.bottom} L${CX} ${tier.bottom} Z`} class="tree-shade" />
          </g>`)}
        ${SLOTS.slice(0, count).map((s, i) => html`
          <g key=${i} class="ornament" transform=${`translate(${s.x.toFixed(1)} ${s.y.toFixed(1)})`}>
            <g class="ornament-body">
              <rect x="-1.5" y=${-s.r - 2} width="3" height="2.5" class="ornament-cap" />
              <circle r=${s.r} style=${{ fill: `var(${s.color})` }} />
              <circle cx=${-s.r / 3} cy=${-s.r / 3} r=${s.r / 3} class="ornament-shine" />
            </g>
          </g>`)}
        <path d=${starPath} class=${'tree-star' + (lit ? ' lit' : '')} />
        <path d="M56 222 H124 V230 H56 Z M60 230 H120 L113 266 H67 Z" class="tree-pot" />
        <path d="M63 244 H117" class="tree-pot-band" />
        ${PRESENTS.slice(0, presentsFor(round)).map((p, i) => html`
          <g key=${i} transform=${`rotate(${p.tilt.toFixed(1)} ${p.x + p.w / 2} ${p.y + p.h})`}>
            <g class="present" style=${{ animationDelay: `${Math.max(0, i - presentsFor(round - 1)) * 160}ms` }}>
              <rect x=${p.x} y=${p.y} width=${p.w} height=${p.h} style=${{ fill: `var(${p.paper})` }} class="present-box" />
              <rect x=${p.x - 1} y=${p.y} width=${p.w + 2} height="2.5" style=${{ fill: `var(${p.paper})` }} class="present-lid" />
              <rect x=${p.x + p.w / 2 - 1.2} y=${p.y} width="2.4" height=${p.h} style=${{ fill: `var(${p.ribbon})` }} />
              ${p.cross && html`<rect x=${p.x} y=${p.y + p.h / 2 - 1.2} width=${p.w} height="2.4" style=${{ fill: `var(${p.ribbon})` }} />`}
              <ellipse cx=${p.x + p.w / 2 - 2.4} cy=${p.y - 1.2} rx="2.4" ry="1.6" style=${{ fill: 'none', stroke: `var(${p.ribbon})`, strokeWidth: 1.4 }} />
              <ellipse cx=${p.x + p.w / 2 + 2.4} cy=${p.y - 1.2} rx="2.4" ry="1.6" style=${{ fill: 'none', stroke: `var(${p.ribbon})`, strokeWidth: 1.4 }} />
            </g>
          </g>`)}
      </svg>
      <p class="fine tree-count">${countLabel(count, round)}</p>
      <canvas ref=${canvasRef} class="tree-flights" aria-hidden="true"></canvas>
    </div>`;
}
