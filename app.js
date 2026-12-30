import { h, render } from 'preact';
import { useState, useEffect, useRef, useMemo } from 'preact/hooks';
import htm from 'htm';
import T from './theory.js';
import Synth from './audio.js';
import { STRINGS, langFromUrl, setLangInUrl } from './i18n.js';
import '@fontsource/gfs-didot/greek.css';
import '@fontsource/gfs-didot/latin.css';
import '@fontsource/commissioner/greek-400.css';
import '@fontsource/commissioner/latin-400.css';
import '@fontsource/commissioner/greek-500.css';
import '@fontsource/commissioner/latin-500.css';
import '@fontsource/commissioner/greek-600.css';
import '@fontsource/commissioner/latin-600.css';
import './app.css';

const html = htm.bind(h);

// ---------- Small UI pieces ----------

function Select({ label, value, options, onChange, note, disabled }) {
  return html`
    <label class="field" title=${note || undefined}>
      <span class=${'field-label' + (note ? ' has-tip' : '')}>${label}</span>
      <span class="select-wrap">
        <select value=${value} disabled=${disabled} onChange=${(e) => onChange(e.currentTarget.value)}>
          ${options.length
            ? options.map((o) => html`<option value=${o.value}>${o.label}</option>`)
            : html`<option value="">—</option>`}
        </select>
      </span>
    </label>`;
}

function Toggle({ label, hint, checked, onChange }) {
  return html`
    <label class="toggle" title=${hint || undefined}>
      <input type="checkbox" checked=${checked} onChange=${(e) => onChange(e.currentTarget.checked)} />
      <span class="toggle-track" aria-hidden="true"><span class="toggle-thumb"></span></span>
      <span class=${'toggle-text' + (hint ? ' has-tip' : '')}>${label}</span>
    </label>`;
}

function Segmented({ label, options, value, onChange }) {
  return html`
    <div class="segmented" role="radiogroup" aria-label=${label}>
      ${options.map((o) => html`
        <button type="button" role="radio" aria-checked=${o.value === value}
                class=${o.value === value ? 'on' : ''} onClick=${() => onChange(o.value)}>${o.label}</button>`)}
    </div>`;
}

const SunIcon = () => html`
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
  </svg>`;
const MoonIcon = () => html`
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
    <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />
  </svg>`;
const PlayIcon = () => html`
  <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="currentColor"><path d="M7 4.5v15l12.5-7.5z" /></svg>`;
const StopIcon = () => html`
  <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" fill="currentColor"><rect x="5" y="5" width="14" height="14" /></svg>`;
const RestartIcon = () => html`
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" />
  </svg>`;

const Meander = () => html`<div class="meander" aria-hidden="true"></div>`;

// ---------- Piano ----------

const WHITE_PCS = [0, 2, 4, 5, 7, 9, 11];
const isBlack = (m) => !WHITE_PCS.includes(T.pc(m));

function Piano({ low, high, active, scalePcs, root, target, keyLabels, nameOf, ariaLabel, onPress, onRelease }) {
  const WW = 26, WH = 120, BW = 16, BH = 76;
  const { whites, blacks, width } = useMemo(() => {
    const whites = [], blacks = [];
    let x = 0;
    for (let m = low; m <= high; m++) {
      if (isBlack(m)) blacks.push({ m, x: x - BW / 2 });
      else { whites.push({ m, x }); x += WW; }
    }
    return { whites, blacks, width: x };
  }, [low, high]);

  const pointers = useRef(new Map());
  const down = (e, m) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, m);
    onPress(m);
  };
  const up = (e) => {
    const m = pointers.current.get(e.pointerId);
    if (m !== undefined) { pointers.current.delete(e.pointerId); onRelease(m); }
  };
  const cls = (base, m) => [base,
    active[m] && 'active', target === m && 'target',
    scalePcs.includes(T.pc(m)) && 'inscale', T.pc(m) === root && 'root'].filter(Boolean).join(' ');
  const dot = (m) => scalePcs.includes(T.pc(m)) && !active[m];

  return html`
    <svg class="piano" viewBox=${`0 0 ${width} ${WH + 2}`} role="group" aria-label=${ariaLabel}>
      ${whites.map(({ m, x }) => html`
        <g key=${m} onPointerDown=${(e) => down(e, m)} onPointerUp=${up} onPointerCancel=${up}>
          <rect x=${x + 0.5} y="0.5" width=${WW - 1} height=${WH} rx="2" class=${cls('wkey', m)} />
          ${dot(m) && html`<circle cx=${x + WW / 2} cy=${WH - 28} r="4.5" class=${cls('kdot', m)} />`}
          ${(T.pc(m) === 0 || keyLabels) && html`
            <text x=${x + WW / 2} y=${WH - 9} class="klabel">${nameOf(m, T.pc(m) === 0)}</text>`}
        </g>`)}
      ${blacks.map(({ m, x }) => html`
        <g key=${m} onPointerDown=${(e) => down(e, m)} onPointerUp=${up} onPointerCancel=${up}>
          <rect x=${x} y="0.5" width=${BW} height=${BH} rx="1.5" class=${cls('bkey', m)} />
          ${dot(m) && html`<circle cx=${x + BW / 2} cy=${BH - 14} r="3.5" class=${cls('kdot dark', m)} />`}
        </g>`)}
    </svg>`;
}

// ---------- Fretboard ----------

const INLAYS = [3, 5, 7, 9, 15, 17, 19, 21];

function Fretboard({ courses, frets, active, activePcs, anyOctave, showScale, scalePcs, root, target, doubled, nameOf, ariaLabel }) {
  const PADL = 44, W = 920, TOP = 22;
  const gap = doubled ? 34 : 28;
  const norm = 1 - Math.pow(2, -frets / 12);
  const fx = (n) => PADL + (W * (1 - Math.pow(2, -n / 12))) / norm;
  const sy = (i) => TOP + i * gap;
  const last = sy(courses.length - 1);
  const height = TOP * 2 + gap * (courses.length - 1) + 18;
  const midY = (sy(0) + last) / 2;
  const mid = (n) => (fx(n - 1) + fx(n)) / 2;
  const fretList = Array.from({ length: frets + 1 }, (_, n) => n);

  const markers = [];
  courses.forEach((course, i) => {
    for (let f = 0; f <= frets; f++) {
      const pitches = course.map((p) => p + f);
      const p0 = pitches[0];
      const pcv = T.pc(p0);
      const played = anyOctave ? activePcs.includes(pcv) : pitches.some((p) => active[p]);
      const isTarget = target != null && (anyOctave ? T.pc(target) === pcv : pitches.includes(target));
      const inScale = showScale && scalePcs.includes(pcv);
      if (!played && !isTarget && !inScale) continue;
      const kind = played ? 'played' : inScale ? (pcv === root ? 'root' : 'scale') : 'ghost';
      markers.push({ key: `${i}:${f}`, x: f === 0 ? PADL - 22 : mid(f), y: sy(i), label: nameOf(p0, false), kind, isTarget });
    }
  });

  return html`
    <svg class="fretboard" viewBox=${`0 0 ${PADL + W + 8} ${height}`} role="img" aria-label=${ariaLabel}>
      <rect x=${PADL} y=${sy(0) - 12} width=${W} height=${last - sy(0) + 24} class="board" />
      ${fretList.filter((n) => INLAYS.includes(n)).map((n) => html`<circle cx=${mid(n)} cy=${midY} r="5" class="inlay" />`)}
      ${frets >= 12 && html`
        <circle cx=${mid(12)} cy=${midY - 17} r="5" class="inlay" />
        <circle cx=${mid(12)} cy=${midY + 17} r="5" class="inlay" />`}
      ${fretList.map((n) => html`
        <line x1=${fx(n)} x2=${fx(n)} y1=${sy(0) - 12} y2=${last + 12} class=${n === 0 ? 'nut' : 'fret'} />`)}
      ${courses.map((_, i) => doubled
        ? html`
          <line x1=${PADL - 6} x2=${PADL + W} y1=${sy(i) - 3} y2=${sy(i) - 3} class="string" />
          <line x1=${PADL - 6} x2=${PADL + W} y1=${sy(i) + 3} y2=${sy(i) + 3} class="string" />`
        : html`<line x1=${PADL - 6} x2=${PADL + W} y1=${sy(i)} y2=${sy(i)} class="string" style=${{ strokeWidth: 1 + i * 0.3 }} />`)}
      ${fretList.slice(1).map((n) => html`<text x=${mid(n)} y=${height - 4} class="fretnum">${n}</text>`)}
      ${markers.map((mk) => html`
        <g key=${mk.key}>
          <circle cx=${mk.x} cy=${mk.y} r="11" class=${'marker ' + mk.kind} />
          ${mk.isTarget && html`<circle cx=${mk.x} cy=${mk.y} r="14.5" class="target-ring" />`}
          <text x=${mk.x} y=${mk.y + 3.5} class=${'mlabel ' + mk.kind + ([...mk.label].length > 3 ? ' long' : [...mk.label].length > 2 ? ' mid' : '')}>${mk.label}</text>
        </g>`)}
    </svg>`;
}

// ---------- App ----------

const KEYMAP = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, ';': 16 };
const clampLow = (v) => Math.min(84, Math.max(24, v));
const firstOf = (family) => Object.keys(T.SCALES).find((k) => T.SCALES[k].family === family);

function App() {
  const [lang, setLang] = useState(langFromUrl);
  const [root, setRoot] = useState(2); // D, the usual home of the dromoi
  const [family, setFamily] = useState('greek');
  const [scale, setScale] = useState(() => firstOf('greek'));
  const [instrument, setInstrument] = useState(() => Object.keys(T.INSTRUMENTS)[0]);
  const [tunings, setTunings] = useState(() => Object.fromEntries(Object.entries(T.INSTRUMENTS).map(([k, v]) => [k, Object.keys(v.tunings)[0]])));
  const [showScale, setShowScale] = useState(true);
  const [anyOctave, setAnyOctave] = useState(false);
  const [keyLabels, setKeyLabels] = useState(true);
  const [pianoLow, setPianoLow] = useState(48);
  const [practice, setPractice] = useState(false);
  const [step, setStep] = useState(0);
  const [misses, setMisses] = useState(0);
  const [lastResult, setLastResult] = useState(null);
  const [night, setNight] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
  const [active, setActive] = useState({});
  const [midi, setMidi] = useState({ status: 'idle', inputs: [], error: '' });
  const [selectedInput, setSelectedInput] = useState('all');
  const accessRef = useRef(null);

  const t = STRINGS[lang];
  const scaleDef = T.SCALES[scale];
  const scalePcs = useMemo(() => T.scalePcs(root, scale), [root, scale]);
  const spelling = useMemo(() => T.spell(root, scale), [root, scale]);
  const sequence = useMemo(() => T.practiceSequence(root, scale), [root, scale]);
  const activeList = Object.keys(active).map(Number).sort((a, b) => a - b);
  const activePcs = [...new Set(activeList.map(T.pc))];
  const done = practice && step >= sequence.length;
  const target = practice && !done ? sequence[step] : null;
  const inst = T.INSTRUMENTS[instrument];
  const tuning = inst.tunings[tunings[instrument]];
  const scaleOptions = Object.entries(T.SCALES).filter(([, s]) => s.family === family).map(([value, s]) => ({ value, label: s.label[lang] }));
  const familyOptions = T.FAMILIES.map((f) => ({ value: f.value, label: f.label[lang] }));
  const instrumentOptions = Object.entries(T.INSTRUMENTS).map(([value, s]) => ({ value, label: s.label[lang] }));

  // In-scale notes use the scale's spelling (B♯3 stays B♯3, not C4); others fall back to sharps/flats.
  const nameOf = (m, oct = true) => {
    const sp = spelling[T.pc(m)];
    if (!sp) return T.noteName(m, root, oct, lang);
    const n = T.localize(sp.name, lang);
    return oct ? n + (Math.floor((m - sp.acc) / 12) - 1) : n;
  };
  const degreeOf = (m) => {
    const i = scaleDef.steps.indexOf((T.pc(m) - root + 12) % 12);
    return i >= 0 ? scaleDef.degrees[i] : T.DEGREE_NAMES[(T.pc(m) - root + 12) % 12];
  };

  // Handlers read the latest values through a ref, so MIDI and key listeners never go stale.
  const live = useRef({});
  live.current = { practice, anyOctave, sequence, step: live.current.step ?? step, pianoLow };
  useEffect(() => { live.current.step = step; }, [step]);

  const reset = () => { live.current.step = 0; setStep(0); setMisses(0); setLastResult(null); };
  useEffect(reset, [root, scale, practice]);
  useEffect(() => { document.documentElement.classList.toggle('night', night); }, [night]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const switchLang = (next) => {
    setLangInUrl(next);
    setLang(next);
  };
  const changeFamily = (f) => {
    setFamily(f);
    if (T.SCALES[scale].family !== f) setScale(firstOf(f));
  };

  // fromPlayback: notes from the scale player never count towards practice.
  function noteOn(m, vel = 100, fromPlayback = false) {
    setActive((a) => ({ ...a, [m]: vel }));
    const L = live.current;
    Synth.noteOn(m, vel);
    if (!fromPlayback && L.practice && L.step < L.sequence.length) {
      const tgt = L.sequence[L.step];
      if (L.anyOctave ? T.pc(m) === T.pc(tgt) : m === tgt) {
        L.step += 1; setStep(L.step); setLastResult('hit');
      } else { setMisses((x) => x + 1); setLastResult('miss'); }
    }
  }
  function noteOff(m) {
    setActive((a) => { const n = { ...a }; delete n[m]; return n; });
    Synth.noteOff(m);
  }
  const handlers = useRef({});
  handlers.current = { noteOn, noteOff };

  // --- Scale player: up and down on repeat until stopped ---
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return undefined;
    Synth.ensure();
    const STEP_MS = 420, NOTE_MS = 340;
    let i = 0, current = null, next, release;
    const tick = () => {
      current = sequence[i];
      handlers.current.noteOn(current, 90, true);
      const playingNow = current;
      release = setTimeout(() => { handlers.current.noteOff(playingNow); current = null; }, NOTE_MS);
      i += 1;
      if (i >= sequence.length) i = 1; // the loop ends on the root, so don't play it twice
      next = setTimeout(tick, STEP_MS);
    };
    tick();
    return () => {
      clearTimeout(next);
      clearTimeout(release);
      if (current != null) handlers.current.noteOff(current);
    };
  }, [playing, sequence]);

  // --- Web MIDI ---
  const onMidiMessage = (e) => {
    const [status, d1, d2] = e.data;
    const cmd = status & 0xf0;
    if (cmd === 0x90 && d2 > 0) handlers.current.noteOn(d1, d2);
    else if (cmd === 0x80 || (cmd === 0x90 && d2 === 0)) handlers.current.noteOff(d1);
    else if (cmd === 0xb0 && d1 === 64) Synth.setSustain(d2 >= 64);
    else if (cmd === 0xb0 && (d1 === 120 || d1 === 123)) { setActive({}); Synth.allOff(); }
  };
  const selectedRef = useRef(selectedInput);
  selectedRef.current = selectedInput;
  function bindInputs() {
    const access = accessRef.current;
    if (!access) return;
    const inputs = [];
    let sel = selectedRef.current;
    access.inputs.forEach((input) => inputs.push({ id: input.id, name: input.name || 'MIDI' }));
    if (sel !== 'all' && !inputs.some((i) => i.id === sel)) { sel = 'all'; setSelectedInput('all'); }
    access.inputs.forEach((input) => { input.onmidimessage = sel === 'all' || sel === input.id ? onMidiMessage : null; });
    setMidi({ status: inputs.length ? 'connected' : 'nodevice', inputs, error: '' });
  }
  async function connectMidi() {
    Synth.ensure();
    if (!navigator.requestMIDIAccess) { setMidi((s) => ({ ...s, status: 'unsupported' })); return; }
    try {
      accessRef.current = await navigator.requestMIDIAccess();
      accessRef.current.onstatechange = bindInputs;
      bindInputs();
    } catch (err) {
      setMidi((s) => ({ ...s, status: 'denied', error: err?.message || String(err) }));
    }
  }
  useEffect(bindInputs, [selectedInput]);
  useEffect(() => {
    navigator.permissions?.query({ name: 'midi' })
      .then((p) => { if (p.state === 'granted' && navigator.requestMIDIAccess) connectMidi(); })
      .catch(() => {});
  }, []);

  // --- Computer keyboard ---
  useEffect(() => {
    const held = new Map();
    const typing = (e) => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    const keydown = (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || typing(e)) return;
      const k = e.key.toLowerCase();
      if (k === 'z') return setPianoLow((v) => clampLow(v - 12));
      if (k === 'x') return setPianoLow((v) => clampLow(v + 12));
      if (k in KEYMAP && !held.has(k)) {
        const m = live.current.pianoLow + 12 + KEYMAP[k];
        held.set(k, m);
        Synth.ensure();
        handlers.current.noteOn(m, 96);
      }
    };
    const keyup = (e) => {
      const k = e.key.toLowerCase();
      if (held.has(k)) { handlers.current.noteOff(held.get(k)); held.delete(k); }
    };
    const blur = () => { held.forEach((m) => handlers.current.noteOff(m)); held.clear(); };
    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', blur);
    };
  }, []);

  const midiStatus = midi.status === 'connected'
    ? (selectedInput === 'all' ? t.status.connected(midi.inputs.length) : (midi.inputs.find((i) => i.id === selectedInput) || {}).name)
    : t.status[midi.status];
  const inputOptions = midi.inputs.length
    ? [{ label: t.allInputs, value: 'all' }, ...midi.inputs.map((i) => ({ label: i.name, value: i.id }))]
    : [];

  return html`
    <div class="page">
      <header class="masthead">
        <div class="topbar">
          <span class="wordmark">Seikilos</span>
          <nav class="topbar-actions">
            <div class="lang" role="radiogroup" aria-label=${t.language}>
              ${[['el', 'ελ'], ['en', 'en']].map(([code, label]) => html`
                <a href=${'?lang=' + code} lang=${code} role="radio" aria-checked=${lang === code} class=${lang === code ? 'on' : ''}
                   onClick=${(e) => { e.preventDefault(); switchLang(code); }}>${label}</a>`)}
            </div>
            <button type="button" class="icon-btn" aria-label=${night ? t.daylight : t.evening} title=${night ? t.daylight : t.evening}
                    onClick=${() => setNight(!night)}>${night ? html`<${SunIcon} />` : html`<${MoonIcon} />`}</button>
          </nav>
        </div>
        <${Meander} />
      </header>

      <div class="columns">
        <section class="panel">
          <h2>${t.input}</h2>
          <div class="stack">
            <p class=${'status status-' + midi.status}><span class="status-dot"></span>${midiStatus}</p>
            <div class="row end">
              <div class="grow">
                <${Select} label=${t.midiInput} value=${selectedInput} options=${inputOptions}
                           onChange=${setSelectedInput} disabled=${midi.status !== 'connected'} />
              </div>
              <button type="button" class="btn" onClick=${connectMidi}>${midi.status === 'connected' ? t.refresh : t.connect}</button>
            </div>
            ${midi.status === 'unsupported' && html`<p class="notice">${t.unsupported}</p>`}
            ${midi.status === 'denied' && html`<p class="notice">${t.denied}${midi.error}</p>`}
            <${Toggle} label=${t.keyLabels} checked=${keyLabels} onChange=${setKeyLabels} />
          </div>
        </section>

        <section class="panel">
          <h2>${t.scale}</h2>
          <div class="stack">
            <${Segmented} label=${t.family} options=${familyOptions} value=${family} onChange=${changeFamily} />
            <div class="row end">
              <div class="w-root">
                <${Select} label=${t.root} value=${String(root)} options=${T.roots(lang)} onChange=${(v) => setRoot(Number(v))} />
              </div>
              <div class="grow">
                <${Select} label=${family === 'greek' ? t.dromos : t.scale} value=${scale} options=${scaleOptions}
                           onChange=${setScale} note=${[scaleDef.note?.[lang], family === 'greek' && t.dromoiTip].filter(Boolean).join(' ') || undefined} />
              </div>
              <button type="button" class=${'btn icon' + (playing ? ' on' : '')} aria-pressed=${playing}
                      aria-label=${playing ? t.stopScale : t.listen} title=${playing ? t.stopScale : t.listen}
                      onClick=${() => setPlaying(!playing)}>${playing ? html`<${StopIcon} />` : html`<${PlayIcon} />`}</button>
            </div>
            <ol class="degrees">
              ${scaleDef.steps.map((s, i) => {
                const p = (root + s) % 12;
                const c = ['degree', p === root && 'isroot', activePcs.includes(p) && 'held', target != null && T.pc(target) === p && 'next'].filter(Boolean).join(' ');
                return html`<li class=${c} key=${p}><span class="degree-note">${T.localize(spelling[p].name, lang)}</span><span class="degree-num">${scaleDef.degrees[i]}</span></li>`;
              })}
            </ol>
            <${Toggle} label=${t.practice} hint=${t.practiceTip} checked=${practice} onChange=${setPractice} />
            ${practice && html`
              <div class="practice">
                ${!done ? html`
                  <div class="practice-line">
                    <span class="practice-next">${t.play} <strong>${nameOf(target)}</strong></span>
                    <span class="chip">${degreeOf(target)}</span>
                    ${lastResult === 'hit' && html`<span class="chip good" aria-label=${t.hit}>✓</span>`}
                    ${lastResult === 'miss' && html`<span class="chip bad" aria-label=${t.miss}>✕</span>`}
                  </div>
                  <div class="progress"><div class="progress-fill" style=${{ width: `${(100 * step) / sequence.length}%` }}></div></div>
                  <p class="fine">${step + 1} / ${sequence.length}${misses ? html` · <span class="miss-count">✕ ${misses}</span>` : ''}</p>`
                : html`<p class="practice-done">Όπα!${misses ? html` <span class="miss-count">✕ ${misses}</span>` : ''}</p>`}
                <div><button type="button" class="btn icon" aria-label=${t.restart} title=${t.restart} onClick=${reset}><${RestartIcon} /></button></div>
              </div>`}
          </div>
        </section>
      </div>

      <section class="panel">
        <div class="panel-head">
          <h2 title=${t.keysTip}>${t.keyboard}</h2>
          <div class="row tight">
            <div class="held">
              ${activeList.length
                ? activeList.map((m) => html`
                    <span key=${m} class=${'chip ' + (scalePcs.includes(T.pc(m)) ? 'good' : 'bad')}>
                      ${nameOf(m)} · ${scalePcs.includes(T.pc(m)) ? degreeOf(m) : t.notInScale}
                    </span>`)
                : ''}
            </div>
            <button type="button" class="btn icon" aria-label=${t.octaveDown} onClick=${() => setPianoLow((v) => clampLow(v - 12))}>‹</button>
            <button type="button" class="btn icon" aria-label=${t.octaveUp} onClick=${() => setPianoLow((v) => clampLow(v + 12))}>›</button>
          </div>
        </div>
        <${Piano} low=${pianoLow} high=${pianoLow + 36} active=${active} scalePcs=${scalePcs} root=${root} target=${target}
                  keyLabels=${keyLabels} nameOf=${nameOf} ariaLabel=${t.pianoAria}
                  onPress=${(m) => { Synth.ensure(); noteOn(m, 96); }} onRelease=${noteOff} />
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2>${t.fretboard}</h2>
          <${Segmented} label=${t.instrument} options=${instrumentOptions} value=${instrument} onChange=${setInstrument} />
        </div>
        <div class="stack">
          <div class="row end wrap">
            <div class="w-tuning">
              <${Select} label=${t.tuning} value=${tunings[instrument]}
                         options=${Object.entries(inst.tunings).map(([value, tu]) => ({ value, label: T.tuningLabel(tu, lang) }))}
                         onChange=${(v) => setTunings({ ...tunings, [instrument]: v })}
                         note=${[tuning.note?.[lang], t.pitchTip].filter(Boolean).join(' ')} />
            </div>
            <${Toggle} label=${t.showScale} checked=${showScale} onChange=${setShowScale} />
            <${Toggle} label=${t.anyOctave} hint=${t.anyOctaveTip} checked=${anyOctave} onChange=${setAnyOctave} />
          </div>
          <div class="fret-scroll">
            <${Fretboard} courses=${tuning.courses} frets=${inst.frets} active=${active} activePcs=${activePcs}
                          anyOctave=${anyOctave} showScale=${showScale} scalePcs=${scalePcs} root=${root}
                          target=${target} doubled=${tuning.courses.some((c) => c.length > 1)} nameOf=${nameOf}
                          ariaLabel=${t.fretboard} />
          </div>
          <div class="legend">
            <span><i class="sw sw-played"></i>${t.legendPlayed}</span>
            <span><i class="sw sw-root"></i>${t.legendRoot}</span>
            <span><i class="sw sw-scale"></i>${t.legendScale}</span>
            <span><i class="sw sw-target"></i>${t.legendNext}</span>
          </div>
        </div>
      </section>
      <${Meander} />
    </div>`;
}

render(html`<${App} />`, document.getElementById('app'));
