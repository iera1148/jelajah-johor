/** Jelajah Johor v2 — view renderers (Concept A Editorial). */

import { stations, operators, bookings, reviews, gov_metrics, monthly_spend, users } from './data.js?v=38';
import { railEtas, fmtDuration, nextDepartures, planTrip, CATEGORIES } from './engine.js?v=38';
import { getSession, login, logout, isSaved, toggleSaved, savedCount, addStamp, stampCount, getFeed, pushFeed, addRegistration, getRegistrations, updateDB, getDB } from './store.js?v=38';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const state = { route: 'home', station: 'KLG', filters: { q: '', cat: '', district: '' }, wiz: null, authPane: 'login' };

/* ---------- shared partials ---------- */

function opCard(o) {
  const session = getSession();
  const saved = session && isSaved(session.email, o.id);
  const catColor = { Food: '#8B2332', Nature: '#2e6b46', Culture: '#9c4f63', Family: '#3a5a8a' }[o.category] ?? '#142B46';
  return `<div class="xcard">
    <div class="ph"><span class="cat" style="color:${catColor}">${o.category}</span></div>
    <div class="body">
      <h3>${esc(o.name)}</h3>
      <div class="loc">${esc(o.location)} · ${o.distance_km != null ? o.distance_km + ' km from station' : ''}</div>
      <div class="rate">${o.rating ? '★ ' + o.rating + ' (' + o.review_count + ')' : 'No reviews yet'}</div>
      <div class="desc">${esc(o.description)}</div>
      <div class="foot"><span class="price">${esc(o.price_display)}</span>
        <span style="display:flex;gap:8px">
          <button class="btn btn-ghost btn-sm" data-act="save" data-id="${o.id}" aria-label="Save">${saved ? '♥' : '♡'}</button>
          <button class="btn btn-dark btn-sm" data-act="detail" data-id="${o.id}">View</button>
        </span></div>
    </div></div>`;
}

function destCard(st, eta) {
  const here = operators.filter(o => o.station_id === st.id && o.status === 'live');
  const next = nextDepartures(st.id, 1)[0];
  return `<div class="dest-card">
    <div class="tag">Selected destination</div>
    <h3>${esc(st.name)}</h3>
    <div class="meta">${esc(st.district)} · ${eta && eta.mins > 0 ? fmtDuration(eta.mins) + ' from JB Sentral · from RM ' + eta.fare : 'origin station'}${next ? ' · next train ' + next.svc + ' at ' + next.time : ''}</div>
    <div class="desc">${esc(st.gems)}</div>
    <div class="desc" style="margin-top:-12px;color:var(--mut2);font-size:13px">${here.length ? here.length + ' verified operator' + (here.length > 1 ? 's' : '') + ' nearby' : 'No verified operators here yet'}</div>
    <div class="row">
      <button class="btn btn-dark" data-act="plan-station" data-id="${st.id}">Plan a visit</button>
      <button class="btn btn-ghost" data-act="guide" data-id="${st.id}">Explore ${esc(st.name)}</button>
    </div>
  </div>`;
}

function guideModal(st) {
  const eta = railEtas().find(e => e.id === st.id);
  const here = operators.filter(o => o.station_id === st.id && o.status === 'live');
  const edu = here.filter(o => o.category === 'Culture');
  const leisure = here.filter(o => o.category !== 'Culture');
  const row = o => `<div class="feed-item" style="cursor:pointer" data-act="detail" data-id="${o.id}">
    <div class="fi" style="font-size:15px">${{ Food: '🍜', Nature: '🌿', Culture: '🧵', Family: '🛶' }[o.category]}</div>
    <div class="ft"><b>${esc(o.name)}</b> · ${o.category}<br><span style="color:var(--mut)">${esc(o.description)}</span>
    <div class="fm">${o.location ? '📍 ' + esc(o.location) + ' · ' : ''}${o.distance_km != null ? o.distance_km + ' km · ' : ''}${o.rating ? '★ ' + o.rating + ' (' + o.review_count + ')' : 'No reviews yet'} · ${esc(o.price_display)}</div></div></div>`;
  return `<div class="modal" style="width:660px;padding:32px">
    <button class="x" data-act="close">✕</button>
    <div class="kicker">Destination guide</div>
    <h2 style="font-family:var(--font-display);font-weight:400;font-size:32px;color:var(--navy)">${esc(st.name)} Station</h2>
    <div style="font-size:13px;color:var(--mut);margin-top:4px">${esc(st.district)} · ${eta && eta.mins > 0 ? fmtDuration(eta.mins) + ' from JB · from RM ' + eta.fare : 'origin station'}</div>
    <p style="font-size:14.5px;color:var(--ink2);margin:16px 0 4px;line-height:1.7">${esc(st.gems)}</p>
    <h4 style="margin:22px 0 6px;font-size:13px;font-weight:800;letter-spacing:1px;color:var(--mut)">LEISURE & FOOD (${leisure.length})</h4>
    ${leisure.length ? `<div class="feed-card" style="padding:6px 18px">${leisure.map(row).join('')}</div>` : `<p style="font-size:13px;color:var(--mut)">No leisure listings yet.</p>`}
    <h4 style="margin:22px 0 6px;font-size:13px;font-weight:800;letter-spacing:1px;color:var(--mut)">EDUCATIONAL & HERITAGE (${edu.length})</h4>
    ${edu.length ? `<div class="feed-card" style="padding:6px 18px">${edu.map(row).join('')}</div>` : `<p style="font-size:13px;color:var(--mut)">No educational listings yet — approved operators appear here as the network grows.</p>`}
    <div style="display:flex;gap:10px;margin-top:22px">
      <button class="btn btn-dark" data-act="plan-station" data-id="${st.id}">Plan my journey here</button>
      <button class="btn btn-ghost" data-act="close">Close</button>
    </div>
    <div style="font-size:11px;color:var(--mut);margin-top:14px">Travel times are modelled from the demonstration ETS pattern — confirm live times on the departures board.</div>
  </div>`;
}

function detailModal(o) {
  const st = stations.find(s => s.id === o.station_id);
  const revs = reviews.filter(r => r.operator_id === o.id);
  const session = getSession();
  const saved = session && isSaved(session.email, o.id);
  return `<div class="modal" style="width:620px;padding:32px">
    <button class="x" data-act="close">✕</button>
    <div style="aspect-ratio:16/7;background:linear-gradient(135deg,#dfe6ee,#c9d5e2);border-radius:10px;margin-bottom:20px"></div>
    <div class="kicker">${o.category} · ${esc(o.district)}</div>
    <h2 style="font-family:var(--font-display);font-weight:400;font-size:30px;color:var(--navy)">${esc(o.name)}</h2>
    <div style="font-size:13px;color:var(--mut);margin-top:4px">${esc(o.location)} · ${o.distance_km != null ? o.distance_km + ' km from ' + esc(st.name) + ' station' : ''} · ${o.rating ? '★ ' + o.rating + ' (' + o.review_count + ' reviews)' : 'No reviews yet'}</div>
    <p style="font-size:14.5px;color:var(--ink2);line-height:1.7;margin:16px 0">${esc(o.description)}</p>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:16px 0">
      <div style="background:var(--bg2);border-radius:10px;padding:14px;text-align:center"><b style="display:block;font-size:16px">${esc(o.price_display)}</b><span style="font-size:10.5px;color:var(--mut);letter-spacing:.5px">PRICE</span></div>
      <div style="background:var(--bg2);border-radius:10px;padding:14px;text-align:center"><b style="display:block;font-size:16px">${esc(st.name)}</b><span style="font-size:10.5px;color:var(--mut);letter-spacing:.5px">NEAREST ETS</span></div>
      <div style="background:var(--bg2);border-radius:10px;padding:14px;text-align:center"><b style="display:block;font-size:16px">${o.verified_by ? '✔' : '⏳'}</b><span style="font-size:10.5px;color:var(--mut);letter-spacing:.5px">${o.verified_by ? 'VERIFIED' : 'PENDING'}</span></div>
    </div>
    ${revs.length ? `<h4 style="font-size:12px;letter-spacing:1px;color:var(--mut);margin:18px 0 8px">VISITOR REVIEWS</h4>` + revs.map(r => `<div style="border-left:3px solid var(--red);padding:8px 14px;margin-bottom:8px;font-size:13.5px;color:var(--ink2)"><b style="color:var(--navy)">${'★'.repeat(r.rating)}</b> ${esc(r.text)}</div>`).join('') : `<p style="font-size:13px;color:var(--mut)">This operator has not received reviews yet.</p>`}
    <div style="display:flex;gap:10px;margin-top:22px;flex-wrap:wrap">
      <button class="btn btn-red" data-act="book" data-id="${o.id}">Book via WhatsApp</button>
      <button class="btn btn-ghost" data-act="save" data-id="${o.id}">${saved ? '♥ Saved' : '♡ Save experience'}</button>
      <button class="btn btn-ghost" data-act="close">Close</button>
    </div>
    <div style="font-size:11px;color:var(--mut);margin-top:14px">Bookings are handled over WhatsApp in this prototype — 100% of the payment goes to the operator.</div>
  </div>`;
}

function bookModal(o) {
  return `<div class="modal" style="width:400px;padding:28px">
    <button class="x" data-act="close">✕</button>
    <div class="kicker">WhatsApp booking</div>
    <h3 style="font-family:var(--font-display);font-weight:400;font-size:24px;color:var(--navy)">${esc(o.name)}</h3>
    <p style="font-size:13.5px;color:var(--mut);margin:8px 0 16px">Pick a slot — the operator confirms within the hour. Prototype demonstration.</p>
    <div style="display:flex;flex-direction:column;gap:8px">
      ${['10:00', '14:30', '16:00'].map(t => `<button class="btn btn-ghost" data-act="book-slot" data-id="${o.id}" data-t="${t}" style="justify-content:space-between">${t} <span>2 pax</span></button>`).join('')}
    </div>
  </div>`;
}

/* ---------- views ---------- */

export function viewHome(app) {
  const eta = railEtas();
  const st = stations.find(s => s.id === state.station);
  const featured = operators.filter(o => o.status === 'live').slice(0, 3);
  app.innerHTML = `
  <section class="hero" style="position:relative;min-height:560px;display:flex;align-items:flex-end;color:#fff;overflow:hidden;padding:0">
    <div style="position:absolute;inset:0;background:url('hero.jpg') center 68%/cover no-repeat"></div>
    <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(10,18,30,.78) 0%,rgba(10,18,30,.55) 38%,rgba(10,18,30,.18) 70%,rgba(10,18,30,.06) 100%)"></div>
    <div class="container" style="position:relative;z-index:2;padding-bottom:64px;padding-top:120px;display:flex;flex-direction:column;align-items:flex-start;width:100%">
      <div class="kicker" style="color:var(--gold)">Johor Innovation Challenge · Problem Statement 4</div>
      <h1 style="font-family:var(--font-display);font-weight:400;font-size:clamp(42px,5.6vw,72px);line-height:1.05;letter-spacing:-.5px;max-width:640px">Every stop has a story.</h1>
      <p style="font-size:17px;color:#dfe5ec;max-width:480px;margin:20px 0 30px;line-height:1.6">Discover Johor beyond the city. Local experiences, hidden destinations and small operators along the ETS line — planned around the time you actually have.</p>
      <div style="display:flex;gap:12px">
        <button class="btn btn-red" style="padding:13px 26px;font-size:14px" data-act="goto" data-id="experiences">Explore Johor</button>
        <button class="btn btn-ghost-inv" style="padding:13px 26px;font-size:14px" data-act="goto" data-id="journey">Plan my journey</button>
      </div>
    </div>
  </section>

  <div class="container" style="position:relative;z-index:5;margin-top:-56px">
    <div style="background:#fff;border-radius:12px;box-shadow:var(--sh);padding:24px 28px;display:grid;grid-template-columns:1fr 1fr 1fr auto;gap:16px;align-items:end" id="quickDisc">
      <div><label style="display:block;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:var(--mut2);margin-bottom:8px">Arriving at</label>
        <select id="qdStation" style="width:100%;padding:12px 14px;border:1.5px solid var(--line2);border-radius:8px;font-size:14px;font-family:inherit">${stations.map(s => `<option value="${s.id}" ${s.id === state.station ? 'selected' : ''}>${s.name}</option>`).join('')}</select></div>
      <div><label style="display:block;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:var(--mut2);margin-bottom:8px">Time available</label>
        <select id="qdTime" style="width:100%;padding:12px 14px;border:1.5px solid var(--line2);border-radius:8px;font-size:14px;font-family:inherit"><option value="2">2 hours</option><option value="3">3 hours</option><option value="5">Half day</option><option value="10">Full day</option></select></div>
      <div><label style="display:block;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:var(--mut2);margin-bottom:8px">Interested in</label>
        <select id="qdInt" style="width:100%;padding:12px 14px;border:1.5px solid var(--line2);border-radius:8px;font-size:14px;font-family:inherit"><option value="Food">Local food</option><option value="Culture">Heritage & culture</option><option value="Nature">Nature</option><option value="Family">Family activities</option></select></div>
      <button class="btn btn-dark" style="padding:13px 26px" data-act="quick-find">Find my journey →</button>
    </div>
  </div>

  <section>
    <div class="container">
      <div class="sec-head">
        <div><h2>Explore Johor by rail</h2><div class="sub">Seven towns on one line. Select a station to see what waits beyond the platform.</div></div>
        <a class="link" href="#explore">Open full explorer</a>
      </div>
      <div style="display:grid;grid-template-columns:1.5fr 1fr;gap:24px;align-items:stretch" class="explore-grid">
        <div class="route-card" style="background:var(--bg2);border:1px solid var(--line);border-radius:12px;padding:32px;display:flex;flex-direction:column;justify-content:center">
          <img src="route.png" alt="ETS route" style="border-radius:8px">
          <div style="font-size:13px;color:var(--mut);margin-top:16px;text-align:center">Interactive route · select a station below to preview the town</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:20px;justify-content:center">
            ${stations.map(s => `<button class="btn btn-ghost btn-sm ${s.id === state.station ? 'btn-dark' : ''}" style="${s.id === state.station ? 'background:var(--navy);color:#fff;border-color:var(--navy)' : ''}" data-act="sel-station" data-id="${s.id}">${s.name}</button>`).join('')}
          </div>
        </div>
        ${destCard(st, eta.find(e => e.id === st.id))}
      </div>
    </div>
  </section>

  <section style="padding-top:0">
    <div class="container">
      <div class="sec-head">
        <div><h2>Discover experiences</h2><div class="sub">Leisure and educational activities run by local operators you won't find on the big platforms.</div></div>
        <a class="link" href="#experiences">All experiences</a>
      </div>
      <div class="xgrid">${featured.map(opCard).join('')}</div>
    </div>
  </section>

  <section style="padding-top:0">
    <div class="container">
      <div class="jd-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:24px;align-items:stretch" >
        <div class="jd-card" style="background:var(--bg2);border-radius:12px;padding:40px;display:flex;flex-direction:column;justify-content:center">
          <div class="kicker">AI Journey Designer</div>
          <h3 style="font-family:var(--font-display);font-weight:400;font-size:28px;margin-bottom:12px">Make the most of your time</h3>
          <p style="color:var(--mut);line-height:1.7;margin-bottom:24px">Between meetings, appointments or trains — tell Jelajah how long you have. The dwell-time engine builds a plan that always returns you on schedule.</p>
          <div style="margin-bottom:28px">
            ${['Pick your station','Say why you are in Johor','Set your available time','Get a realistic itinerary'].map((s, i) => `<div style="display:flex;align-items:center;gap:14px;font-size:14px;font-weight:600;padding:10px 0;border-bottom:1px solid var(--line)"><i style="width:28px;height:28px;border-radius:50%;background:var(--navy);color:#fff;font-style:normal;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;flex-shrink:0">${i + 1}</i>${s}</div>`).join('')}
          </div>
          <button class="btn btn-dark" style="align-self:flex-start;padding:12px 26px" data-act="goto" data-id="journey">Start planning</button>
        </div>
        <div class="jd-visual" style="background:#fff;border:1px solid var(--line);border-radius:12px;padding:28px">
          <div class="kicker" style="color:var(--mut2);margin-bottom:16px">Sample itinerary · 3 hours in Kluang</div>
          <div class="tl">
            <div class="ev"><div class="t">09:10</div><b>Kluang Rail Coffee (Original)</b><span>Food · RM 8 · 0.2 km from station</span></div>
            <div class="ev"><div class="t">10:45</div><b>Warung Kak Pah — Lakam</b><span>Food · RM 12 · 2.1 km</span></div>
            <div class="ev"><div class="t">12:20</div><b>Zenxin Organic Park</b><span>Nature · RM 5 · back at station by 12:55</span></div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section style="padding-top:0">
    <div class="container">
      <div class="sec-head"><div><h2>Live on the Line</h2><div class="sub">Bookings, stamps and new experiences across the corridor. <span class="live" style="color:#16803c">SIMULATED FEED</span></div></div></div>
      <div class="feed-card" id="homeFeed"></div>
    </div>
  </section>

  <section style="padding-top:0">
    <div class="container">
      <div class="ops-band" style="background:var(--navy);color:#fff;border-radius:16px;padding:56px;display:grid;grid-template-columns:1fr 1.2fr;gap:48px;align-items:center" >
        <div><h2 style="font-family:var(--font-display);font-weight:400;font-size:34px;line-height:1.2">Meet Johor's local operators</h2>
          <p style="color:#c3cfdc;margin:14px 0 0;font-size:15px;line-height:1.7">Homestay hosts, batik artisans, orchard farmers and riverside cooks — the small businesses mainstream platforms overlook. Jelajah Johor puts them in front of every visitor stepping off the train.</p>
          <button class="btn btn-ghost-inv" style="margin-top:24px" data-act="register">List your business</button></div>
        <div><div style="display:grid;grid-template-columns:1fr 1fr;gap:2px;background:rgba(255,255,255,.12);border-radius:10px;overflow:hidden">
          ${[['8', 'Towns on the ETS line'], ['8', 'Verified local operators'], ['0%', 'Platform commission'], ['100%', 'Goes to the operator']].map(([n, l]) => `<div style="background:rgba(255,255,255,.06);padding:22px 24px"><b style="font-size:26px;font-weight:800;display:block">${n}</b><span style="font-size:12.5px;color:#a9b8ca">${l}</span></div>`).join('')}
        </div></div>
      </div>
    </div>
  </section>`;
}

export function viewExplore(app) {
  const st = stations.find(s => s.id === state.station);
  const eta = railEtas().find(e => e.id === st.id);
  app.innerHTML = `
  <div class="page-head container"><div class="kicker">Explore Johor</div>
    <h1>One railway line. Seven towns to discover.</h1>
    <div class="sub">Select a station on the corridor — the destination panel below updates instantly.</div></div>
  <section style="padding-top:24px">
    <div class="container">
      <div style="background:var(--bg2);border:1px solid var(--line);border-radius:12px;padding:28px 28px 12px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:8px;padding:0 6px">
          <div><b style="font-size:15px">Interactive ETS Explorer</b>
          <div style="font-size:12.5px;color:var(--mut)">Click a station on the line — the train travels there and the destination panel updates.</div></div>
          <span class="mchip">INTERACTIVE SIMULATION</span>
        </div>
        <div id="trainMount"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;padding:6px 6px 14px">
          ${stations.map(s => `<button class="btn btn-ghost btn-sm ${s.id === state.station ? 'btn-dark' : ''}" style="${s.id === state.station ? 'background:var(--navy);color:#fff;border-color:var(--navy)' : ''}" onclick="window.__exploreStation && window.__exploreStation('${s.id}')" data-id="${s.id}" data-id="${s.id}">${s.name}</button>`).join('')}
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:20px;margin-top:20px" class="explore-grid">
        <div class="card" style="padding:26px" id="destPanel"></div>
        <div class="card" style="padding:26px" id="opsPanel"></div>
      </div>
      <div class="route-ref" style="margin-top:20px;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:20px 24px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
          <div><b style="font-size:14px">ETS Route Reference</b>
          <div style="font-size:12.5px;color:var(--mut);margin-top:2px">Official KTM ETS service pattern along the Johor corridor — for orientation. The selector above remains the planning tool.</div></div>
        </div>
      </div>
    </div>
  </section>`;
}

export function viewJourney(app) {
  app.innerHTML = `
  <div class="page-head container"><div class="kicker">AI Dwell-Time Journey Designer</div>
    <h1>Make the most of your time</h1>
    <div class="sub">Six quick questions — a realistic itinerary that always returns you to your station on time.</div></div>
  <section style="padding-top:24px">
    <div class="container">
      <div class="card" style="padding:32px;max-width:820px;margin:0 auto" id="wizRoot"></div>
      <div class="card" style="padding:28px;max-width:820px;margin:24px auto 0">
        <div class="kicker">Prefer to chat?</div>
        <h3 style="font-family:var(--font-display);font-weight:400;font-size:24px;color:var(--navy);margin:4px 0 14px">Ask the Jelajah concierge</h3>
        <div id="chatBody" style="min-height:80px"></div>
        <div style="display:flex;gap:10px;margin-top:14px">
          <input id="chatIn" placeholder='e.g. "5 hours in Kluang, food & nature"' style="flex:1;padding:12px 16px;border:1.5px solid var(--line2);border-radius:8px;font-size:14px;font-family:inherit" onkeydown="if(event.key==='Enter')App.chat()">
          <button class="btn btn-dark" onclick="App.chat()">Send</button>
        </div>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
          ${['6 hours free near Kulai, waterfalls and fruit farms', '2 days in Segamat for durian season', 'half day in Muar, heritage and food, budget RM 30'].map(q => `<button class="btn btn-ghost btn-sm" data-act="chat-q" data-id="${esc(q)}">${esc(q)}</button>`).join('')}
        </div>
      </div>
    </div>
  </section>`;
  renderWizard();
}

let onWizardRender = null;
export function setWizardRenderHook(fn) { onWizardRender = fn; }
function renderWizard() {
  const root = document.getElementById('wizRoot');
  if (!root) return;
  if (!state.wiz) state.wiz = { step: 1, station: stations.find(s => s.id === state.station), purpose: 'leisure', hours: 3, hoursLabel: '3 hours', interests: ['Food'], budget: null, pax: 2, mobility: 'any' };
  const w = state.wiz;
  const dots = Array.from({ length: 5 }, (_, i) => `<span style="flex:1;height:4px;border-radius:2px;background:${i + 1 <= w.step ? 'var(--navy)' : 'var(--line)'}"></span>`).join('');
  let body = '';
  if (w.step === 1) body = `
    <h3 style="font-family:var(--font-display);font-weight:400;font-size:26px;color:var(--navy)">Choose your starting point</h3>
    <p style="font-size:14px;color:var(--mut);margin:6px 0 20px">Which ETS station will you arrive at?</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap">${stations.map(s => `<button class="btn ${w.station?.id === s.id ? 'btn-dark' : 'btn-ghost'}" data-act="wiz-station" data-id="${s.id}">${s.name}</button>`).join('')}</div>`;
  else if (w.step === 2) body = `
    <h3 style="font-family:var(--font-display);font-weight:400;font-size:26px;color:var(--navy)">What brings you to ${esc(w.station.name)}?</h3>
    <p style="font-size:14px;color:var(--mut);margin:6px 0 20px">This shapes the pace and mix of your plan.</p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px" class="wiz-cards">
      ${[['business', 'Business travel', 'Free time between meetings'], ['medical', 'Medical visit', 'Accompanying family; relaxed pace'], ['leisure', 'Leisure', 'Food, nature, sightseeing'], ['education', 'Educational visit', 'Heritage, workshops, learning']].map(([k, t, d]) => `
      <button class="btn btn-ghost" style="flex-direction:column;align-items:flex-start;gap:4px;padding:16px 18px;border-color:${w.purpose === k ? 'var(--navy)' : 'var(--line2)'};background:${w.purpose === k ? 'rgba(20,43,70,.05)' : '#fff'}" data-act="wiz-purpose" data-id="${k}"><b style="color:var(--ink)">${t}</b><span style="font-weight:500;font-size:12.5px;color:var(--mut)">${d}</span></button>`).join('')}
    </div>`;
  else if (w.step === 3) body = `
    <h3 style="font-family:var(--font-display);font-weight:400;font-size:26px;color:var(--navy)">How much time do you have?</h3>
    <p style="font-size:14px;color:var(--mut);margin:6px 0 20px">Your plan always returns you to ${esc(w.station.name)} with time to spare.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap">${[[1, '1 hour'], [2, '2 hours'], [3, '3 hours'], [5, 'Half day'], [10, 'Full day']].map(([h, l]) => `<button class="btn ${w.hours === h ? 'btn-dark' : 'btn-ghost'}" data-act="wiz-time" data-id="${h}">${l}</button>`).join('')}</div>`;
  else if (w.step === 4) body = `
    <h3 style="font-family:var(--font-display);font-weight:400;font-size:26px;color:var(--navy)">What are you in the mood for?</h3>
    <p style="font-size:14px;color:var(--mut);margin:6px 0 20px">Pick one or more.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap">${CATEGORIES.map(c => `<button class="btn ${w.interests.includes(c) ? 'btn-dark' : 'btn-ghost'}" data-act="wiz-int" data-id="${c}">${{ Food: 'Local food', Culture: 'Heritage & culture', Nature: 'Nature', Family: 'Family activities' }[c]}</button>`).join('')}</div>`;
  else if (w.step === 5) body = `
    <h3 style="font-family:var(--font-display);font-weight:400;font-size:26px;color:var(--navy)">Final preferences</h3>
    <div style="margin-top:16px">
      <label style="font-size:11px;font-weight:800;letter-spacing:1.2px;color:var(--mut);display:block;margin-bottom:8px">TRAVELLERS</label>
      <div style="display:flex;gap:10px">${[1, 2, 4, 6].map(n => `<button class="btn btn-sm ${w.pax === n ? 'btn-dark' : 'btn-ghost'}" data-act="wiz-pax" data-id="${n}">${n}</button>`).join('')}</div>
      <label style="font-size:11px;font-weight:800;letter-spacing:1.2px;color:var(--mut);display:block;margin:16px 0 8px">BUDGET PER PERSON</label>
      <div style="display:flex;gap:10px">${[[null, 'No limit'], [30, 'RM 30'], [60, 'RM 60'], [120, 'RM 120']].map(([b, l]) => `<button class="btn btn-sm ${w.budget === b ? 'btn-dark' : 'btn-ghost'}" data-act="wiz-budget" data-id="${b ?? 'none'}">${l}</button>`).join('')}</div>
      <label style="font-size:11px;font-weight:800;letter-spacing:1.2px;color:var(--mut);display:block;margin:16px 0 8px">MOBILITY</label>
      <div style="display:flex;gap:10px">${[['any', 'Any pace'], ['low', 'Low intensity']].map(([k, l]) => `<button class="btn btn-sm ${w.mobility === k ? 'btn-dark' : 'btn-ghost'}" data-act="wiz-mob" data-id="${k}">${l}</button>`).join('')}</div>
    </div>`;
  else {
    // result
    const plan = planTrip(w);
    const why = { business: 'Picks places close to the station so you can comfortably return before your commitment.', medical: 'Low-intensity, flexible stops.', leisure: 'A balanced mix of food, sightseeing and local experiences.', education: 'Prioritises workshops, heritage and hands-on learning.' }[w.purpose];
    body = `
    <div class="kicker">Your generated journey</div>
    <h3 style="font-family:var(--font-display);font-weight:400;font-size:30px;color:var(--navy);margin:4px 0 8px">Your ${esc(w.hoursLabel)} in ${esc(w.station.name)}</h3>
    <div style="font-size:13px;color:var(--ink2);background:var(--bg2);border:1px solid var(--line);border-radius:8px;padding:8px 14px;display:inline-block;margin-bottom:18px">${why}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:20px">
      <span class="mchip">${plan.stops.length} stops</span><span class="mchip">${plan.interests.join(' · ')}</span>
      ${w.budget ? `<span class="mchip">Budget ≤ RM ${w.budget}</span>` : ''}<span class="mchip">${w.pax} traveller${w.pax > 1 ? 's' : ''}</span></div>
    <div class="tl">${plan.stops.map(p => `
      <div class="ev"><div class="t">${p.time} · ~${p.dur} min visit</div><b>${esc(p.op.name)}</b>
      <span>${esc(p.op.description)}</span>
      <div style="display:flex;gap:10px;align-items:center;margin-top:6px"><span class="mchip">${p.op.category} · RM ${p.rm}</span>
      <button class="btn btn-ghost btn-sm" data-act="book" data-id="${p.op.id}">Book via WhatsApp</button></div></div>`).join('')}</div>
    <div style="display:flex;justify-content:space-between;padding:14px 0;border-top:1px solid var(--line);margin-top:8px;font-weight:800"><span>Activities total</span><span>RM ${plan.total}</span></div>
    <div style="font-size:12.5px;color:#16803c;font-weight:600">Return buffer included — you're back at ${esc(w.station.name)} in time for your train.</div>
    <div style="display:flex;gap:10px;margin-top:20px">
      <button class="btn btn-ghost" data-act="wiz-restart">Start over</button>
      <button class="btn btn-ghost" data-act="wiz-back">Edit preferences</button>
      <button class="btn btn-dark" data-act="wiz-save">Save itinerary</button>
    </div>
    <div style="font-size:11px;color:var(--mut);margin-top:16px">Prototype: itineraries are generated from seeded demonstration data using a dwell-time engine. Not live KTMB data.</div>`;
    root.innerHTML = `<div style="display:flex;gap:8px;margin-bottom:20px">${dots}</div>${body}`;
    return;
  }
  root.innerHTML = `
    <div style="display:flex;gap:8px;margin-bottom:20px">${dots}</div>
    ${body}
    <div style="display:flex;justify-content:space-between;margin-top:24px">
      <button class="btn btn-ghost" data-act="wiz-back" ${w.step === 1 ? 'style="visibility:hidden"' : ''}>Back</button>
      ${w.step < 5 ? '<button class="btn btn-dark" data-act="wiz-next">Continue</button>' : '<button class="btn btn-red" data-act="wiz-generate">Generate my journey</button>'}
    </div>`;
}

function chatGo(text) {
  const m = text.toLowerCase().match(/(\d+)\s*(hour|day)/);
  const hours = m ? (m[2] === 'day' ? parseInt(m[1]) * 10 : parseInt(m[1])) : 3;
  const st = stations.find(s => text.toLowerCase().includes(s.name.toLowerCase().split(' ')[0])) ?? stations[2];
  const interests = CATEGORIES.filter(c => ({ Food: ['food', 'eat', 'durian', 'coffee'], Nature: ['nature', 'waterfall', 'farm'], Culture: ['heritage', 'culture', 'craft', 'batik'], Family: ['family', 'kid'] })
    [c].some(k => text.toLowerCase().includes(k)));
  const plan = planTrip({ station: st, hours, hoursLabel: hours >= 10 ? 'Full day' : hours + ' hours', interests: interests.length ? interests : ['Food'], budget: null });
  const body = document.getElementById('chatBody');
  body.innerHTML = `<div style="font-size:14px;line-height:1.7">
    <b style="color:var(--navy)">Your ${plan.hoursLabel} in ${esc(st.name)}:</b>
    <div class="tl" style="margin-top:12px">${plan.stops.map(p => `<div class="ev"><div class="t">${p.time}</div><b>${esc(p.op.name)}</b><span>${p.op.category} · RM ${p.rm}</span></div>`).join('')}</div>
    <div style="font-size:12px;color:var(--mut);margin-top:10px">Total RM ${plan.total} · return buffer included · demo data</div></div>`;
}

/* ---------- experiences ---------- */

export function viewExperiences(app) {
  const f = state.filters;
  let list = operators.filter(o => o.status === 'live');
  if (f.cat) list = list.filter(o => o.category === f.cat);
  if (f.district) list = list.filter(o => o.district === f.district);
  if (f.q) list = list.filter(o => (o.name + o.description + o.location).toLowerCase().includes(f.q.toLowerCase()));
  app.innerHTML = `
  <div class="page-head container"><div class="kicker">Experiences</div>
    <h1>Hidden gems, now visible</h1>
    <div class="sub">Leisure and educational experiences hosted by small and medium operators along the line.</div></div>
  <section style="padding-top:16px">
    <div class="container">
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:24px">
        <input id="xq" placeholder="Search places — coffee, durian, waterfall, batik…" value="${esc(f.q)}"
          style="flex:1;min-width:220px;padding:12px 16px;border:1.5px solid var(--line2);border-radius:8px;font-size:14px;font-family:inherit">
        <select id="xcat" style="padding:12px 14px;border:1.5px solid var(--line2);border-radius:8px;font-size:13.5px;font-family:inherit">
          <option value="">All categories</option>${CATEGORIES.map(c => `<option ${f.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
        <select id="xdist" style="padding:12px 14px;border:1.5px solid var(--line2);border-radius:8px;font-size:13.5px;font-family:inherit">
          <option value="">All districts</option>${[...new Set(operators.map(o => o.district))].map(d => `<option ${f.district === d ? 'selected' : ''}>${d}</option>`).join('')}</select>
        <button class="btn btn-ghost" onclick="App.showSaved()">♥ Saved (<span id="svCount">${getSession() ? savedCount(getSession().email) : 0}</span>)</button>
      </div>
      <div class="xgrid" id="xgrid">${list.map(opCard).join('') || '<p style="color:var(--mut);grid-column:1/-1">No places match your search.</p>'}</div>
    </div>
  </section>`;
  document.getElementById('xq').addEventListener('input', e => { state.filters.q = e.target.value; render(); });
  document.getElementById('xcat').addEventListener('change', e => { state.filters.cat = e.target.value; render(); });
  document.getElementById('xdist').addEventListener('change', e => { state.filters.district = e.target.value; render(); });
}

export function viewTrips(app) {
  const session = getSession();
  const stamps = getDB().stamps ?? [];
  const saved = session ? (getDB().saved[session.email] ?? []) : [];
  const plans = (getDB().plans ?? []);
  const savedOps = operators.filter(o => saved.includes(o.id));
  app.innerHTML = `
  <div class="page-head container"><div class="kicker">My Trips</div>
    <h1>Your journey, your memories</h1>
    <div class="sub">Itineraries you saved, places you loved, and your progress along the line.</div></div>
  <section style="padding-top:24px">
    <div class="container">
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:20px" class="three">
        <div class="card" style="padding:28px">
          <div class="kicker">Jelajah Passport</div>
          <div style="display:flex;align-items:center;gap:20px;margin-top:14px">
            <div style="width:96px;height:96px;border-radius:50%;background:conic-gradient(#B89A5E ${Math.round(stamps.length / 7 * 360)}deg,#eee 0);display:flex;align-items:center;justify-content:center">
              <div style="width:74px;height:74px;border-radius:50%;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center"><b style="font-size:20px">${stamps.length}/7</b><span style="font-size:9px;letter-spacing:1px;color:var(--mut)">STATIONS</span></div>
            </div>
            <div style="font-size:13px;color:var(--mut);flex:1">Collect a stamp at every station you explore. Unlock operator discounts at 5 stamps.</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:16px">
            ${stations.map(s => `<span class="mchip" style="${stamps.includes(s.id) ? 'background:var(--navy);color:#fff' : ''}">${s.name}</span>`).join('')}
          </div>
          <button class="btn btn-ghost btn-sm" style="margin-top:16px" data-act="stamp-demo">Simulate a station visit</button>
        </div>
        <div class="card" style="padding:28px">
          <div class="kicker">Saved experiences</div>
          ${savedOps.length ? savedOps.map(o => `<div style="padding:10px 0;border-bottom:1px solid var(--line);cursor:pointer" data-act="detail" data-id="${o.id}"><b style="font-size:14px">${esc(o.name)}</b><div style="font-size:12px;color:var(--mut)">${o.category} · ${esc(o.price_display)}</div></div>`).join('') : `<p style="font-size:13.5px;color:var(--mut);margin-top:12px">${session ? 'Nothing saved yet — tap ♡ on any experience.' : 'Login as a visitor to save experiences.'}</p>`}
        </div>
        <div class="card" style="padding:28px">
          <div class="kicker">Departures from your area</div>
          <div style="margin-top:10px">
            <select id="tripStation" style="width:100%;padding:10px 12px;border:1.5px solid var(--line2);border-radius:8px;font-size:13.5px;font-family:inherit;margin-bottom:8px">
              ${stations.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}</select>
            <div id="depList"></div>
          </div>
        </div>
      </div>
      <div class="card" style="padding:28px;margin-top:20px">
        <div class="kicker">Saved itineraries</div>
        ${plans.length ? plans.map(p => {
          const st = stations.find(s => s.id === p.station_id);
          return `<div style="display:flex;justify-content:space-between;gap:14px;padding:12px 0;border-bottom:1px solid var(--line);align-items:center;flex-wrap:wrap">
            <div><b>${esc(st?.name ?? '')} · ${esc(p.window_label)}</b>
            <div style="font-size:12.5px;color:var(--mut)">${p.stops.length} stops · RM ${p.total_rm} · ${p.status}</div></div>
            <span class="mchip">${p.interests.join(' · ')}</span></div>`;
        }).join('') : '<p style="font-size:13.5px;color:var(--mut)">No saved itineraries yet. Generate one in the Journey Designer and press Save.</p>'}
      </div>
    </div>
  </section>`;
  renderDeps();
}

function renderDeps() {
  const sel = document.getElementById('tripStation');
  if (!sel) return;
  const list = document.getElementById('depList');
  const deps = nextDepartures(sel.value, 4);
  list.innerHTML = deps.map(d => `<div style="display:flex;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line);font-size:13.5px">
    <b style="color:var(--red);font-size:12px">${d.svc}</b><b style="min-width:52px">${d.time}</b>
    <span style="flex:1;color:var(--mut)">→ ${d.dest}</span>
    <span style="font-weight:700;color:#16803c">in ${fmtDuration(d.mins)}</span></div>`).join('') || '<p style="font-size:13px;color:var(--mut)">No more departures today (demo pattern).</p>';
  sel.addEventListener('change', renderDeps);
}

/* ---------- portals ---------- */

export function viewPortal(app, role) {
  const session = getSession();
  const isGov = role === 'gov';
  const regs = getRegistrations();
  const pending = operators.filter(o => o.status === 'pending');
  const live = operators.filter(o => o.status === 'live');
  const myOps = role === 'biz' ? live.filter(o => o.owner_email === session?.email || o.id === 'OP-002') : live;
  const kpiHtml = (isGov ? [
    ['RM 2.4M', 'Visitor spending routed to operators (YTD, demo)'],
    ['8 live', 'Approved operators across 6 districts'],
    ['2', 'Applications awaiting review'],
    ['62%', 'Visitors taking an itinerary (demo)']]
  : [
    ['RM 3,480', 'Income this month (demo)'],
    ['87', 'Bookings received'],
    ['4.9★', 'Average rating'],
    ['0%', 'Commission — you keep everything']]
  ).map(([n, l]) => `<div class="card" style="padding:22px"><b style="font-family:var(--font-display);font-size:30px;color:var(--navy)">${n}</b><div style="font-size:12.5px;color:var(--mut);margin-top:6px;line-height:1.5">${l}</div></div>`).join('');
  app.innerHTML = `
  <div style="display:grid;grid-template-columns:230px 1fr;min-height:calc(100vh - 72px)" class="portal">
    <aside style="background:var(--bg2);border-right:1px solid var(--line);padding:24px 16px">
      <div style="font-size:11px;font-weight:800;letter-spacing:1.6px;color:var(--mut2);padding:0 12px 14px">${isGov ? 'TOURISM MANAGEMENT' : 'PARTNER STUDIO'}</div>
      <nav style="display:flex;flex-direction:column;gap:2px">
        ${(['Overview', isGov ? 'Operator Applications' : 'My Listings', isGov ? 'Business Management' : 'Bookings', isGov ? 'Visitor Insights' : 'Performance', isGov ? 'District Analytics' : 'Payouts']).map((l, i) =>
          `<a href="#" style="padding:9px 14px;border-radius:8px;font-size:13.5px;font-weight:600;color:${i === 0 ? 'var(--navy)' : 'var(--mut)'};background:${i === 0 ? '#fff' : 'transparent'};${i === 0 ? 'box-shadow:var(--sh-sm)' : ''}" onclick="return false">${l}</a>`).join('')}
      </nav>
      <div style="padding:20px 12px 0"><button class="btn btn-ghost btn-sm" style="width:100%" data-act="exit-portal">Back to site</button>
      <button class="btn btn-ghost btn-sm" style="width:100%;margin-top:8px" data-act="logout">Logout</button></div>
    </aside>
    <div style="padding:32px;min-width:0">
      <div style="display:flex;align-items:center;gap:14px;margin-bottom:28px">
        <div style="width:44px;height:44px;border-radius:10px;background:${isGov ? 'var(--navy)' : 'var(--red)'};color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px">${isGov ? 'GOV' : 'BIZ'}</div>
        <div><h1 style="font-family:var(--font-display);font-weight:400;font-size:28px;color:var(--navy)">${isGov ? 'Government Command Centre' : 'Partner Studio'}</h1>
        <div style="font-size:13px;color:var(--mut)">${isGov ? 'Tourism management for the ETS corridor · pilot demonstration data' : esc(session?.name ?? 'Operator')} · role: ${role}</div></div>
        <span style="margin-left:auto;font-size:10px;font-weight:800;letter-spacing:1px;background:var(--bg2);border:1px solid var(--line);color:var(--mut);padding:5px 10px;border-radius:99px">${isGov ? 'PILOT DATA' : 'DEMO'}</span>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:20px;margin-bottom:28px">
        ${kpiHtml}
      </div>

      ${isGov ? `
      <div class="card" style="padding:24px;margin-bottom:20px">
        <h3 style="font-size:15px;font-weight:800;margin-bottom:12px">Operator applications <span style="font-weight:600;color:var(--mut);font-size:12.5px">review & approve (prototype workflow)</span></h3>
        ${(regs.length ? regs.map(r => `
          <div style="display:flex;justify-content:space-between;gap:14px;padding:14px 0;border-bottom:1px solid var(--line);align-items:center;flex-wrap:wrap">
            <div><b>${esc(r.name)}</b> <span class="mchip">${esc(r.category)}</span><div style="font-size:12.5px;color:var(--mut);margin-top:2px">${esc(r.district)} · station ${esc(r.station)} · ${esc(r.desc ?? '')}</div></div>
            <div style="display:flex;gap:8px;align-items:center"><span class="mchip" style="${r.status === 'approved' ? 'background:#16803c;color:#fff' : 'background:var(--bg2)'}">${r.status}</span>
            ${r.status === 'pending' ? `<button class="btn btn-dark btn-sm" data-act="approve" data-id="${r.id}">Approve</button><button class="btn btn-ghost btn-sm" data-act="reject" data-id="${r.id}">Reject</button>` : ''}</div>
          </div>`).join('') : '<p style="font-size:13.5px;color:var(--mut)">No applications yet. Submit one from the homepage "List your business".</p>')}
        ${pending.map(o => `<div style="display:flex;justify-content:space-between;gap:14px;padding:14px 0;border-bottom:1px solid var(--line);align-items:center;flex-wrap:wrap">
          <div><b>${esc(o.name)}</b> <span class="mchip">${o.category}</span><div style="font-size:12.5px;color:var(--mut);margin-top:2px">${esc(o.location)} · ${o.station_id}</div></div>
          <div style="display:flex;gap:8px"><span class="mchip">pending</span>
          <button class="btn btn-dark btn-sm" data-act="approve-op" data-id="${o.id}">Approve</button></div></div>`).join('')}
      </div>

      <div class="card" style="padding:24px;margin-bottom:20px">
        <h3 style="font-size:15px;font-weight:800;margin-bottom:14px">District spending distribution <span style="font-weight:600;color:var(--mut);font-size:12.5px">demo</span></h3>
        ${gov_metrics.map(m => `<div style="display:flex;align-items:center;gap:12px;padding:8px 0;font-size:13.5px">
          <span style="min-width:90px;font-weight:700">${m.district}</span>
          <div style="flex:1;height:8px;background:var(--bg2);border-radius:4px;overflow:hidden"><i style="display:block;height:100%;width:${m.share_pct * 3}%;background:var(--navy);border-radius:4px"></i></div>
          <span style="min-width:80px;text-align:right;color:var(--mut)">RM ${(m.rural_spend / 1000).toFixed(0)}k</span></div>`).join('')}
      </div>

      <div class="card" style="padding:24px">
        <h3 style="font-size:15px;font-weight:800;margin-bottom:14px">Monthly spending routed (RM '000, demo)</h3>
        <div style="display:flex;align-items:flex-end;gap:10px;height:140px">
          ${monthly_spend.map(m => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px"><div style="width:100%;background:var(--navy);border-radius:6px 6px 3px 3px;height:${m.rm_thousand / 4}px"></div><span style="font-size:11px;color:var(--mut)">${m.month}</span></div>`).join('')}
        </div>
      </div>`
      : `
      <div class="card" style="padding:24px;margin-bottom:20px">
        <h3 style="font-size:15px;font-weight:800;margin-bottom:12px">My listings</h3>
        ${myOps.map(o => `<div style="display:flex;justify-content:space-between;gap:14px;padding:12px 0;border-bottom:1px solid var(--line);align-items:center;flex-wrap:wrap">
          <div><b>${esc(o.name)}</b><div style="font-size:12.5px;color:var(--mut);margin-top:2px">${o.category} · ${esc(o.price_display)} · ${o.rating ? '★ ' + o.rating : 'no reviews'}</div></div>
          <span class="mchip" style="background:#16803c;color:#fff">${o.status}</span></div>`).join('')}
        <button class="btn btn-dark btn-sm" style="margin-top:14px" data-act="register">Add listing</button>
      </div>
      <div class="card" style="padding:24px;margin-bottom:20px">
        <h3 style="font-size:15px;font-weight:800;margin-bottom:12px">Recent bookings <span style="font-weight:600;color:var(--mut);font-size:12px">(demo)</span></h3>
        ${bookings.filter(b => b.operator_id === 'OP-002' || myOps.some(o => o.id === b.operator_id)).slice(0, 6).map(b => {
          const o = operators.find(x => x.id === b.operator_id);
          return `<div style="display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid var(--line);font-size:13.5px"><span><b>${esc(o?.name ?? '')}</b> · ${b.pax} pax · ${b.date} ${b.time}</span><b style="color:#16803c">RM ${b.amount}</b></div>`;
        }).join('')}
      </div>
      <div class="card" style="padding:24px">
        <h3 style="font-size:15px;font-weight:800;margin-bottom:12px">AI Business Coach <span style="font-weight:600;color:var(--mut);font-size:12px">simulated suggestions</span></h3>
        <div style="border-left:3px solid var(--red);padding:10px 16px;font-size:13.5px;color:var(--ink2);line-height:1.7">Listings with 4+ photos get <b>3.1× more bookings</b>. Visitors most often book you on <b>Saturdays, 12–2pm</b>. Consider a weekend set price — I can draft it in WhatsApp.</div>
      </div>`}
    </div>
  </div>`;
}

/* ---------- feed + misc ---------- */

const FEED_TEMPLATES = [
  () => { const o = operators[Math.floor(Math.random() * 8)]; return { icon: '🧵', text: `<b>${esc(o.name)}</b> confirmed a WhatsApp booking`, meta: o.location }; },
  () => { const s = stations[Math.floor(Math.random() * 7)]; return { icon: '🛂', text: `A visitor stamped their passport at <b>${esc(s.name)}</b>`, meta: s.district }; },
  () => { const o = operators[Math.floor(Math.random() * 8)]; return { icon: '⭐', text: `New 5★ review for <b>${esc(o.name)}</b>`, meta: o.district }; },
  () => ({ icon: '🚄', text: `<b>ET-2742</b> departed JB Sentral on schedule`, meta: 'northbound · demo' }),
  () => ({ icon: '✦', text: `New experience listed: <b>Mak Long Kuih Traditional</b>`, meta: 'Segamat · pending review' }),
];

export function pushFeedItem() {
  const t = FEED_TEMPLATES[Math.floor(Math.random() * FEED_TEMPLATES.length)]();
  pushFeed({ ...t, at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
}

export function renderFeed(el, limit = 5) {
  if (!el) return;
  if (!getFeed().length) { for (let i = 0; i < 4; i++) pushFeedItem(); }
  const feed = getFeed().slice(0, limit); // visible rolling window; history preserved in store
  el.innerHTML = feed.map((f, i) => `<div class="feed-item" style="animation:${i === 0 && el.dataset.hadItems ? 'feedIn .45s ease both' : 'none'}">
    <div class="fi">${f.icon}</div>
    <div class="ft">${f.text}<div class="fm">${esc(f.meta ?? '')} · ${esc(f.at)}</div></div></div>`).join('');
  el.dataset.hadItems = '1';
}

export function fillDestPanel(st) {
  const eta = railEtas().find(e => e.id === st.id);
  const panel = document.getElementById('destPanel');
  if (!panel) return;
  panel.innerHTML = `
    <div class="kicker">Destination overview</div>
    <h2 style="font-family:var(--font-display);font-weight:400;font-size:34px;color:var(--navy);margin:4px 0 2px">${esc(st.name)}</h2>
    <div style="font-size:13px;color:var(--mut)">${esc(st.district)} · ${eta && eta.mins > 0 ? fmtDuration(eta.mins) + ' from JB · RM ' + eta.fare : 'origin'} · ${nextDepartures(st.id, 1)[0] ? 'next departure ' + nextDepartures(st.id, 1)[0].svc + ' ' + nextDepartures(st.id, 1)[0].time : ''}</div>
    <p style="font-size:14.5px;color:var(--ink2);line-height:1.7;margin-top:14px">${esc(st.gems)}</p>
    <div style="display:flex;gap:10px;margin-top:18px;flex-wrap:wrap">
      <button class="btn btn-dark" data-act="plan-station" data-id="${st.id}">Plan my journey here</button>
      <button class="btn btn-ghost" data-act="stamp" data-id="${st.id}">Add passport stamp</button>
    </div>`;
  const opsPanel = document.getElementById('opsPanel');
  if (opsPanel) {
    const here = operators.filter(o => o.station_id === st.id && o.status === 'live');
    opsPanel.innerHTML = `<div class="kicker">Nearby operators</div>` + (here.length ? here.map(o => `
      <div style="padding:12px 0;border-bottom:1px solid var(--line);cursor:pointer" data-act="detail" data-id="${o.id}">
        <b style="font-size:14px">${esc(o.name)}</b>
        <div style="font-size:12.5px;color:var(--mut);margin-top:2px">${o.category} · ${esc(o.price_display)} · ${o.rating ? '★ ' + o.rating : 'no reviews yet'}</div>
      </div>`).join('') : '<p style="font-size:13px;color:var(--mut)">No verified operators here yet.</p>');
    // rebind detail clicks inside opsPanel
    opsPanel.querySelectorAll('[data-act="detail"]').forEach(el => el.addEventListener('click', () =>
      document.dispatchEvent(new CustomEvent('app-detail', { detail: el.dataset.id }))));
  }
}

export { destCard, guideModal, detailModal, bookModal, chatGo, renderWizard };
export function rerenderWizard() { renderWizard(); if (onWizardRender) onWizardRender(document.getElementById('wizRoot')); }
