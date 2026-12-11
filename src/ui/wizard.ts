/** Jelajah Johor 2.0 — step-based Journey Designer wizard.
 *  Guides the visitor through: station → visit type → time → interests →
 *  preferences → generated itinerary. Reuses the existing dwell-time engine
 *  (parseTripQuery inputs are bypassed; matchOperators + scheduleStops are
 *  called directly with structured selections). */

import { JDB } from '../db.js';
import { matchOperators, scheduleStops } from '../engine.js';
import type { Category, Station } from '../types.js';

interface WizardState {
  station: Station | null;
  purpose: string;
  hours: number;
  hoursLabel: string;
  interests: Category[];
  budget: number | null;
  pax: number;
  mobility: 'any' | 'low';
}

let W: WizardState | null = null;

const PURPOSES: Array<[string, string, string]> = [
  ['business', 'Business travel', 'Free time between meetings or conferences'],
  ['medical', 'Medical visit', 'Accompanying a family member; relaxed pace'],
  ['leisure', 'Leisure', 'Food, nature and sightseeing'],
  ['education', 'Educational visit', 'Heritage, workshops and learning'],
];

const TIMES: Array<[number, string]> = [
  [1, '1 hour'], [2, '2 hours'], [3, '3 hours'], [5, 'Half day'], [10, 'Full day'],
];

const INTERESTS: Array<[Category, string]> = [
  ['Food', 'Local food'], ['Culture', 'Heritage & culture'], ['Nature', 'Nature & recreation'], ['Family', 'Family activities'],
];

const PURPOSE_NOTE: Record<string, string> = {
  business: 'Picks places close to the station so you can comfortably return before your commitment.',
  medical: 'Low-intensity, flexible stops — every place offers seating and short visits.',
  leisure: 'A balanced mix of food, sightseeing and local experiences.',
  education: 'Prioritises workshops, heritage and hands-on learning experiences.',
};

function chip(label: string, active: boolean, onclick: string): string {
  return `<button type="button" class="wiz-chip ${active ? 'on' : ''}" ${onclick ? `data-act="${onclick}"` : ''}>${label}</button>`;
}

export function openWizard(stationId?: string): void {
  const stations = JDB.getStations();
  const station = stations.find(s => s.id === stationId) ?? null;
  W = {
    station,
    purpose: 'leisure',
    hours: 5,
    hoursLabel: 'Half day',
    interests: ['Food', 'Culture'],
    budget: null,
    pax: 2,
    mobility: 'any',
  };
  document.getElementById('wizOvl')?.remove();
  const ovl = document.createElement('div');
  ovl.className = 'ovl open';
  ovl.id = 'wizOvl';
  document.body.appendChild(ovl);
  render();
}

function close(): void {
  document.getElementById('wizOvl')?.remove();
}

function shell(body: string, step: number, total = 5): string {
  return `<div class="wiz">
    <button class="authx" data-act="wiz:close" aria-label="Close">✕</button>
    <div class="wiz-head">
      <div class="wiz-steps">${Array.from({ length: total }, (_, i) =>
        `<span class="wiz-dot ${i + 1 <= step ? 'done' : ''}"></span>`).join('')}</div>
      <div class="wiz-progress">Step ${step} of ${total}</div>
    </div>
    ${body}
  </div>`;
}

function render(): void {
  const ovl = document.getElementById('wizOvl');
  if (!ovl || !W) return;
  const stations = JDB.getStations();

  if (W.station === null) {
    // Step 1 — station
    ovl.innerHTML = shell(`
      <h3 class="wiz-title">Choose your starting point</h3>
      <p class="wiz-sub">Which ETS station will you arrive at?</p>
      <div class="wiz-chiprow wiz-stations">
        ${stations.map(s => chip(s.name, false, `wiz:station:${s.id}`)).join('')}
      </div>
    `, 1);
  } else if (step() === 2) {
    ovl.innerHTML = shell(`
      <h3 class="wiz-title">What brings you to ${W.station!.name}?</h3>
      <p class="wiz-sub">This shapes the pace and mix of your plan.</p>
      <div class="wiz-cards">
        ${PURPOSES.map(([k, t, d]) => `
          <button type="button" class="wiz-card ${W!.purpose === k ? 'on' : ''}" data-act="wiz:purpose:${k}">
            <b>${t}</b><span>${d}</span>
          </button>`).join('')}
      </div>
      <div class="wiz-nav">
        <button type="button" class="btn-line" data-act="wiz:back">Back</button>
        <button type="button" class="btn-primary wiz-next" data-act="wiz:next">Continue</button>
      </div>
    `, 2);
  } else if (step() === 3) {
    ovl.innerHTML = shell(`
      <h3 class="wiz-title">How much time do you have?</h3>
      <p class="wiz-sub">Your plan always returns you to ${W.station!.name} with time to spare.</p>
      <div class="wiz-chiprow">
        ${TIMES.map(([h, label]) => chip(label, W!.hours === h, `wiz:time:${h}`)).join('')}
      </div>
      <div class="wiz-nav">
        <button type="button" class="btn-line" data-act="wiz:back">Back</button>
        <button type="button" class="btn-primary wiz-next" data-act="wiz:next">Continue</button>
      </div>
    `, 3);
  } else if (step() === 4) {
    ovl.innerHTML = shell(`
      <h3 class="wiz-title">What are you in the mood for?</h3>
      <p class="wiz-sub">Pick one or more — we balance the plan around them.</p>
      <div class="wiz-chiprow">
        ${INTERESTS.map(([c, label]) => chip(label, W!.interests.includes(c), `wiz:interest:${c}`)).join('')}
      </div>
      <div class="wiz-nav">
        <button type="button" class="btn-line" data-act="wiz:back">Back</button>
        <button type="button" class="btn-primary wiz-next" data-act="wiz:next">Continue</button>
      </div>
    `, 4);
  } else {
    ovl.innerHTML = shell(`
      <h3 class="wiz-title">Final preferences</h3>
      <div class="wiz-field">
        <label>Number of travellers</label>
        <div class="wiz-chiprow">${[1, 2, 4, 6].map(n => chip(String(n), W!.pax === n, `wiz:pax:${n}`)).join('')}</div>
      </div>
      <div class="wiz-field">
        <label>Budget per person (RM, optional)</label>
        <div class="wiz-chiprow">${[null, 30, 60, 120].map(b =>
          chip(b === null ? 'No limit' : 'RM ' + b, W!.budget === b, `wiz:budget:${b ?? 'none'}`)).join('')}</div>
      </div>
      <div class="wiz-field">
        <label>Mobility</label>
        <div class="wiz-chiprow">
          ${chip('Any pace', W!.mobility === 'any', 'wiz:mob:any')}
          ${chip('Low intensity (easy walking, seating available)', W!.mobility === 'low', 'wiz:mob:low')}
        </div>
      </div>
      <div class="wiz-nav">
        <button type="button" class="btn-line" data-act="wiz:back">Back</button>
        <button type="button" class="btn-primary wiz-next" data-act="wiz:generate">Generate my journey</button>
      </div>
    `, 5);
  }
  bind(ovl);
}

function step(): number {
  return stepIndex;
}

function bind(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('[data-act]').forEach(el => {
    el.addEventListener('click', () => {
      const act = el.dataset.act ?? '';
      const [cmd, arg, val] = act.split(':');
      if (cmd !== 'wiz') return;
      switch (arg) {
        case 'close': close(); return;
        case 'station': {
          const st = JDB.getStations().find(s => s.id === val);
          if (st && W) { W.station = st; stepIndex = 2; render(); }
          return;
        }
        case 'purpose': if (W) { W.purpose = val!; render(); } return;
        case 'time': if (W) { W.hours = Number(val); W.hoursLabel = TIMES.find(t => t[0] === Number(val))?.[1] ?? `${val} hours`; render(); } return;
        case 'interest': {
          if (!W) return;
          const c = arg2(val) as Category;
          const i = W.interests.indexOf(c);
          if (i >= 0 && W.interests.length > 1) W.interests.splice(i, 1);
          else if (i < 0) W.interests.push(c);
          render();
          return;
        }
        case 'pax': if (W) { W.pax = Number(val); render(); } return;
        case 'budget': if (W) { W.budget = val === 'none' ? null : Number(val); render(); } return;
        case 'mob': if (W) { W.mobility = (val === 'low' ? 'low' : 'any'); render(); } return;
        case 'back': if (W && stepIndex > 1) { stepIndex--; if (stepIndex === 1) { W.station = null; } render(); } return;
        case 'next': if (W && stepIndex < 5) { stepIndex++; render(); } return;
        case 'generate': generate(); return;
      }
    });
  });
}

let stepIndex = 1;
function arg2(v?: string): string { return v ?? ''; }

function generate(): void {
  if (!W || !W.station) return;
  // purpose → interests bias
  let interests = [...W.interests];
  if (W.purpose === 'education' && !interests.includes('Culture')) interests.push('Culture');
  if (W.purpose === 'medical') interests = interests.filter(c => c !== 'Family');

  const q = {
    raw: '', hours: W.hours, hoursLabel: W.hoursLabel, station: W.station,
    interests, budget: W.budget,
  };
  let matched = matchOperators(q);
  if (W.mobility === 'low') {
    const gentle = matched.filter(o => o.category !== 'Family');
    if (gentle.length >= 2) matched = gentle;
  }
  const count = Math.max(1, Math.min(4, Math.floor(W.hours / 1.5)));
  const chosen = matched.slice(0, count);
  const stops = scheduleStops(
    chosen.map(o => ({ id: o.id, name: o.name, category: o.category, price_display: o.price_display, description: o.description, price_min: o.price_min })),
    { interests, gapMinutes: Math.max(45, Math.floor((W.hours * 60) / Math.max(1, count + 1))) },
  );
  const total = stops.reduce((s, x) => s + x.rm, 0);

  const ovl = document.getElementById('wizOvl');
  if (!ovl) return;
  const why = PURPOSE_NOTE[W.purpose] ?? '';
  ovl.innerHTML = shell(`
    <div class="wiz-result-head">
      <div>
        <h3 class="wiz-title">Your ${W.hoursLabel} in ${W.station.name}</h3>
        <div class="wiz-whypill">${why}</div>
      </div>
    </div>
    <div class="chip-row">
      <span class="mchip b">${chosen.length} stop${chosen.length > 1 ? 's' : ''}</span>
      <span class="mchip g">${interests.join(' · ')}</span>
      <span class="mchip p">${W.budget ? `Budget ≤ RM ${W.budget}` : 'Flexible budget'}</span>
      <span class="mchip b">${W.pax} traveller${W.pax > 1 ? 's' : ''}</span>
    </div>
    <div class="legs">
      ${stops.map(st => `
        <div class="leg">
          <div class="top"><span class="time">${st.time}</span><span class="ttl">${st.op.name}<span class="vtag">Verified</span></span></div>
          <div class="dsc">${st.op.description}</div>
          <div class="foot"><span class="mtag">${st.op.category} · RM ${st.rm}</span>
            <button class="btn-mini" data-act="wiz:book:${st.op.id}">Book via WhatsApp</button></div>
        </div>`).join('')}
      <div class="pw-total"><span>Activities total</span><span>RM ${total}</span></div>
      <div class="wiz-return">Return buffer included — you're back at ${W.station.name} in time for your train.</div>
    </div>
    <div class="wiz-nav">
      <button type="button" class="btn-line" data-act="wiz:restart">Start over</button>
      <button type="button" class="btn-primary wiz-next" data-act="wiz:close">Done</button>
    </div>
    <div class="wiz-demo-note">Prototype: itineraries are generated from seeded demonstration data using a dwell-time engine.</div>
  `, 5, 5);
  bind(ovl);

  // wire booking buttons
  ovl.querySelectorAll<HTMLElement>('[data-act^="wiz:book:"]').forEach(el => {
    el.addEventListener('click', () => {
      const id = (el.dataset.act ?? '').split(':')[2];
      close();
      (window as unknown as { JB: { bookOp: (id: string) => void } }).JB.bookOp(id);
    });
  });
}

export function resetWizard(): void {
  stepIndex = 1;
  openWizard();
}

// expose for inline handlers
if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).openJourneyWizard = openWizard;
  (window as unknown as Record<string, unknown>).resetJourneyWizard = resetWizard;
}
