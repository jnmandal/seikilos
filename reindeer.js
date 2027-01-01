// Reindeer that join Meraklis mode: one more each time a tree is filled and taken down, up to
// eight, and then a ninth with a glowing red nose. After that the herd is complete.
// Each flies in from above, then buzzes around one of the next notes to play, and now and
// then loops the loop on a hit, galloping through the air with a sparkle trail.
import { h } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import htm from 'htm';

const html = htm.bind(h);

// The spritesheet is made by scripts/reindeer-sprites.js: a gallop cycle facing right,
// a plain reindeer on the first row and the red-nosed one on the second.
const SHEET_URL = 'sprites/reindeer.svg';
const SCALE = 0.45;            // sheet units to screen px: a frame is about 58 × 53px
const GALLOP_FPS = 14;
const FLIP_MS = 550;
const TRAIL_MS = 520;
const APART = 46;              // reindeer keep about this far from each other
const HERD_MAX = 9;            // the last one has the red nose

// The sheet is drawn once, at the screen's resolution, into a canvas that frames are cut from.
let sheet = null, loading = null;
function sheetFor(dpr) {
  if (sheet?.dpr === dpr || loading) return sheet;
  loading = (async () => {
    const text = await (await fetch(SHEET_URL)).text();
    const root = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
    const num = (name) => Number(root.getAttribute(name));
    const k = SCALE * dpr;
    const w = Math.ceil(num('width') * k), hgt = Math.ceil(num('height') * k);
    root.setAttribute('width', w); // so the browser draws the vectors at full size, not a blurry scale-up
    root.setAttribute('height', hgt);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)], { type: 'image/svg+xml' }));
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = w; c.height = hgt;
      c.getContext('2d').drawImage(img, 0, 0, w, hgt);
      sheet = {
        dpr, k, canvas: c,
        fw: num('data-frame-width'), fh: num('data-frame-height'), frames: num('data-frames'),
        nose: { x: num('data-nose-x'), y: num('data-nose-y') }, lift: num('data-lift') || 0,
      };
    } finally {
      URL.revokeObjectURL(url);
    }
  })().catch((err) => console.warn('Could not load the reindeer:', err)).finally(() => { loading = null; });
  return sheet;
}

function newReindeer(x, redNose) {
  return {
    redNose,
    x, y: -60, vx: (Math.random() - 0.5) * 100, vy: 0, // starts above the window, then flies down
    angle: Math.random() * Math.PI * 2,
    turn: (Math.random() < 0.5 ? -1 : 1) * (2.2 + Math.random() * 1.2), // which way round, and how fast
    reach: 34 + Math.random() * 18,
    wobble: Math.random() * 10,
    facing: 1, bob: Math.random() * 6, gallop: Math.random() * 6, flipBorn: -Infinity, trail: [],
  };
}

// aimRef.current(i) gives the point the i-th reindeer circles, in window coordinates, or null.
// cheerRef.current() is called when a note is hit.
export function Reindeer({ count, aimRef, cheerRef }) {
  const canvasRef = useRef(null);
  const herd = useRef([]);
  const still = useRef(false);

  // New reindeer join; the ones already here stay where they are.
  const fallback = () => ({ x: window.innerWidth / 2, y: 120 });
  while (herd.current.length < Math.min(count, HERD_MAX)) {
    const aim = aimRef.current?.(herd.current.length) ?? fallback();
    herd.current.push(newReindeer(aim.x, herd.current.length === HERD_MAX - 1));
  }
  herd.current.length = Math.min(count, HERD_MAX);

  useEffect(() => {
    const canvas = canvasRef.current;
    still.current = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let last = performance.now(), frame = 0;

    cheerRef.current = () => {
      if (still.current || !herd.current.length || Math.random() > 0.35) return;
      const me = herd.current[Math.floor(Math.random() * herd.current.length)];
      const now = performance.now();
      if (now - me.flipBorn > FLIP_MS * 1.5) me.flipBorn = now;
    };

    const tick = () => {
      frame = requestAnimationFrame(tick);
      if (!canvas.getClientRects().length) return; // hidden on a small screen
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      const deer = herd.current;

      deer.forEach((me, i) => {
        const aim = aimRef.current?.(i) ?? fallback();
        if (still.current) {
          me.x += (aim.x - 30 - i * APART - me.x) * Math.min(1, dt * 2);
          me.y += (aim.y - 40 - me.y) * Math.min(1, dt * 2);
          return;
        }
        // Circle the note on a wobbly ellipse, pulled along by a spring...
        me.angle += dt * (me.turn + Math.sin(t * 0.7 + me.wobble) * 1.1);
        const radius = me.reach + Math.sin(t * 1.3 + me.wobble) * 12;
        const tx = aim.x + Math.cos(me.angle) * radius;
        const ty = aim.y - 30 + Math.sin(me.angle) * radius * 0.5;
        let ax = (tx - me.x) * 26 - me.vx * 5.5;
        let ay = (ty - me.y) * 26 - me.vy * 5.5;
        // ...without bumping into the others.
        deer.forEach((other) => {
          if (other === me) return;
          const dx = me.x - other.x, dy = me.y - other.y, d = Math.hypot(dx, dy) || 1;
          if (d < APART) { ax += (dx / d) * (APART - d) * 40; ay += (dy / d) * (APART - d) * 40; }
        });
        me.vx += ax * dt;
        me.vy += ay * dt;
        me.x += me.vx * dt;
        me.y += me.vy * dt;
        if (me.vx > 30) me.facing = 1;
        else if (me.vx < -30) me.facing = -1;
        me.bob += dt * 7;
        me.gallop += dt * GALLOP_FPS;
        if (Math.random() < 0.7) {
          me.trail.push({ x: me.x - me.facing * 24, y: me.y + 4 + (Math.random() - 0.5) * 8, born: now, size: 1 + Math.random() * 2.2 });
        }
      });

      const dpr = window.devicePixelRatio || 1;
      const W = canvas.clientWidth, H = canvas.clientHeight;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      }
      const g = canvas.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const css = getComputedStyle(document.documentElement);
      const sparkle = [css.getPropertyValue('--brass').trim(), css.getPropertyValue('--bone').trim()];
      const art = sheetFor(dpr);

      deer.forEach((me) => {
        me.trail = me.trail.filter((p) => now - p.born < TRAIL_MS);
        me.trail.forEach((p, j) => {
          const age = (now - p.born) / TRAIL_MS;
          g.globalAlpha = (1 - age) * (0.6 + 0.4 * Math.sin(now * 0.03 + j));
          g.fillStyle = sparkle[j % 2];
          g.fillRect(p.x - p.size / 2, p.y - p.size / 2 + age * 10, p.size, p.size);
        });
      });
      g.globalAlpha = 1;

      if (!art) return; // still loading
      const fw = art.fw * SCALE, fh = art.fh * SCALE;
      deer.forEach((me) => {
        const flip = Math.min(1, (now - me.flipBorn) / FLIP_MS);
        const tilt = still.current ? 0 : Math.max(-0.4, Math.min(0.4, me.vy / 600)); // nose down when diving
        const cell = still.current ? 0 : Math.floor(me.gallop) % art.frames;
        const row = me.redNose ? 1 : 0;
        g.save();
        g.translate(me.x, me.y + (still.current ? 0 : Math.sin(me.bob) * 2.5));
        // Mirrored so it faces where it flies.
        g.scale(me.facing, 1);
        g.rotate(tilt - (flip < 1 ? Math.PI * 2 * (1 - (1 - flip) ** 2) : 0));
        g.shadowColor = sparkle[0];
        g.shadowBlur = 8;
        g.drawImage(art.canvas, cell * art.fw * art.k, row * art.fh * art.k, art.fw * art.k, art.fh * art.k, -fw / 2, -fh / 2, fw, fh);
        if (me.redNose) {
          // A pulsing glow on top of the nose drawn in the sheet, which bobs with the gallop.
          const bob = Math.sin((cell / art.frames) * Math.PI * 2) * art.lift;
          const nx = (art.nose.x - art.fw / 2) * SCALE, ny = (art.nose.y + bob - art.fh / 2) * SCALE;
          const pulse = 0.5 + 0.5 * Math.sin(now * 0.006);
          const halo = g.createRadialGradient(nx, ny, 0, nx, ny, 7 + pulse * 5);
          halo.addColorStop(0, `rgb(255 70 45 / ${0.45 + pulse * 0.35})`);
          halo.addColorStop(1, 'rgb(255 70 45 / 0)');
          g.shadowBlur = 0;
          g.fillStyle = halo;
          g.beginPath(); g.arc(nx, ny, 7 + pulse * 5, 0, Math.PI * 2); g.fill();
        }
        g.restore();
      });
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      cheerRef.current = null;
    };
  }, []);

  return html`<canvas ref=${canvasRef} class="reindeer" aria-hidden="true"></canvas>`;
}
