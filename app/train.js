/** Original-style interactive railway: click a station and the train travels
 *  smoothly along the track to it (adapted from the original application's
 *  railmap interaction). A gentle idle shuttle runs when the visitor is not
 *  engaged. Simulation only — not live train tracking. */

import { stations } from './data.js?v=38';
import { pushFeed } from './store.js?v=38';

const H = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let activeApi = null;
export function mountTrain(root, { onSelect }) {
  if (activeApi?.destroy) activeApi.destroy();
  const W = 1000, PAD = 60, n = stations.length;
  const xs = stations.map((_, i) => PAD + (i * (W - PAD * 2)) / (n - 1));
  const y = 92;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  root.innerHTML = `
  <div class="train-stage">
    <svg viewBox="0 0 ${W} ${y + 70}" preserveAspectRatio="none" style="width:100%;height:auto;display:block">
      <defs>
        <linearGradient id="tgrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#142B46"/><stop offset="1" stop-color="#27436a"/>
        </linearGradient>
      </defs>
      <line x1="0" y1="${y + 26}" x2="${W}" y2="${y + 26}" stroke="#e8e8e6" stroke-width="2"/>
      <rect x="${PAD - 40}" y="${y - 1.5}" width="${W - PAD * 2 + 80}" height="3" fill="#c9cdd3" rx="1.5"/>
      ${Array.from({ length: 48 }, (_, i) => {
        const x = PAD - 36 + (i * (W - PAD * 2 + 72)) / 47;
        return `<rect x="${x}" y="${y - 7}" width="4" height="14" rx="1" fill="#dfe2e6"/>`;
      }).join('')}
      <rect x="${PAD - 40}" y="${y - 3}" width="${W - PAD * 2 + 80}" height="2" fill="#8B2332" rx="1" opacity=".55"/>
      ${stations.map((s, i) => `
        <g class="tstat" data-i="${i}" data-id="${s.id}" style="cursor:pointer">
          <circle cx="${xs[i]}" cy="${y}" r="9" fill="#fff" stroke="#142B46" stroke-width="3"/>
          <circle cx="${xs[i]}" cy="${y}" r="3.5" fill="#142B46"/>
          <text x="${xs[i]}" y="${y + 30}" text-anchor="middle" font-size="13" font-weight="700" fill="#1a1d21" font-family="Inter,sans-serif">${H(s.name)}</text>
          <text x="${xs[i]}" y="${y + 46}" text-anchor="middle" font-size="10" fill="#8a919c" font-family="Inter,sans-serif">${H(s.district)}</text>
        </g>`).join('')}
      <g id="theTrain" style="transition:none">
        <rect x="-34" y="${y - 20}" width="68" height="24" rx="11" fill="url(#tgrad)"/>
        <rect x="-24" y="${y - 15}" width="14" height="8" rx="2" fill="#dfe6ee"/>
        <rect x="-6" y="${y - 15}" width="14" height="8" rx="2" fill="#dfe6ee"/>
        <rect x="12" y="${y - 15}" width="14" height="8" rx="2" fill="#dfe6ee"/>
        <circle cx="-16" cy="${y + 5}" r="3.4" fill="#0d1117"/>
        <circle cx="16" cy="${y + 5}" r="3.4" fill="#0d1117"/>
        <path d="M34 ${y - 8} l6 6 -6 6" fill="none" stroke="#e8c88a" stroke-width="2"/>
      </g>
    </svg>
  </div>
  <div class="train-note">Interactive railway experience — click a station and the train travels there. Simulation, not live tracking.</div>`;

  const train = root.querySelector('#theTrain');
  const dots = [...root.querySelectorAll('.tstat')];
  const xOf = (i) => xs[i];
  const toPct = (x) => (x / W) * 100;

  let cur = 0;             // current index the train is at or travelling toward
  let travelling = null;   // { from, to, start, dur }
  let idle = null;

  function place(idx) {
    train.setAttribute('transform', `translate(${xOf(idx)},0)`);
    dots.forEach((d, i) => {
      d.querySelector('circle').setAttribute('stroke', i === idx ? '#8B2332' : '#142B46');
      d.querySelector('circle').setAttribute('r', i === idx ? '11' : '9');
    });
    document.querySelectorAll('button[data-act="sel-station"]').forEach(b => {
      const sid = stations[idx]?.id;
      if (b.dataset.id === sid) b.style.cssText = 'background:var(--navy);color:#fff;border-color:var(--navy)';
      else b.style.cssText = '';
    });
  }

  // smooth travel to a station (original behaviour: click → train eases along the line)
  let rafId = null;
  function travelTo(idx) {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    const from = xOf(cur), to = xOf(idx);
    cur = idx;
    place(idx);
    if (from === to) return;
    const dur = reduceMotion ? 200 : Math.min(2600, 500 + Math.abs(to - from) * 2.2);
    const start = performance.now();
    const arrow = train.querySelector('path');
    if (to < from) arrow.setAttribute('transform', `translate(${to * 2},0) scale(-1,1)`);
    else arrow.removeAttribute('transform');
    function step(now) {
      const p = Math.min(1, (now - start) / dur);
      const ease = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      train.setAttribute('transform', `translate(${from + (to - from) * ease},0)`);
      if (p < 1) rafId = requestAnimationFrame(step);
      else rafId = null;
    }
    rafId = requestAnimationFrame(step);
  }

  function arrive(idx) {
    // update destination + operators panels directly (self-contained)
    const st = stations[idx];
    const dp = document.getElementById('destPanel');
    const op = document.getElementById('opsPanel');
    if (dp) {
      const here = (window.__opsByStation?.[st.id]) ?? [];
      dp.innerHTML = `
        <div class="kicker">Destination overview</div>
        <h2 style="font-family:var(--font-display);font-weight:400;font-size:34px;color:var(--navy);margin:4px 0 2px">${H(st.name)}</h2>
        <div style="font-size:13px;color:var(--mut)">${H(st.district)} · ${H(st.note)}</div>
        <p style="font-size:14.5px;color:var(--ink2);line-height:1.7;margin-top:14px">${H(st.gems)}</p>`;
    }
    if (op) {
      op.innerHTML = `<div class="kicker">Nearby operators</div>` + (here.length ? here.map(o => `
        <div style="padding:12px 0;border-bottom:1px solid var(--line)"><b style="font-size:14px">${H(o.name)}</b>
        <div style="font-size:12.5px;color:var(--mut);margin-top:2px">${H(o.category)} · ${H(o.price_display)} · ${o.rating ? '★ ' + o.rating : 'no reviews yet'}</div></div>`).join('') : '<p style="font-size:13px;color:var(--mut)">No verified operators here yet.</p>');
    }
    if (dp) dp.dataset.station = st.id;
    onSelect(st, true);
    if (idx !== 0 || true) pushFeed({ icon: '🚄', text: `<b>Explorer train</b> arrived at ${H(stations[idx].name)}`, meta: 'interactive railway · simulation', at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
  }

  // station clicks (SVG groups)
  dots.forEach((d, i) => d.addEventListener('click', () => { stopIdle(); travelTo(i); arrive(i); }));
  // station chips row (owned by this component — bound here so timing never matters)
  document.querySelectorAll('button[data-act="sel-station"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = stations.findIndex(x => x.id === btn.dataset.id);
      if (idx >= 0) { stopIdle(); travelTo(idx); arrive(idx); }
      document.querySelectorAll('button[data-act="sel-station"]').forEach(b =>
        b.style.cssText = b === btn ? 'background:var(--navy);color:#fff;border-color:var(--navy)' : '');
    });
  });
  // external API: move train to a station index (used by the station chips)
  function moveTo(idx) { stopIdle(); travelTo(idx); arrive(idx); }

  // idle shuttle: train drifts between the first and last stations when visitor not engaged
  let idleHigh = false;
  function startIdle() {
    if (reduceMotion || idle) return;
    idle = setInterval(() => {
      idleHigh = !idleHigh;
      travelTo(idleHigh ? n - 1 : 0);
    }, 4200);
  }
  function stopIdle() { if (idle) { clearInterval(idle); idle = null; } }

  place(0);
  onSelect(stations[0], false);
  startIdle();

  const api = { destroy() { stopIdle(); }, moveTo };
  activeApi = api;
  return api;
}
