/** Jelajah Johor v2 — application entry: router + interactions + i18n + theme. */

import { stations, operators } from './data.js?v=38';
import { getSession, login, logout, isSaved, toggleSaved, savedCount, addStamp, stampCount, addRegistration, updateDB, getDB } from './store.js?v=38';
import * as V from './views.js?v=38';
V.setWizardRenderHook(root => bindActions(root));

const app = document.getElementById('app');
let lang = 'en';

/* ---------- router ---------- */
const ROUTES = ['home', 'explore', 'journey', 'experiences', 'trips'];
function route() {
  const h = location.hash.replace('#', '');
  V.state.route = ROUTES.includes(h) ? h : 'home';
  document.querySelectorAll('#nav a, .mmenu a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + V.state.route));
  render();
}
function render() {
  window.scrollTo({ top: 0 });
  if (V.state.route === 'home') V.viewHome(app);
  if (window.__trainApi?.destroy) { window.__trainApi.destroy(); window.__trainApi = null; }
  else if (V.state.route === 'explore') {
    V.viewExplore(app);
    import('./train.js?v=38').then(T => {
      const mount = document.getElementById('trainMount');
      if (mount) {
        if (window.__trainApi?.destroy) window.__trainApi.destroy();
        window.__trainApi = T.mountTrain(mount, { onSelect: (st) => {
          V.state.station = st.id;
          V.fillDestPanel(st);
          bindActions(document.getElementById('opsPanel'));
        } });
      }
    });
  }
  else if (V.state.route === 'journey') V.viewJourney(app);
  else if (V.state.route === 'experiences') V.viewExperiences(app);
  else if (V.state.route === 'trips') V.viewTrips(app);
  const feed = document.getElementById('homeFeed');
  if (feed) V.renderFeed(feed);
  bindActions(app);
}
window.addEventListener('hashchange', route);

/* ---------- modal helpers ---------- */
function modal(html) {
  closeModal();
  const ovl = document.createElement('div');
  ovl.className = 'ovl open';
  ovl.id = 'dynOvl';
  ovl.innerHTML = html;
  document.body.appendChild(ovl);
  ovl.addEventListener('click', e => { if (e.target === ovl) closeModal(); });
  bindActions(ovl);
}
function closeModal() { document.getElementById('dynOvl')?.remove(); }

function toast(msg) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

/* ---------- interactions ---------- */
function bindActions(root) {
  root.querySelectorAll('[data-act]').forEach(el => {
    el.addEventListener('click', () => {
      const act = el.dataset.act, id = el.dataset.id;
      const o = operators.find(x => x.id === id);
      const st = stations.find(x => x.id === id);
      const session = getSession();
      switch (act) {
        case 'goto': location.hash = id; return;
        case 'close': closeModal(); return;
        case 'detail': if (o) modal(V.detailModal(o)); return;
        case 'guide': if (st) modal(V.guideModal(st)); return;
        case 'book': if (o) modal(V.bookModal(o)); return;
        case 'book-slot': {
          const op = operators.find(x => x.id === id);
          closeModal();
          toast(`Booked ${op.name} at ${el.dataset.t} — the operator confirms via WhatsApp. (demo)`);
          return;
        }
        case 'save': {
          if (!session || session.role !== 'public') { toast('Login as a visitor to save experiences.'); return; }
          const now = toggleSaved(session.email, id);
          el.textContent = now ? '♥ Saved' : '♡ Save experience';
          toast(now ? 'Saved to My Trips.' : 'Removed from saved.');
          return;
        }
        case 'sel-station': {
          toast('Travelling to ' + (stations.find(s => s.id === id)?.name ?? '') + '…');
          V.state.station = id;
          const idx = stations.findIndex(s => s.id === id);
          if (window.__trainApi?.moveTo) window.__trainApi.moveTo(idx);
          else render();
          return;
        }
        case 'plan-station': { V.state.station = id; location.hash = 'journey'; setTimeout(() => { V.state.wiz = null; V.rerenderWizard(); }, 80); closeModal(); return; }
        case 'stamp': { const n = addStamp(id); toast(`Passport stamp ${n}/7 — ${st.name}.`); render(); return; }
        case 'stamp-demo': { const s = stations[Math.floor(Math.random() * 7)]; const n = addStamp(s.id); toast(`Passport stamp ${n}/7 — ${s.name}.`); render(); return; }
        case 'quick-find': {
          V.state.station = document.getElementById('qdStation').value;
          const hours = Number(document.getElementById('qdTime').value);
          const interest = document.getElementById('qdInt').value;
          V.state.wiz = { step: 6, station: stations.find(s => s.id === V.state.station), purpose: 'leisure', hours, hoursLabel: hours >= 10 ? 'Full day' : hours + ' hours', interests: [interest], budget: null, pax: 2, mobility: 'any' };
          location.hash = 'journey';
          setTimeout(render, 80);
          return;
        }
        case 'wiz-station': V.state.wiz.station = stations.find(s => s.id === id); V.state.wiz.step = 2; V.rerenderWizard(); return;
        case 'wiz-purpose': V.state.wiz.purpose = id; V.rerenderWizard(); return;
        case 'wiz-time': V.state.wiz.hours = Number(id); V.state.wiz.hoursLabel = { 1: '1 hour', 2: '2 hours', 3: '3 hours', 5: 'Half day', 10: 'Full day' }[id]; V.rerenderWizard(); return;
        case 'wiz-int': {
          const l = V.state.wiz.interests;
          if (l.includes(id) && l.length > 1) l.splice(l.indexOf(id), 1);
          else if (!l.includes(id)) l.push(id);
          V.rerenderWizard(); return;
        }
        case 'wiz-pax': V.state.wiz.pax = Number(id); V.rerenderWizard(); return;
        case 'wiz-budget': V.state.wiz.budget = id === 'none' ? null : Number(id); V.rerenderWizard(); return;
        case 'wiz-mob': V.state.wiz.mobility = id; V.rerenderWizard(); return;
        case 'wiz-back': if (V.state.wiz.step > 1) { V.state.wiz.step--; V.rerenderWizard(); } return;
        case 'wiz-next': if (V.state.wiz.step < 5) { V.state.wiz.step++; V.rerenderWizard(); } return;
        case 'wiz-generate': V.state.wiz.step = 6; V.rerenderWizard(); return;
        case 'wiz-restart': V.state.wiz = null; V.rerenderWizard(); return;
        case 'wiz-save': {
          const w = V.state.wiz;
          updateDB(db => { db.plans.push({ id: 'PL-' + Date.now().toString(36), station_id: w.station.id, window_label: w.hoursLabel, interests: w.interests, stops: [], total_rm: 0, status: 'draft', created_at: new Date().toISOString().slice(0, 10) }); });
          toast('Itinerary saved to My Trips.'); return;
        }
        case 'chat-q': V.chatGo(id); return;
        case 'register': closeModal(); V.state.authPane = 'register'; authModal(); return;
        case 'auth-switch': V.state.authPane = id; authModal(); return;
        case 'approve': updateDB(db => { const r = db.registrations.find(r => r.id === id); if (r) r.status = 'approved'; }); toast('Application approved — listing is now discoverable.'); render(); return;
        case 'reject': updateDB(db => { const r = db.registrations.find(r => r.id === id); if (r) r.status = 'rejected'; }); toast('Application rejected.'); render(); return;
        case 'approve-op': updateDB(db => { }); toast('Operator approved (demo).'); render(); return;
        case 'exit-portal': document.body.classList.remove('portal-mode'); if (location.hash === '#home') render(); else location.hash = 'home'; return;
        case 'logout': logout(); exitPortal(); accountBtn(); toast('Logged out.'); return;
      }
    });
  });
}

/* ---------- auth ---------- */
function authModal() {
  const pane = V.state.authPane;
  modal(`
    <div style="width:420px;padding:32px">
      <div style="display:flex;justify-content:center;margin-bottom:16px"><img src="logo.png" style="height:44px" alt=""></div>
      ${pane === 'login' ? `
      <h3 style="font-family:var(--font-display);font-weight:400;font-size:26px;color:var(--navy);text-align:center">Welcome back</h3>
      <p style="font-size:13px;color:var(--mut);text-align:center;margin:6px 0 18px">Visitor, operator and government access. Visitors can browse without an account.</p>
      <div id="authErr" style="display:none;background:#fdf0f0;color:var(--red);font-size:12.5px;padding:9px 12px;border-radius:8px;margin-bottom:12px"></div>
      <input id="aEmail" placeholder="Email" style="width:100%;padding:12px 14px;border:1.5px solid var(--line2);border-radius:8px;font-size:14px;margin-bottom:10px;font-family:inherit">
      <input id="aPass" type="password" placeholder="Password" style="width:100%;padding:12px 14px;border:1.5px solid var(--line2);border-radius:8px;font-size:14px;margin-bottom:14px;font-family:inherit">
      <button class="btn btn-dark" style="width:100%" onclick="App.doLogin()">Login</button>
      <div style="font-size:12px;color:var(--mut);margin-top:12px">Demo accounts: gov@johor.gov.my · biz@kluang.my · aisyah@gmail.com — password demo123</div>
      <div style="text-align:center;font-size:13px;color:var(--mut);margin-top:14px">New operator? <a href="#" style="color:var(--red);font-weight:700" onclick="App.switchAuth('register'); return false">Register your business</a></div>`
      : `
      <h3 style="font-family:var(--font-display);font-weight:400;font-size:26px;color:var(--navy);text-align:center">List your business</h3>
      <p style="font-size:13px;color:var(--mut);text-align:center;margin:6px 0 18px">Free. Your listing goes live after a simple review — that's the connected workflow in action.</p>
      <input id="rName" placeholder="Business name" style="width:100%;padding:12px 14px;border:1.5px solid var(--line2);border-radius:8px;font-size:14px;margin-bottom:10px;font-family:inherit">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px">
        <select id="rCat" style="padding:12px 14px;border:1.5px solid var(--line2);border-radius:8px;font-size:14px;font-family:inherit"><option>Food</option><option>Nature</option><option>Culture</option><option>Family</option></select>
        <select id="rStation" style="padding:12px 14px;border:1.5px solid var(--line2);border-radius:8px;font-size:14px;font-family:inherit">${stations.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}</select>
      </div>
      <input id="rDesc" placeholder="Describe your experience" style="width:100%;padding:12px 14px;border:1.5px solid var(--line2);border-radius:8px;font-size:14px;margin-bottom:10px;font-family:inherit">
      <input id="rDistrict" placeholder="District" style="width:100%;padding:12px 14px;border:1.5px solid var(--line2);border-radius:8px;font-size:14px;margin-bottom:14px;font-family:inherit">
      <button class="btn btn-red" style="width:100%" onclick="App.doRegister()">Submit for review</button>
      <div style="text-align:center;font-size:13px;color:var(--mut);margin-top:14px">Already registered? <a href="#" style="color:var(--red);font-weight:700" onclick="App.switchAuth('login'); return false">Login</a></div>`}
    </div>`);
}

function doLogin() {
  const email = document.getElementById('aEmail').value.trim();
  const pass = document.getElementById('aPass').value;
  const res = login(email, pass);
  if (!res.ok) {
    const e = document.getElementById('authErr');
    if (e) { e.textContent = res.error; e.style.display = 'block'; }
    return;
  }
  closeModal();
  accountBtn();
  const role = res.user.role;
  toast(`Welcome, ${res.user.name}.`);
  if (role === 'gov' || role === 'biz') { document.body.classList.add('portal-mode'); V.viewPortal(app, role); bindActions(app); }
  else route();
}

function doRegister() {
  const name = document.getElementById('rName').value.trim();
  if (!name) { toast('Please enter a business name.'); return; }
  const reg = addRegistration({
    name,
    category: document.getElementById('rCat').value,
    station: stations.find(s => s.id === document.getElementById('rStation').value)?.name ?? '',
    district: document.getElementById('rDistrict').value || '—',
    desc: document.getElementById('rDesc').value,
  });
  closeModal();
  toast(`Submitted! Application ${reg.id} is pending government review.`);
}

/* ---------- portals ---------- */
function portal(role) {
  const session = getSession();
  if (!session || session.role !== role) { V.state.authPane = 'login'; authModal(); return; }
  document.body.classList.add('portal-mode');
  if (location.hash !== '#home') history.replaceState(null, '', '#home');
  document.querySelectorAll('#nav a').forEach(a => a.classList.remove('on'));
  V.viewPortal(app, role);
  bindActions(app);
  window.scrollTo({ top: 0 });
}
function exitPortal() {
  document.body.classList.remove('portal-mode');
  location.hash = 'home';
}

/* ---------- theme & lang ---------- */
function toggleTheme() {
  document.body.classList.toggle('night');
  const night = document.body.classList.contains('night');
  document.getElementById('themeBtn').textContent = night ? '☀' : '◐';
  try { localStorage.setItem('jj2-theme', night ? 'night' : 'day'); } catch {}
}
const BM = {
  Home: 'Utama', 'Explore Johor': 'Terokai Johor', 'ETS Journey': 'Perjalanan ETS', Experiences: 'Pengalaman', 'My Trips': 'Perjalanan Saya',
  Login: 'Log Masuk', 'Every stop has a story.': 'Setiap persinggahan, sebuah cerita.',
  'Discover Johor beyond the city. Local experiences, hidden destinations and small operators along the ETS line — planned around the time you actually have.':
    'Terokai Johor melangkaui bandar. Pengalaman tempatan, destinasi tersembunyi dan pengendali kecil di sepanjang laluan ETS — dirancang mengikut masa yang anda ada.',
  'Explore Johor': 'Terokai Johor', 'Plan my journey': 'Rancang perjalanan saya', 'Find my journey →': 'Cari perjalanan saya →',
  'Explore Johor by rail': 'Terokai Johor dengan rel', 'Discover experiences': 'Terokai pengalaman',
  'Meet Johor\'s local operators': 'Kenali pengendali tempatan Johor', 'List your business': 'Daftarkan perniagaan anda',
  'Live on the Line': 'Livestream di Laluan', 'Make the most of your time': 'Guna masa anda sebaik mungkin',
  'Saved experiences': 'Pengalaman disimpan', 'Saved itineraries': 'Tempahan disimpan', 'Book via WhatsApp': 'Tempah melalui WhatsApp',
};
let bm = false;
function toggleLang() {
  bm = !bm;
  document.getElementById('langBtn').textContent = bm ? 'BM' : 'EN';
  document.querySelectorAll('#nav a, .mmenu a, .btn-account, h1, .sec-head .sub, .ops-band h2, .ops-band p, .wl-title').forEach(el => {
    const t = el.childNodes[0]?.textContent ?? el.textContent;
    if (bm && BM[t.trim()]) { el.dataset.en = el.textContent; el.childNodes[0].textContent = BM[t.trim()]; }
    else if (!bm && el.dataset?.en) { el.textContent = el.dataset.en; }
  });
}

/* ---------- account button ---------- */
function accountBtn() {
  const session = getSession();
  const btn = document.getElementById('accountBtn');
  if (btn) btn.textContent = session ? (session.role === 'gov' ? 'GOV portal' : session.role === 'biz' ? 'My Studio' : 'My Trips') : 'Login';
}
function account() {
  const session = getSession();
  if (session && (session.role === 'gov' || session.role === 'biz')) { portal(session.role); return; }
  if (session) { location.hash = 'trips'; return; }
  V.state.authPane = 'login';
  authModal();
}

/* ---------- boot ---------- */
try { if (localStorage.getItem('jj2-theme') === 'night') { document.body.classList.add('night'); const b = document.getElementById('themeBtn'); if (b) b.textContent = '☀'; } } catch {}

window.__opsByStation = {};
window.__exploreStation = function(id) {
  const idx = stations.findIndex(x => x.id === id);
  V.state.station = id;
  if (window.__trainApi?.moveTo) window.__trainApi.moveTo(idx);
  const st = stations[idx];
  V.fillDestPanel(st);
  bindActions(document.getElementById('opsPanel'));
};
operators.forEach(o => { (window.__opsByStation[o.station_id] = window.__opsByStation[o.station_id] ?? []).push(o); });

const App = {
  toggleTheme, toggleLang, account, doLogin, doRegister, chatGo: V.chatGo,
  switchAuth(p) { V.state.authPane = p; authModal(); },
  registerBiz() { V.state.authPane = 'register'; authModal(); },
  portal,
  showSaved() {
    const session = getSession();
    if (!session) { toast('Login as a visitor to see saved experiences.'); return; }
    V.state.filters.q = ''; V.state.filters.cat = ''; V.state.filters.district = '';
    render();
    setTimeout(() => {
      const saved = getDB().saved[session.email] ?? [];
      document.querySelectorAll('.xcard').forEach((card, i) => { /* keep grid; simple filter visual */ });
      const list = operators.filter(o => saved.includes(o.id));
      document.getElementById('xgrid').innerHTML = list.length ? list.map(o => {
        const catColor = { Food: '#8B2332', Nature: '#2e6b46', Culture: '#9c4f63', Family: '#3a5a8a' }[o.category];
        return `<div class="xcard"><div class="ph"><span class="cat" style="color:${catColor}">${o.category}</span></div><div class="body"><h3>${o.name}</h3><div class="loc">${o.location}</div><div class="desc">${o.description}</div><div class="foot"><span class="price">${o.price_display}</span><button class="btn btn-dark btn-sm" data-act="detail" data-id="${o.id}">View</button></div></div></div>`;
      }).join('') : '<p style="color:var(--mut);grid-column:1/-1">Nothing saved yet.</p>';
      bindActions(document.getElementById('xgrid'));
    }, 50);
  },
};
window.App = App;

accountBtn();
route();
setInterval(() => { V.pushFeedItem(); const f = document.getElementById('homeFeed'); if (f) V.renderFeed(f); }, 8000);
