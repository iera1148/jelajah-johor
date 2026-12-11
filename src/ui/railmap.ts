/** Animated top rail map: station tiles, dot/track alignment, live train. */

import type { Station, Operator } from '../types.js';
import { JDB } from '../db.js';
import { railEtas, fmtDuration, nextDepartures } from '../engine.js';
import { toast } from './dom.js';

const TRAIN_LEFT_LOW = 'calc(6% - 16px)';
const TRAIN_LEFT_HIGH = 'calc(84% - 16px)';

export function buildRailMap(): void {
  const rail = document.getElementById('railline');
  if (!rail) return;
  rail.querySelectorAll('.stn').forEach(node => node.remove());

  const stations = JDB.getStations();
  const ops = JDB.getOperators({ status: 'live' });
  const etas = railEtas();

  for (const s of stations) {
    const tile = document.createElement('div');
    tile.className = 'stn';
    tile.style.left = `${s.x}%`;
    const eta = etas.find(e => e.id === s.id);
    const here = ops.filter(o => o.station_id === s.id);
    const cats = [...new Set(here.map(o => o.category))];
    tile.innerHTML = `
      <div class="dot"></div>
      <div class="nm">${s.name}</div>
      <div class="op">${s.note}</div>
      ${eta && eta.mins > 0
        ? `<div class="raileta">🚆 ${fmtDuration(eta.mins)} from JB · RM ${eta.fare}</div>`
        : `<div class="raileta">origin station</div>`}
      ${cats.length ? `<div class="railcats">${cats.join(' · ')}</div>` : ''}`;
    tile.addEventListener('click', () => {
      document.querySelectorAll('.stn').forEach(el => el.classList.remove('hot'));
      tile.classList.add('hot');
      moveTrainTo(s.x);
      showStationPopup(s, eta, here);
    });
    rail.appendChild(tile);
  }

  // place the train at JB Sentral initially
  const train = document.getElementById('train');
  if (train) train.style.left = TRAIN_LEFT_LOW;
}

export function moveTrainTo(xPct: number): void {
  const train = document.getElementById('train');
  if (!train) return;
  train.style.left = `calc(${xPct}% - 16px)`;
}

let idleTimer: ReturnType<typeof setInterval> | null = null;

export function startTrainIdle(): void {
  if (idleTimer) return;
  const train = document.getElementById('train');
  if (!train) return;
  train.style.left = TRAIN_LEFT_LOW;
  idleTimer = setInterval(() => {
    if (document.querySelector('.stn.hot') || document.getElementById('stPanel')) return; // paused when user engaged
    const cur = parseFloat(train.style.left) || 6;
    train.style.left = cur > 50 ? TRAIN_LEFT_LOW : TRAIN_LEFT_HIGH;
  }, 3400);
}

/**
 * Station summary panel: a dedicated container below the interactive route
 * (never floating over it). One instance; updates in place on station switch.
 */
function showStationPopup(
  s: Station,
  eta: { mins: number; fare: number } | undefined,
  here: Operator[],
): void {
  let panel = document.getElementById('stPanel');
  if (!panel) {
    // dedicated slot inserted right after the rail card, inside the section
    const rail = document.querySelector('.rail');
    if (!rail) return;
    panel = document.createElement('div');
    panel.id = 'stPanel';
    rail.parentElement?.insertBefore(panel, rail.nextSibling);
  }
  const next = nextDepartures(s.id, 1)[0];
  panel.innerHTML = `
    <div class="stp-card">
      <div class="stp-main">
        <div class="stp-name">${s.name}</div>
        <div class="stp-district">${s.district}</div>
        <div class="stp-eta">${eta && eta.mins > 0 ? `🚆 ${fmtDuration(eta.mins)} from JB · from RM ${eta.fare}` : '🚆 origin station'}${next ? ` · next train ${next.svc} at ${next.time}` : ''}</div>
        <div class="stp-gems">Highlights: ${s.gems}</div>
        <div class="stp-ops">${here.length
          ? `${here.length} verified operator${here.length > 1 ? 's' : ''} — ${here.slice(0, 2).map(o => o.name).join(', ')}${here.length > 2 ? ` +${here.length - 2} more` : ''}`
          : 'No verified operators here yet'}</div>
      </div>
      <button class="btn-primary stp-more">Explore ${s.district}</button>
    </div>`;
  panel.querySelector('.stp-more')?.addEventListener('click', () => openStationDetails(s.id));
  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}/**
 * Station destination guide — structured into Overview, Leisure, Education and
 * Operators. All actions bind to existing functionality. No fabricated data:
 * leisure/education groupings are derived from each operator's real category
 * and description; stations without data show an honest empty state.
 */
const EDU_KEYWORDS = ['workshop', 'farm', 'homestay', 'heritage', 'walk', 'museum', 'craft', 'cultural', 'learning', 'orchard', 'production', 'traditional'];

function isEducational(o: Operator): boolean {
  const text = (o.description + ' ' + o.name + ' ' + o.category).toLowerCase();
  return o.category === 'Culture' && EDU_KEYWORDS.some(k => text.includes(k));
}

function openStationDetails(stationId: string): void {
  const s = JDB.getStations().find(x => x.id === stationId);
  if (!s) return;
  const ops = JDB.getOperators({ status: 'live' }).filter(o => o.station_id === stationId);
  const etas2 = railEtas();
  const eta = etas2.find(e => e.id === stationId);
  const leisure = ops.filter(o => !isEducational(o));
  const education = ops.filter(o => isEducational(o));
  const next = nextDepartures(s.id, 1)[0];

  const opRow = (o: Operator): string => `
    <div class="pw-stop guide-stop" onclick="JB.openOpDetail('${o.id}')">
      <span class="pt" style="min-width:auto; padding-right:10px">${o.category}</span>
      <span style="flex:1; min-width:0"><b>${o.name}</b><br>
        <span style="font-size:12px; color:var(--muted)">${o.description}</span>
        <span style="display:block; font-size:11px; color:var(--muted); margin-top:3px">
          ${o.location ? '📍 ' + o.location + ' · ' : ''}${o.distance_km != null ? o.distance_km + ' km from station · ' : ''}${o.rating ? o.rating + '★ (' + o.review_count + ')' : 'No reviews yet'}
        </span>
      </span>
      <span style="font-weight:800; white-space:nowrap">${o.price_display}</span>
    </div>`;

  const empty = (kind: string): string =>
    `<div class="guide-empty">No ${kind} listings at this station yet — approved operators appear here as the network grows.</div>`;

  const modal = document.createElement('div');
  modal.className = 'ovl open';
  modal.id = 'stDetailOvl';
  modal.innerHTML = `<div class="opdetail stguide">
    <button class="authx" onclick="document.getElementById('stDetailOvl').remove()" aria-label="Close">✕</button>
    <div class="odhead">
      <div class="odthumb">🚉</div>
      <div><h3>${s.name} Station</h3>
      <div class="odloc">${s.district} · ${eta && eta.mins > 0 ? `${fmtDuration(eta.mins)} from JB Sentral · from RM ${eta.fare}` : 'origin station'}${next ? ` · next departure ${next.svc} ${next.time}` : ''}</div></div>
    </div>

    <p class="guide-intro">${s.gems}</p>

    <div class="guide-section">
      <div class="guide-label">Leisure & Food <span>(${leisure.length})</span></div>
      ${leisure.length ? leisure.map(opRow).join('') : empty('leisure')}
    </div>

    <div class="guide-section">
      <div class="guide-label">Educational & Heritage <span>(${education.length})</span></div>
      ${education.length ? education.map(opRow).join('') : empty('educational')}
    </div>

    <div class="guide-section">
      <div class="guide-label">All Local Operators <span>(${ops.length})</span></div>
      ${ops.length ? `<div class="guide-minis">${ops.map(o =>
        `<button class="guide-mini" onclick="JB.openOpDetail('${o.id}')">${o.name}<small>${o.category}</small></button>`).join('')}</div>`
      : empty('verified')}
    </div>

    <div class="guide-actions">
      <button class="btn-primary guide-act" onclick="document.getElementById('stDetailOvl').remove(); location.hash='journey'; const inp=document.getElementById('nlInput'); if(inp){inp.value='a day in ${s.name}, ${s.district}';} setTimeout(()=>{ JB.nlGo(); },300)">Plan a visit here</button>
      <button class="btn-line guide-act" onclick="document.getElementById('stDetailOvl').remove(); document.getElementById('sec-ops').scrollIntoView({behavior:'smooth'}); const d=document.getElementById('opDistrict'); if(d){d.value='${s.district}'; JB.renderOperators();}">Browse marketplace</button>
    </div>
    <div class="guide-note">Travel times shown are approximate journey durations from JB Sentral on the modelled ETS pattern — confirm live times on the departures board.</div>
  </div>`;
  document.body.appendChild(modal);
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
}
