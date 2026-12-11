/** Interactive ETS train explorer — SVG track, animated train, full controls.
 *  Train pauses at each station; arrival updates the destination panel.
 *  Simulation only — not live train tracking (labelled in the UI). */

import { stations } from './data.js';
import { fmtDuration, nextDepartures, railEtas } from './engine.js';
import { pushFeed } from './store.js';

const H = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let api = null; // bound per render

export function mountTrain(root, { onSelect }) {
  const W = 1000, Ht = 190, PAD = 60;
  const n = stations.length;
  const xs = stations.map((_, i) => PAD + (i * (W - PAD * 2)) / (n - 1));
  const y = 92;

  root.innerHTML = `
  <div class="train-explorer">
    <div class="train-stage" id="trainStage">
      <svg viewBox="0 0 ${W} ${Ht}" preserveAspectRatio="none" style="width:100%;height:auto;display:block">
        <defs>
          <linearGradient id="tgrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stop-color="#142B46"/><stop offset="1" stop-color="#27436a"/>
          </linearGradient>
        </defs>
        <!-- ground line -->
        <line x1="0" y1="${y + 26}" x2="${W}" y2="${y + 26}" stroke="#e8e8e6" stroke-width="2"/>
        <!-- track: sleepers + rails -->
        <rect x="${PAD - 40}" y="${y - 1.5}" width="${W - PAD * 2 + 80}" height="3" fill="#c9cdd3" rx="1.5"/>
        ${Array.from({ length: 48 }, (_, i) => {
          const x = PAD - 36 + (i * (W - PAD * 2 + 72)) / 47;
          return `<rect x="${x}" y="${y - 7}" width="4" height="14" rx="1" fill="#dfe2e6"/>`;
        }).join('')}
        <rect x="${PAD - 40}" y="${y - 3}" width="${W - PAD * 2 + 80}" height="2" fill="#8B2332" rx="1" opacity=".55"/>
        <!-- travelled overlay (drawn dynamically) -->
        <line id="travelled" x1="${xs[0]}" y1="${y - 3}" x2="${xs[0]}" y2="${y - 3}" stroke="#142B46" stroke-width="2.5" stroke-linecap="round"/>
        <!-- stations -->
        ${stations.map((s, i) => `
          <g class="tstat" data-i="${i}" style="cursor:pointer">
            <circle cx="${xs[i]}" cy="${y}" r="9" fill="#fff" stroke="#142B46" stroke-width="3"/>
            <circle cx="${xs[i]}" cy="${y}" r="3.5" fill="#142B46"/>
            <text x="${xs[i]}" y="${y + 30}" text-anchor="middle" font-size="13" font-weight="700" fill="#1a1d21" font-family="Inter,sans-serif">${H(s.name)}</text>
            <text x="${xs[i]}" y="${y + 46}" text-anchor="middle" font-size="10" fill="#8a919c" font-family="Inter,sans-serif">${H(s.district)}</text>
          </g>`).join('')}
        <!-- train -->
        <g id="theTrain" style="cursor:grab">
          <rect x="-34" y="${y - 20}" width="68" height="24" rx="11" fill="url(#tgrad)"/>
          <rect x="-24" y="${y - 15}" width="14" height="8" rx="2" fill="#dfe6ee"/>
          <rect x="-6" y="${y - 15}" width="14" height="8" rx="2" fill="#dfe6ee"/>
          <rect x="12" y="${y - 15}" width="14" height="8" rx="2" fill="#dfe6ee"/>
          <circle cx="-16" cy="${y + 5}" r="3.4" fill="#0d1117"/>
          <circle cx="16" cy="${y + 5}" r="3.4" fill="#0d1117"/>
          <path d="M34 ${y - 8} l6 6 -6 6" fill="none" stroke="#e8c88a" stroke-width="2"/>
        </g>
        <!-- transparent drag hit area over the track -->
        <rect id="trackHit" x="0" y="${y - 34}" width="${W}" height="68" fill="transparent" style="cursor:grab"/>
      </svg>
    </div>
    <div class="train-controls">
      <button class="tbtn" id="tPrev" title="Previous station">◀ Prev</button>
      <button class="tbtn tplay" id="tPlay" title="Play journey">▶ Auto journey</button>
      <button class="tbtn" id="tNext" title="Next station">Next ▶</button>
      <button class="tbtn" id="tRestart" title="Restart">↺</button>
      <input type="range" id="tSlider" min="0" max="1000" value="0" aria-label="Journey progress"/>
      <span class="tread" id="tRead">JB Sentral</span>
    </div>
    <div class="train-note">Interactive simulation along the demonstration route — not live train tracking.</div>
  </div>`;

  const train = root.querySelector('#theTrain');
  const travelled = root.querySelector('#travelled');
  const slider = root.querySelector('#tSlider');
  const read = root.querySelector('#tRead');
  const stage = root.querySelector('#trainStage');
  const hit = root.querySelector('#trackHit');
  const dots = [...root.querySelectorAll('.tstat')];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const posFor = (t) => PAD + (t / 1000) * (W - PAD * 2);
  let pos = 0;            // 0..1000 along track
  let departed = false;   // true once the train leaves a station zone (prevents re-dwell)
  let playing = false;
  let dir = 1;
  let raf = null;
  let dwellUntil = 0;

  function stationAt(t) { return stations.findIndex((_, i) => Math.abs(xs[i] - posFor(t)) < 1); }

  function paint() {
    const x = posFor(pos);
    train.setAttribute('transform', `translate(${x},0)`);
    const near = stations.reduce((best, s, i) => Math.abs(xs[i] - x) < Math.abs(xs[best] - x) ? i : best, 0);
    dots.forEach((d, i) => {
      d.querySelector('circle').setAttribute('stroke', i === near ? '#8B2332' : '#142B46');
      d.querySelector('circle').setAttribute('r', i === near ? '11' : '9');
    });
    const frac = x / W;
    slider.value = Math.round(pos);
    read.textContent = `Near ${stations[near].name} · ${(pos / 10).toFixed(0)}% of line`;
    const arrive = stationAt(x);
    if (arrive >= 0) {
      onSelect(stations[arrive], true);
    }
    return near;
  }

  function setPos(t, silentArrival) {
    pos = Math.max(0, Math.min(1000, t));
    departed = false;
    const x = posFor(pos);
    train.setAttribute('transform', `translate(${x},0)`);
    const near = paint();
    // travelled overlay from start
    const start = xs[0];
    travelled.setAttribute('x2', x);
    if (stationAt(x) >= 0 && !silentArrival) { /* handled by dwell */ }
    return near;
  }

  // auto journey: travel to the next station in `dir`, dwell on arrival, continue
  let targetPos = 0;      // 0..1000 target we're travelling toward
  function nearestIdxAt(t) {
    const x = posFor(t);
    return stations.reduce((b, _s, i) => Math.abs(xs[i] - x) < Math.abs(xs[b] - x) ? i : b, 0);
  }
  function pickNextTarget() {
    const idx = nearestIdxAt(pos);
    const x = posFor(pos);
    const exactly = Math.abs(xs[idx] - x) < 1.5;
    let next = exactly ? idx + dir : (x < xs[idx] ? idx : idx + dir);
    if (next < 0) { next = 1; dir = 1; }
    if (next > n - 1) { next = n - 2; dir = -1; }
    targetPos = 1000 * (xs[next] - PAD) / (W - PAD * 2);
  }
  function tick() {
    if (!playing) return;
    const now = performance.now();
    if (now < dwellUntil) { raf = requestAnimationFrame(tick); return; }
    const idx = nearestIdxAt(pos);
    const x = posFor(pos);
    const atStation = Math.abs(xs[idx] - x) < 1.5;
    if (atStation && !departed) {
      onSelect(stations[idx], true);
      pushFeed({ icon: '🚄', text: `<b>Explorer train</b> arrived at ${H(stations[idx].name)}`, meta: 'interactive simulation', at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
      departed = true;
      dwellUntil = now + (reduceMotion ? 250 : 1600);
      pickNextTarget();
      raf = requestAnimationFrame(tick);
      return;
    }
    if (Math.abs(xs[idx] - x) > 8) departed = false; // left the station zone
    if (!targetPos || nearestIdxAt(targetPos) === nearestIdxAt(pos)) pickNextTarget();
    const dx = posFor(targetPos) - x;
    const speed = reduceMotion ? 14 : 4.2;
    if (Math.abs(dx) <= speed) {
      setPos(targetPos);
    } else {
      setPos(1000 * (x + Math.sign(dx) * speed - PAD) / (W - PAD * 2));
    }
    raf = requestAnimationFrame(tick);
  }
  function play() { playing = true; root.querySelector('#tPlay').textContent = '⏸ Pause'; pickNextTarget(); if (!raf) raf = requestAnimationFrame(tick); }
  function pause() { playing = false; root.querySelector('#tPlay').textContent = '▶ Auto journey'; cancelAnimationFrame(raf); raf = null; }

  // controls
  root.querySelector('#tPlay').addEventListener('click', () => playing ? pause() : play());
  root.querySelector('#tRestart').addEventListener('click', () => { pause(); dir = 1; setPos(0); onSelect(stations[0], true); });
  root.querySelector('#tPrev').addEventListener('click', () => {
    pause();
    const x = posFor(pos);
    const prev = stations.reduce((b, s, i) => xs[i] < x - 2 ? i : b, 0);
    setPos(1000 * (xs[prev] - PAD) / (W - PAD * 2)); onSelect(stations[prev], false);
  });
  root.querySelector('#tNext').addEventListener('click', () => {
    pause();
    const x = posFor(pos);
    const next = stations.reduce((b, s, i) => xs[i] > x + 2 && b === 0 ? i : (xs[i] > x + 2 && xs[i] < xs[b] ? i : b), n - 1);
    setPos(1000 * (xs[next] - PAD) / (W - PAD * 2)); onSelect(stations[next], false);
  });
  slider.addEventListener('input', () => { pause(); setPos(Number(slider.value)); });
  slider.addEventListener('change', () => { const near = paint(); onSelect(stations[near], false); });

  // drag on the hit area (pointer events — mouse + touch)
  let dragging = false;
  const toTrack = (clientX) => {
    const r = stage.getBoundingClientRect();
    const relX = ((clientX - r.left) / r.width) * W;
    return Math.max(0, Math.min(1000, ((relX - PAD) / (W - PAD * 2)) * 1000));
  };
  hit.addEventListener('pointerdown', e => {
    dragging = true; pause(); hit.setPointerCapture(e.pointerId);
    setPos(toTrack(e.clientX));
  });
  hit.addEventListener('pointermove', e => { if (dragging) setPos(toTrack(e.clientX)); });
  hit.addEventListener('pointerup', e => { dragging = false; const near = paint(); onSelect(stations[near], false); });
  // clicking a station moves the train there
  dots.forEach((d, i) => d.addEventListener('click', () => { pause(); setPos(1000 * (xs[i] - PAD) / (W - PAD * 2)); onSelect(stations[i], false); }));

  // initial
  setPos(0);
  onSelect(stations[0], false);
  if (!reduceMotion) setTimeout(play, 800);

  return { destroy() { pause(); } };
}
