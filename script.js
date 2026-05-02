/* Estora — estate agency platform
   Single-page app — sales, lettings, buyers, diary, auto-matching, activity reviews.
   Persists to localStorage.
*/

// ---------- Storage ----------
const STORAGE_KEY = 'estora-estate-platform-v1';

const defaultState = () => ({
  properties: [],
  buyers: [],
  appointments: [],
  activity: [],   // {id, propertyId, kind, when, note}
  reviews: [],    // {id, propertyId, dueDate, status, note, createdAt}
  matchHistory: [], // {id, propertyId, buyerId, when, score}
  settings: {
    activityThresholds: { sales: 8, rent: 6 }, // min interactions/2-weeks
    reviewIntervalDays: 28,
  }
});

const Store = {
  state: null,
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      this.state = raw ? JSON.parse(raw) : defaultState();
      // backfill if older shape
      const def = defaultState();
      for (const k of Object.keys(def)) if (!(k in this.state)) this.state[k] = def[k];
      if (!this.state.settings) this.state.settings = def.settings;
    } catch (e) {
      this.state = defaultState();
    }
  },
  save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
  },
  reset() {
    this.state = defaultState();
    this.save();
  }
};

// ---------- Utilities ----------
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const fmtMoney = (n, currency='£') => {
  if (n == null || isNaN(n)) return '—';
  return currency + Number(n).toLocaleString('en-GB');
};
const fmtDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' });
};
const fmtDateTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('en-GB', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
};
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);
const todayISO = () => new Date().toISOString();
const inputDateValue = (iso) => iso ? new Date(iso).toISOString().slice(0,10) : '';
const inputDateTimeValue = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2,'0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const escape = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const PROPERTY_TYPES = ['Detached','Semi-detached','Terraced','End-terrace','Bungalow','Apartment','Maisonette','Studio','Cottage','New build','Land','Commercial'];
const BUYER_POSITIONS = ['Cash buyer','First time buyer','Mortgage approved','Mortgage applied','Property to sell - on market','Property to sell - sold STC','Investor','Tenant looking'];
const APPT_TYPES = ['Viewing','Valuation','Take-on','Property review','Second viewing','Final inspection'];
const STATUS_LABELS = { 'live':'Live','sold':'Sold','for-rent':'For Rent','let':'Let','draft':'Draft','sstc':'Sold STC','withdrawn':'Withdrawn' };

// ---------- Toast ----------
function toast(msg, kind='') {
  const el = document.getElementById('toast');
  el.className = 'toast ' + kind;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add('hidden'), 3200);
}

// ---------- Modal ----------
const Modal = {
  open(title, html) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = html;
    document.getElementById('modal').classList.remove('hidden');
  },
  close() {
    document.getElementById('modal').classList.add('hidden');
    document.getElementById('modal-body').innerHTML = '';
  }
};

// ---------- Router ----------
const Router = {
  current: { view: 'dashboard', params: {} },
  go(view, params={}) {
    this.current = { view, params };
    document.querySelectorAll('.nav-item').forEach(b => {
      b.classList.toggle('active',
        b.dataset.view === view && (b.dataset.status || '') === (params.status || '')
      );
    });
    Views[view]?.(params);
    document.getElementById('view-root').scrollTop = 0;
  }
};

// ---------- Matching engine ----------
function matchScore(property, buyer) {
  if (!property || !buyer) return 0;
  // Only match live sales -> sales buyers; for-rent -> tenant buyers
  const isRent = property.status === 'for-rent';
  const isSale = property.status === 'live';
  if (!isRent && !isSale) return 0;
  const wantTenant = (buyer.position || '').toLowerCase().includes('tenant');
  if (isRent && !wantTenant) return 0;
  if (isSale && wantTenant) return 0;

  const c = buyer.criteria || {};
  let score = 0; let max = 0;

  // Bedrooms
  max += 25;
  if (c.minBeds == null || property.bedrooms >= c.minBeds) score += 25;
  if (c.maxBeds != null && property.bedrooms > c.maxBeds) score -= 25;

  // Property type
  max += 20;
  if (!c.propertyTypes || c.propertyTypes.length === 0) score += 12;
  else if (c.propertyTypes.includes(property.type)) score += 20;

  // Location (postcode area or town)
  max += 25;
  const locs = (c.locations || []).map(s => s.toLowerCase());
  const propLoc = `${property.town || ''} ${property.postcode || ''}`.toLowerCase();
  if (locs.length === 0) score += 12;
  else if (locs.some(l => l && propLoc.includes(l))) score += 25;

  // Budget
  max += 30;
  const price = property.price || 0;
  if (c.minBudget == null && c.maxBudget == null) score += 15;
  else {
    const okMin = c.minBudget == null || price >= c.minBudget * 0.9;
    const okMax = c.maxBudget == null || price <= c.maxBudget * 1.05;
    if (okMin && okMax) score += 30;
    else if (okMin || okMax) score += 10;
  }

  return Math.max(0, Math.round((score / max) * 100));
}

function matchesForProperty(property, threshold=60) {
  return Store.state.buyers
    .map(b => ({ buyer: b, score: matchScore(property, b) }))
    .filter(m => m.score >= threshold)
    .sort((a,b) => b.score - a.score);
}
function matchesForBuyer(buyer, threshold=60) {
  return Store.state.properties
    .filter(p => p.status === 'live' || p.status === 'for-rent')
    .map(p => ({ property: p, score: matchScore(p, buyer) }))
    .filter(m => m.score >= threshold)
    .sort((a,b) => b.score - a.score);
}

function autoSendMatches(property) {
  const matches = matchesForProperty(property, 65);
  let sent = 0;
  for (const m of matches) {
    const already = Store.state.matchHistory.some(h => h.propertyId === property.id && h.buyerId === m.buyer.id);
    if (already) continue;
    Store.state.matchHistory.push({
      id: uid(), propertyId: property.id, buyerId: m.buyer.id,
      when: todayISO(), score: m.score
    });
    Store.state.activity.push({
      id: uid(), propertyId: property.id,
      kind: 'auto-match',
      when: todayISO(),
      note: `Sent to ${m.buyer.fullName} (${m.score}% match)`
    });
    sent++;
  }
  Store.save();
  return sent;
}

// ---------- Activity / review logic ----------
const ACTIVITY_WINDOW_DAYS = 14;

function recentActivity(propertyId, days=ACTIVITY_WINDOW_DAYS) {
  const cutoff = Date.now() - days*86400000;
  return Store.state.activity.filter(a => a.propertyId === propertyId && new Date(a.when).getTime() >= cutoff);
}
function activityScore(p) {
  // weighted: enquiry/offer 3, viewing 4, web-view 1, auto-match 1
  const items = recentActivity(p.id);
  let score = 0;
  for (const a of items) {
    score += { 'web-view':1,'auto-match':1,'enquiry':3,'viewing':4,'offer':5,'note':1 }[a.kind] || 1;
  }
  return score;
}
function expectedActivity(p) {
  // Expectation declines as price increases above bracket median.
  // Base: 12 (sales), 9 (rent). Penalise high-priced or stale listings less.
  const isRent = p.status === 'for-rent';
  let base = isRent ? 9 : 12;
  const bracket = priceBracket(p);
  base += bracket.adjust;
  return Math.max(3, base);
}
function priceBracket(p) {
  const v = p.price || 0;
  if (p.status === 'for-rent') {
    if (v < 1000) return { label:'Under £1k pcm', adjust: 2 };
    if (v < 2000) return { label:'£1k–£2k pcm', adjust: 0 };
    if (v < 3500) return { label:'£2k–£3.5k pcm', adjust: -2 };
    return { label:'£3.5k+ pcm', adjust: -3 };
  } else {
    if (v < 250000) return { label:'Under £250k', adjust: 2 };
    if (v < 500000) return { label:'£250k–£500k', adjust: 0 };
    if (v < 1000000) return { label:'£500k–£1m', adjust: -2 };
    return { label:'£1m+', adjust: -4 };
  }
}
function dueForReview(p) {
  if (p.status !== 'live' && p.status !== 'for-rent') return false;
  const created = new Date(p.listedAt || p.createdAt).getTime();
  const ageDays = (Date.now() - created) / 86400000;
  if (ageDays < 10) return false;
  const score = activityScore(p);
  const expected = expectedActivity(p);
  // due if recent activity < 60% expected OR last review > settings interval
  const lastReview = Store.state.reviews
    .filter(r => r.propertyId === p.id)
    .map(r => new Date(r.createdAt || r.dueDate).getTime())
    .sort((a,b)=>b-a)[0];
  const interval = Store.state.settings.reviewIntervalDays || 28;
  const intervalDue = !lastReview || ((Date.now() - lastReview)/86400000) >= interval;
  return score < expected * 0.6 || intervalDue && score < expected;
}

function ensureReviewsForOverdue() {
  // Auto-create review records for stale listings
  for (const p of Store.state.properties) {
    if (!dueForReview(p)) continue;
    const open = Store.state.reviews.find(r => r.propertyId === p.id && r.status === 'open');
    if (open) continue;
    Store.state.reviews.push({
      id: uid(),
      propertyId: p.id,
      createdAt: todayISO(),
      dueDate: new Date(Date.now() + 3*86400000).toISOString(),
      status: 'open',
      note: `Auto-flagged: activity ${activityScore(p)} vs expected ${expectedActivity(p)} (${priceBracket(p).label})`
    });
  }
  Store.save();
}

// ---------- Views ----------
const Views = {};

// Dashboard
Views.dashboard = function() {
  ensureReviewsForOverdue();
  const s = Store.state;
  const live = s.properties.filter(p => p.status === 'live').length;
  const forRent = s.properties.filter(p => p.status === 'for-rent').length;
  const sold = s.properties.filter(p => p.status === 'sold').length;
  const let_ = s.properties.filter(p => p.status === 'let').length;
  const buyers = s.buyers.length;
  const upcoming = s.appointments
    .filter(a => new Date(a.when).getTime() >= Date.now() - 86400000)
    .sort((a,b) => new Date(a.when) - new Date(b.when))
    .slice(0, 6);
  const openReviews = s.reviews.filter(r => r.status === 'open');
  const recentMatches = s.matchHistory.slice(-8).reverse();

  document.getElementById('view-root').innerHTML = `
    <div class="page-head">
      <div>
        <h1>Dashboard</h1>
        <div class="page-sub">Overview of your portfolio, diary and buyer activity.</div>
      </div>
    </div>

    <div class="grid grid-4" style="margin-bottom:14px">
      <div class="card kpi"><div class="kpi-label">Live for sale</div><div class="kpi-value">${live}</div><span class="pill pill-live">Sales</span></div>
      <div class="card kpi"><div class="kpi-label">For rent</div><div class="kpi-value">${forRent}</div><span class="pill pill-rent">Lettings</span></div>
      <div class="card kpi"><div class="kpi-label">Registered buyers</div><div class="kpi-value">${buyers}</div><span class="kpi-sub">${s.matchHistory.length} matches sent</span></div>
      <div class="card kpi"><div class="kpi-label">Open property reviews</div><div class="kpi-value">${openReviews.length}</div>${openReviews.length ? `<span class="pill pill-warn">Needs action</span>` : `<span class="pill pill-good">All on track</span>`}</div>
    </div>

    <div class="grid grid-2">
      <div class="card">
        <div class="spaced"><h3>Upcoming diary</h3><button class="btn btn-sm" id="goto-diary">Open diary →</button></div>
        ${upcoming.length === 0 ? `<div class="muted">No appointments scheduled.</div>` :
          `<div class="list">${upcoming.map(a => apptListRow(a)).join('')}</div>`}
      </div>

      <div class="card">
        <div class="spaced"><h3>Property reviews due</h3><button class="btn btn-sm" id="goto-reviews">View all →</button></div>
        ${openReviews.length === 0 ? `<div class="muted">All listings are tracking ahead of expected activity.</div>` :
          `<div class="list">${openReviews.slice(0,5).map(r => reviewListRow(r)).join('')}</div>`}
      </div>

      <div class="card">
        <div class="spaced"><h3>Sales pipeline</h3></div>
        <div class="list">
          <div class="list-item"><div class="grow">Live for sale</div><div><span class="pill pill-live">${live}</span></div></div>
          <div class="list-item"><div class="grow">Sold STC</div><div><span class="pill pill-mute">${s.properties.filter(p=>p.status==='sstc').length}</span></div></div>
          <div class="list-item"><div class="grow">Completed (sold)</div><div><span class="pill pill-sold">${sold}</span></div></div>
          <div class="list-item"><div class="grow">Withdrawn</div><div><span class="pill pill-mute">${s.properties.filter(p=>p.status==='withdrawn').length}</span></div></div>
        </div>
      </div>

      <div class="card">
        <div class="spaced"><h3>Lettings pipeline</h3></div>
        <div class="list">
          <div class="list-item"><div class="grow">For rent</div><div><span class="pill pill-rent">${forRent}</span></div></div>
          <div class="list-item"><div class="grow">Let</div><div><span class="pill pill-let">${let_}</span></div></div>
          <div class="list-item"><div class="grow">Tenant applicants</div><div><span class="pill pill-mute">${s.buyers.filter(b => (b.position||'').toLowerCase().includes('tenant')).length}</span></div></div>
        </div>
      </div>

      <div class="card" style="grid-column:1/-1">
        <div class="spaced"><h3>Recent auto-matches sent</h3></div>
        ${recentMatches.length === 0 ? `<div class="muted">No matches sent yet. Add properties or register buyers to start matching.</div>` :
          `<table class="tbl"><thead><tr><th>When</th><th>Property</th><th>Buyer</th><th class="right">Score</th></tr></thead><tbody>${
            recentMatches.map(m => {
              const p = s.properties.find(x => x.id === m.propertyId);
              const b = s.buyers.find(x => x.id === m.buyerId);
              if (!p || !b) return '';
              return `<tr data-property="${p.id}"><td>${fmtDateTime(m.when)}</td><td>${escape(p.address)}</td><td>${escape(b.fullName)}</td><td class="right"><span class="pill pill-good">${m.score}%</span></td></tr>`;
            }).join('')
          }</tbody></table>`
        }
      </div>
    </div>
  `;

  document.getElementById('goto-diary')?.addEventListener('click', () => Router.go('diary'));
  document.getElementById('goto-reviews')?.addEventListener('click', () => Router.go('reviews'));
  document.querySelectorAll('[data-property]').forEach(tr => {
    tr.addEventListener('click', () => Router.go('propertyDetail', { id: tr.dataset.property }));
  });
};

function apptListRow(a) {
  const p = a.propertyId ? Store.state.properties.find(x => x.id === a.propertyId) : null;
  const b = a.buyerId ? Store.state.buyers.find(x => x.id === a.buyerId) : null;
  const cls = a.type.toLowerCase().replace(/\s+/g,'');
  const tag = cls.includes('viewing') ? 'pill-good' :
              cls.includes('valuation') ? 'pill-warn' :
              cls.includes('takeon') ? 'pill-let' :
              cls.includes('review') ? 'pill-bad' : 'pill-mute';
  return `<div class="list-item" data-appt="${a.id}" style="cursor:pointer">
    <div class="grow">
      <div><span class="pill ${tag}">${escape(a.type)}</span> ${escape((p && p.address) || a.location || '')}</div>
      <div class="meta">${fmtDateTime(a.when)} ${b ? '· ' + escape(b.fullName) : ''}</div>
    </div>
  </div>`;
}
function reviewListRow(r) {
  const p = Store.state.properties.find(x => x.id === r.propertyId);
  if (!p) return '';
  return `<div class="list-item" data-property="${p.id}" style="cursor:pointer">
    <div class="grow">
      <div>${escape(p.address)}</div>
      <div class="meta">${escape(r.note || '')}</div>
    </div>
    <div><span class="pill pill-warn">Due ${fmtDate(r.dueDate)}</span></div>
  </div>`;
}

// Properties list
Views.properties = function(params) {
  const status = params.status || 'live';
  const all = Store.state.properties.filter(p => p.status === status);
  const labelMap = { 'live':'Live for sale','sold':'Sold','for-rent':'For Rent','let':'Let' };
  document.getElementById('view-root').innerHTML = `
    <div class="page-head">
      <div>
        <h1>${labelMap[status] || 'Properties'}</h1>
        <div class="page-sub">${all.length} propert${all.length===1?'y':'ies'} in this list.</div>
      </div>
      <div><button class="btn btn-primary" id="add-property">+ Add property</button></div>
    </div>

    ${all.length === 0 ?
      `<div class="card empty"><h3>No properties yet</h3><div>Add a property to start tracking activity and matching to buyers.</div></div>` :
      `<div class="prop-grid">${all.map(propertyCard).join('')}</div>`}
  `;
  document.getElementById('add-property').addEventListener('click', () => openPropertyForm());
  document.querySelectorAll('[data-property]').forEach(el => {
    el.addEventListener('click', () => Router.go('propertyDetail', { id: el.dataset.property }));
  });
};

function propertyCard(p) {
  const isRent = p.status === 'for-rent' || p.status === 'let';
  const price = isRent ? `${fmtMoney(p.price)} pcm` : fmtMoney(p.price);
  const pillCls = p.status === 'live' ? 'pill-live' : p.status === 'sold' ? 'pill-sold' : p.status === 'for-rent' ? 'pill-rent' : 'pill-let';
  const score = activityScore(p);
  const expected = expectedActivity(p);
  const due = dueForReview(p);
  return `<div class="prop-card" data-property="${p.id}">
    <div class="prop-thumb" style="background:linear-gradient(135deg,#2c3552,#3f4a6b);">
      <span class="pill ${pillCls}">${STATUS_LABELS[p.status] || p.status}</span>
      <div class="price">${price}</div>
    </div>
    <div class="prop-meta">
      <div class="prop-addr">${escape(p.address)}</div>
      <div class="muted" style="font-size:12px">${escape(p.town || '')} ${escape(p.postcode || '')}</div>
      <div class="prop-feats">
        <span>${p.bedrooms || 0} bed</span>
        <span>${p.bathrooms || 0} bath</span>
        <span>${escape(p.type || '')}</span>
      </div>
      <div class="prop-stats">
        <span>Activity: ${score}/${expected}</span>
        <span>${due ? '<span class="pill pill-warn">Review due</span>' : `<span class="pill pill-good">On track</span>`}</span>
      </div>
    </div>
  </div>`;
}

// Property detail
Views.propertyDetail = function({ id }) {
  const p = Store.state.properties.find(x => x.id === id);
  if (!p) { Router.go('properties', { status:'live' }); return; }
  const matches = matchesForProperty(p, 50);
  const activity = Store.state.activity
    .filter(a => a.propertyId === p.id)
    .sort((a,b) => new Date(b.when) - new Date(a.when));
  const appts = Store.state.appointments.filter(a => a.propertyId === p.id).sort((a,b)=>new Date(b.when)-new Date(a.when));
  const isRent = p.status === 'for-rent' || p.status === 'let';
  const price = isRent ? `${fmtMoney(p.price)} pcm` : fmtMoney(p.price);
  const score = activityScore(p);
  const expected = expectedActivity(p);
  const pct = Math.min(100, Math.round((score/expected)*100));
  const barCls = score < expected*0.6 ? 'bad' : score < expected ? 'warn' : 'good';

  document.getElementById('view-root').innerHTML = `
    <div class="page-head">
      <div>
        <a href="#" id="back-link" class="muted">← Back</a>
        <h1>${escape(p.address)}</h1>
        <div class="page-sub">${escape(p.town || '')} ${escape(p.postcode || '')} · <span class="pill pill-${p.status==='live'?'live':p.status==='sold'?'sold':p.status==='for-rent'?'rent':'let'}">${STATUS_LABELS[p.status]}</span></div>
      </div>
      <div style="display:flex;gap:8px">
        <button class="btn" id="edit-prop">Edit</button>
        <button class="btn" id="log-activity">+ Log activity</button>
        <button class="btn btn-primary" id="book-appt">Book appointment</button>
      </div>
    </div>

    <div class="detail">
      <div>
        <div class="card">
          <div class="grid grid-3" style="margin-bottom:8px">
            <div><div class="kpi-label">Price</div><div class="kpi-value">${price}</div></div>
            <div><div class="kpi-label">Bedrooms / Baths</div><div class="kpi-value">${p.bedrooms||0} / ${p.bathrooms||0}</div></div>
            <div><div class="kpi-label">Type</div><div class="kpi-value" style="font-size:18px">${escape(p.type||'—')}</div></div>
          </div>
          <hr>
          <div class="kv">
            <dt>Listed</dt><dd>${fmtDate(p.listedAt || p.createdAt)} (${daysBetween(p.listedAt || p.createdAt, todayISO())} days ago)</dd>
            <dt>Vendor</dt><dd>${escape(p.vendorName || '—')} ${p.vendorPhone? '· '+escape(p.vendorPhone):''}</dd>
            <dt>Tenure</dt><dd>${escape(p.tenure || '—')}</dd>
            <dt>EPC</dt><dd>${escape(p.epc || '—')}</dd>
            <dt>Description</dt><dd>${escape(p.description || '—')}</dd>
          </div>
        </div>

        <div class="card" style="margin-top:14px">
          <div class="spaced">
            <h3>Activity (last ${ACTIVITY_WINDOW_DAYS} days)</h3>
            <div class="muted">${score} / ${expected} expected · ${priceBracket(p).label}</div>
          </div>
          <div class="bar ${barCls}"><span style="width:${pct}%"></span></div>
          <div class="activity" style="margin-top:12px">
            ${activity.length === 0 ? '<div class="muted">No activity logged yet.</div>' :
              activity.slice(0,20).map(a => `
                <div class="activity-row">
                  <div class="when">${fmtDateTime(a.when)}</div>
                  <div class="grow"><strong>${escape(a.kind)}</strong> — ${escape(a.note || '')}</div>
                </div>`).join('')
            }
          </div>
        </div>

        <div class="card" style="margin-top:14px">
          <div class="spaced">
            <h3>Appointments</h3>
            <button class="btn btn-sm" id="book-appt-2">+ New</button>
          </div>
          ${appts.length === 0 ? '<div class="muted">No appointments booked.</div>' :
            `<div class="list">${appts.map(a => apptListRow(a)).join('')}</div>`}
        </div>
      </div>

      <aside>
        <div class="card">
          <div class="spaced"><h3>Matched buyers</h3><button class="btn btn-sm" id="resend-matches">Send to all</button></div>
          ${matches.length === 0 ? '<div class="muted">No matching buyers yet.</div>' :
            matches.slice(0,8).map(m => `
              <div class="match-row" style="margin-bottom:6px;cursor:pointer" data-buyer="${m.buyer.id}">
                <div class="grow">
                  <div>${escape(m.buyer.fullName)}</div>
                  <div class="muted" style="font-size:12px">${escape(m.buyer.position||'')} · ${fmtMoney((m.buyer.criteria||{}).maxBudget)}</div>
                </div>
                <div class="score">${m.score}%</div>
              </div>`).join('')
          }
        </div>

        <div class="card" style="margin-top:14px">
          <h3>Quick actions</h3>
          <div class="form-actions" style="justify-content:flex-start;flex-wrap:wrap">
            <button class="btn btn-sm" data-quick="web-view">+ Web view</button>
            <button class="btn btn-sm" data-quick="enquiry">+ Enquiry</button>
            <button class="btn btn-sm" data-quick="offer">+ Offer</button>
            <button class="btn btn-sm" data-quick="note">+ Note</button>
          </div>
        </div>

        <div class="card" style="margin-top:14px">
          <h3>Status</h3>
          <select id="status-select" style="width:100%">
            ${['live','sstc','sold','withdrawn','for-rent','let','draft'].map(s =>
              `<option value="${s}" ${p.status===s?'selected':''}>${STATUS_LABELS[s]}</option>`).join('')}
          </select>
        </div>
      </aside>
    </div>
  `;

  document.getElementById('back-link').addEventListener('click', e => { e.preventDefault(); history.back?.(); Router.go('properties', { status: p.status }); });
  document.getElementById('edit-prop').addEventListener('click', () => openPropertyForm(p));
  document.getElementById('log-activity').addEventListener('click', () => openActivityForm(p));
  document.getElementById('book-appt').addEventListener('click', () => openAppointmentForm({ propertyId: p.id }));
  document.getElementById('book-appt-2')?.addEventListener('click', () => openAppointmentForm({ propertyId: p.id }));
  document.getElementById('resend-matches').addEventListener('click', () => {
    const n = autoSendMatches(p);
    toast(n ? `Sent property to ${n} new buyer${n>1?'s':''}.` : 'No new matches to send.', 'good');
    Router.go('propertyDetail', { id: p.id });
  });
  document.querySelectorAll('[data-buyer]').forEach(el => el.addEventListener('click', () => Router.go('buyerDetail', { id: el.dataset.buyer })));
  document.querySelectorAll('[data-quick]').forEach(el => el.addEventListener('click', () => {
    Store.state.activity.push({ id: uid(), propertyId: p.id, kind: el.dataset.quick, when: todayISO(), note: 'Logged from property page' });
    Store.save(); toast('Activity logged.', 'good');
    Router.go('propertyDetail', { id: p.id });
  }));
  document.querySelectorAll('[data-appt]').forEach(el => el.addEventListener('click', () => {
    const a = Store.state.appointments.find(x => x.id === el.dataset.appt);
    if (a) openAppointmentForm(a);
  }));
  document.getElementById('status-select').addEventListener('change', e => {
    p.status = e.target.value;
    if (p.status === 'sold') p.soldAt = todayISO();
    if (p.status === 'let') p.letAt = todayISO();
    Store.save(); toast('Status updated.', 'good'); Router.go('propertyDetail', { id: p.id });
  });
};

// Buyers list
Views.buyers = function() {
  const buyers = Store.state.buyers.slice().sort((a,b)=> a.fullName.localeCompare(b.fullName));
  document.getElementById('view-root').innerHTML = `
    <div class="page-head">
      <div>
        <h1>Registered buyers</h1>
        <div class="page-sub">${buyers.length} contact${buyers.length===1?'':'s'} on file. Properties auto-send when a new listing matches their criteria.</div>
      </div>
      <div><button class="btn btn-primary" id="add-buyer">+ Register buyer</button></div>
    </div>
    ${buyers.length === 0 ?
      `<div class="card empty"><h3>No buyers yet</h3><div>Register a buyer to start automated matching.</div></div>` :
      `<div class="card" style="padding:0;overflow:hidden">
         <table class="tbl">
           <thead><tr><th>Name</th><th>Position</th><th>Budget</th><th>Looking for</th><th>Locations</th><th class="right">Matches</th></tr></thead>
           <tbody>
             ${buyers.map(b => {
               const ms = matchesForBuyer(b, 60).length;
               const c = b.criteria || {};
               return `<tr data-buyer="${b.id}">
                 <td><strong>${escape(b.fullName)}</strong><div class="muted" style="font-size:12px">${escape(b.email||'')}${b.mobile?' · '+escape(b.mobile):''}</div></td>
                 <td>${escape(b.position||'—')}</td>
                 <td>${fmtMoney(c.minBudget)} – ${fmtMoney(c.maxBudget)}</td>
                 <td>${(c.propertyTypes||[]).map(t => `<span class="tag">${escape(t)}</span>`).join('') || '<span class="muted">Any</span>'} <span class="muted">${c.minBeds?`· ${c.minBeds}+ bed`:''}</span></td>
                 <td>${(c.locations||[]).map(l => `<span class="tag">${escape(l)}</span>`).join('') || '<span class="muted">Any</span>'}</td>
                 <td class="right"><span class="pill ${ms? 'pill-good':'pill-mute'}">${ms}</span></td>
               </tr>`;
             }).join('')}
           </tbody>
         </table>
       </div>`}
  `;
  document.getElementById('add-buyer').addEventListener('click', () => openBuyerForm());
  document.querySelectorAll('[data-buyer]').forEach(el => el.addEventListener('click', () => Router.go('buyerDetail', { id: el.dataset.buyer })));
};

// Buyer detail
Views.buyerDetail = function({ id }) {
  const b = Store.state.buyers.find(x => x.id === id);
  if (!b) { Router.go('buyers'); return; }
  const matches = matchesForBuyer(b, 50);
  const c = b.criteria || {};
  const docs = b.documents || [];
  const sentTo = Store.state.matchHistory.filter(m => m.buyerId === b.id);

  document.getElementById('view-root').innerHTML = `
    <div class="page-head">
      <div>
        <a href="#" id="back-link" class="muted">← Back</a>
        <h1>${escape(b.fullName)}</h1>
        <div class="page-sub">${escape(b.position||'—')} · Registered ${fmtDate(b.createdAt)}</div>
      </div>
      <div style="display:flex;gap:8px">
        <button class="btn" id="edit-buyer">Edit</button>
        <button class="btn" id="book-appt">Book viewing</button>
        <button class="btn btn-primary" id="send-matches">Send latest matches</button>
      </div>
    </div>

    <div class="detail">
      <div>
        <div class="card">
          <h3>Personal details</h3>
          <div class="kv">
            <dt>Full name</dt><dd>${escape(b.fullName)}</dd>
            <dt>Mobile</dt><dd>${escape(b.mobile||'—')}</dd>
            <dt>Email</dt><dd>${escape(b.email||'—')}</dd>
            <dt>Address</dt><dd>${escape(b.address||'—')}</dd>
            <dt>Position</dt><dd>${escape(b.position||'—')}</dd>
            <dt>Budget</dt><dd>${fmtMoney(c.minBudget)} – ${fmtMoney(c.maxBudget)}</dd>
            <dt>Bedrooms</dt><dd>${c.minBeds||0}${c.maxBeds?`–${c.maxBeds}`:'+'} bed</dd>
            <dt>Property types</dt><dd>${(c.propertyTypes||[]).map(t=>`<span class="tag">${escape(t)}</span>`).join('') || '<span class="muted">Any</span>'}</dd>
            <dt>Locations</dt><dd>${(c.locations||[]).map(t=>`<span class="tag">${escape(t)}</span>`).join('') || '<span class="muted">Any</span>'}</dd>
            <dt>Notes</dt><dd>${escape(b.notes||'—')}</dd>
          </div>
        </div>

        <div class="card" style="margin-top:14px">
          <div class="spaced"><h3>Documents</h3><div class="doc-up"><input type="file" id="doc-file" multiple><button class="btn btn-sm" id="doc-upload">Upload</button></div></div>
          <div class="help" style="margin-bottom:8px">Upload ID, mortgage offer, proof of funds and other purchase documents. Files are stored in the browser only — for production use, wire up to your backend.</div>
          ${docs.length === 0 ? '<div class="muted">No documents on file.</div>' :
            `<div class="doc-list">${docs.map((d,i)=>`
              <div class="doc-row">
                <div class="name"><a href="${d.dataUrl}" download="${escape(d.name)}">${escape(d.name)}</a></div>
                <div class="meta">${escape(d.category||'Other')} · ${(d.size/1024).toFixed(1)} KB · ${fmtDate(d.uploadedAt)}</div>
                <button class="btn btn-sm" data-del-doc="${i}">Remove</button>
              </div>`).join('')}
            </div>`}
        </div>
      </div>

      <aside>
        <div class="card">
          <h3>Matched live properties</h3>
          ${matches.length === 0 ? '<div class="muted">No live matches right now.</div>' :
            matches.slice(0,10).map(m => `
              <div class="match-row" style="margin-bottom:6px;cursor:pointer" data-property="${m.property.id}">
                <div class="grow">
                  <div>${escape(m.property.address)}</div>
                  <div class="muted" style="font-size:12px">${m.property.bedrooms} bed ${escape(m.property.type)} · ${fmtMoney(m.property.price)}${m.property.status==='for-rent'?' pcm':''}</div>
                </div>
                <div class="score">${m.score}%</div>
              </div>`).join('')
          }
        </div>

        <div class="card" style="margin-top:14px">
          <h3>Properties sent to this buyer</h3>
          ${sentTo.length === 0 ? '<div class="muted">None yet.</div>' :
            `<div class="list">${sentTo.slice().reverse().slice(0,12).map(m => {
              const p = Store.state.properties.find(x => x.id === m.propertyId);
              return p ? `<div class="list-item" data-property="${p.id}" style="cursor:pointer"><div class="grow">${escape(p.address)}<div class="meta">${fmtDateTime(m.when)}</div></div><span class="pill pill-good">${m.score}%</span></div>` : '';
            }).join('')}</div>`}
        </div>
      </aside>
    </div>
  `;

  document.getElementById('back-link').addEventListener('click', e => { e.preventDefault(); Router.go('buyers'); });
  document.getElementById('edit-buyer').addEventListener('click', () => openBuyerForm(b));
  document.getElementById('book-appt').addEventListener('click', () => openAppointmentForm({ buyerId: b.id, type: 'Viewing' }));
  document.getElementById('send-matches').addEventListener('click', () => {
    let count = 0;
    for (const m of matches) {
      const exists = Store.state.matchHistory.some(h => h.propertyId === m.property.id && h.buyerId === b.id);
      if (exists) continue;
      Store.state.matchHistory.push({ id: uid(), propertyId: m.property.id, buyerId: b.id, when: todayISO(), score: m.score });
      Store.state.activity.push({ id: uid(), propertyId: m.property.id, kind: 'auto-match', when: todayISO(), note: `Sent to ${b.fullName} (${m.score}% match)` });
      count++;
    }
    Store.save();
    toast(count ? `Sent ${count} new propert${count>1?'ies':'y'} to ${b.fullName}.` : 'No new matches.', 'good');
    Router.go('buyerDetail', { id: b.id });
  });
  document.getElementById('doc-upload').addEventListener('click', async () => {
    const inp = document.getElementById('doc-file');
    if (!inp.files || inp.files.length === 0) return;
    for (const f of inp.files) {
      const dataUrl = await readFileAsDataURL(f);
      b.documents = b.documents || [];
      const cat = guessDocCategory(f.name);
      b.documents.push({ name: f.name, size: f.size, type: f.type, dataUrl, category: cat, uploadedAt: todayISO() });
    }
    Store.save(); toast(`Uploaded ${inp.files.length} document(s).`, 'good');
    Router.go('buyerDetail', { id: b.id });
  });
  document.querySelectorAll('[data-del-doc]').forEach(btn => btn.addEventListener('click', e => {
    e.stopPropagation();
    const i = +btn.dataset.delDoc;
    b.documents.splice(i,1); Store.save(); Router.go('buyerDetail', { id: b.id });
  }));
  document.querySelectorAll('[data-property]').forEach(el => el.addEventListener('click', () => Router.go('propertyDetail', { id: el.dataset.property })));
};

function readFileAsDataURL(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}
function guessDocCategory(name) {
  const n = name.toLowerCase();
  if (n.includes('passport') || n.includes('drive') || n.includes('id')) return 'ID';
  if (n.includes('mortgage') || n.includes('aip') || n.includes('dip')) return 'Mortgage';
  if (n.includes('proof') || n.includes('fund') || n.includes('bank')) return 'Proof of funds';
  if (n.includes('memo') || n.includes('contract')) return 'Contract';
  if (n.includes('utility') || n.includes('bill')) return 'Proof of address';
  return 'Other';
}

// Diary view (calendar)
Views.diary = function(params) {
  const today = new Date();
  const cur = params.month != null ? new Date(params.year, params.month, 1) : new Date(today.getFullYear(), today.getMonth(), 1);
  const monthName = cur.toLocaleDateString('en-GB', { month:'long', year:'numeric' });
  const firstDow = (cur.getDay() + 6) % 7; // Monday-first
  const daysInMonth = new Date(cur.getFullYear(), cur.getMonth()+1, 0).getDate();

  const apptsByDay = {};
  for (const a of Store.state.appointments) {
    const d = new Date(a.when);
    if (d.getFullYear() === cur.getFullYear() && d.getMonth() === cur.getMonth()) {
      const day = d.getDate();
      (apptsByDay[day] = apptsByDay[day] || []).push(a);
    }
  }

  let cells = '';
  for (let i=0;i<firstDow;i++) cells += `<div class="cal-cell muted"></div>`;
  for (let day=1; day<=daysInMonth; day++) {
    const dateObj = new Date(cur.getFullYear(), cur.getMonth(), day);
    const isToday = dateObj.toDateString() === today.toDateString();
    const evts = (apptsByDay[day] || []).sort((a,b)=>new Date(a.when)-new Date(b.when));
    cells += `<div class="cal-cell ${isToday?'today':''}" data-date="${dateObj.toISOString()}">
      <div class="cal-num">${day}</div>
      ${evts.slice(0,3).map(a => {
        const cls = (a.type||'').toLowerCase().replace(/\s+/g,'').includes('viewing') ? 'viewing' :
                    (a.type||'').toLowerCase().includes('valuation') ? 'valuation' :
                    (a.type||'').toLowerCase().includes('take') ? 'takeon' :
                    (a.type||'').toLowerCase().includes('review') ? 'review' : '';
        return `<div class="cal-evt ${cls}" data-appt="${a.id}">${new Date(a.when).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})} ${escape(a.type)}</div>`;
      }).join('')}
      ${evts.length>3?`<div class="muted" style="font-size:11px">+${evts.length-3} more</div>`:''}
    </div>`;
  }

  const upcoming = Store.state.appointments
    .filter(a => new Date(a.when).getTime() >= Date.now() - 86400000)
    .sort((a,b)=>new Date(a.when)-new Date(b.when))
    .slice(0,12);

  document.getElementById('view-root').innerHTML = `
    <div class="page-head">
      <div>
        <h1>Diary</h1>
        <div class="page-sub">All appointments — viewings, valuations, take-ons and reviews.</div>
      </div>
      <div><button class="btn btn-primary" id="new-appt">+ Book appointment</button></div>
    </div>

    <div class="diary-head">
      <div class="row">
        <button class="btn btn-sm" id="prev-month">←</button>
        <div style="padding:6px 10px"><strong>${monthName}</strong></div>
        <button class="btn btn-sm" id="next-month">→</button>
        <button class="btn btn-sm" id="today-btn">Today</button>
      </div>
      <div class="filters" style="margin:0">
        <span class="chip"><span class="dot" style="background:var(--good)"></span> Viewing</span>
        <span class="chip"><span class="dot" style="background:var(--warn)"></span> Valuation</span>
        <span class="chip"><span class="dot" style="background:var(--let)"></span> Take-on</span>
        <span class="chip"><span class="dot" style="background:var(--bad)"></span> Review</span>
      </div>
    </div>

    <div class="calendar">
      ${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>`<div class="cal-h">${d}</div>`).join('')}
      ${cells}
    </div>

    <div class="card" style="margin-top:16px">
      <h3>Upcoming</h3>
      ${upcoming.length === 0 ? '<div class="muted">No upcoming appointments.</div>' :
        `<div class="list">${upcoming.map(apptListRow).join('')}</div>`}
    </div>
  `;

  document.getElementById('new-appt').addEventListener('click', () => openAppointmentForm({}));
  document.getElementById('prev-month').addEventListener('click', () => Router.go('diary', { year: cur.getFullYear(), month: cur.getMonth()-1 }));
  document.getElementById('next-month').addEventListener('click', () => Router.go('diary', { year: cur.getFullYear(), month: cur.getMonth()+1 }));
  document.getElementById('today-btn').addEventListener('click', () => Router.go('diary'));
  document.querySelectorAll('[data-date]').forEach(el => el.addEventListener('click', e => {
    if (e.target.closest('[data-appt]')) return;
    const iso = el.dataset.date;
    openAppointmentForm({ when: new Date(iso).toISOString() });
  }));
  document.querySelectorAll('[data-appt]').forEach(el => el.addEventListener('click', e => {
    e.stopPropagation();
    const a = Store.state.appointments.find(x => x.id === el.dataset.appt);
    if (a) openAppointmentForm(a);
  }));
};

// Appointments list
Views.appointments = function() {
  const appts = Store.state.appointments.slice().sort((a,b)=>new Date(b.when)-new Date(a.when));
  document.getElementById('view-root').innerHTML = `
    <div class="page-head">
      <div><h1>Appointments</h1><div class="page-sub">${appts.length} appointment${appts.length===1?'':'s'} in total.</div></div>
      <div><button class="btn btn-primary" id="new-appt">+ Book appointment</button></div>
    </div>
    ${appts.length === 0 ? '<div class="card empty"><h3>No appointments yet</h3></div>' :
      `<div class="card" style="padding:0;overflow:hidden">
        <table class="tbl">
          <thead><tr><th>When</th><th>Type</th><th>Property</th><th>Buyer / Vendor</th><th>Status</th></tr></thead>
          <tbody>
            ${appts.map(a => {
              const p = a.propertyId && Store.state.properties.find(x=>x.id===a.propertyId);
              const b = a.buyerId && Store.state.buyers.find(x=>x.id===a.buyerId);
              return `<tr data-appt="${a.id}">
                <td>${fmtDateTime(a.when)}</td>
                <td>${escape(a.type)}</td>
                <td>${p ? escape(p.address) : escape(a.location||'—')}</td>
                <td>${b ? escape(b.fullName) : escape(a.contactName||'—')}</td>
                <td><span class="pill ${a.status==='completed'?'pill-good':a.status==='cancelled'?'pill-bad':'pill-mute'}">${escape(a.status||'scheduled')}</span></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
       </div>`}
  `;
  document.getElementById('new-appt').addEventListener('click', () => openAppointmentForm({}));
  document.querySelectorAll('[data-appt]').forEach(el => el.addEventListener('click', () => {
    const a = Store.state.appointments.find(x => x.id === el.dataset.appt);
    if (a) openAppointmentForm(a);
  }));
};

// Reviews view
Views.reviews = function() {
  ensureReviewsForOverdue();
  const open = Store.state.reviews.filter(r => r.status === 'open');
  const closed = Store.state.reviews.filter(r => r.status !== 'open');
  document.getElementById('view-root').innerHTML = `
    <div class="page-head">
      <div>
        <h1>Property reviews</h1>
        <div class="page-sub">Auto-flagged when activity falls below the expected level for the price bracket and location.</div>
      </div>
    </div>

    <div class="card">
      <h3>Open (${open.length})</h3>
      ${open.length === 0 ? '<div class="muted">All listings are tracking ahead of expected activity.</div>' :
        `<div class="list">${open.map(r => {
          const p = Store.state.properties.find(x=>x.id===r.propertyId);
          if (!p) return '';
          const score = activityScore(p);
          const expected = expectedActivity(p);
          return `<div class="list-item">
            <div class="grow">
              <strong>${escape(p.address)}</strong>
              <div class="meta">${escape(r.note||'')}</div>
              <div class="meta">Activity ${score} / ${expected} expected · ${priceBracket(p).label}</div>
            </div>
            <button class="btn btn-sm" data-book-rev="${p.id}">Book review meeting</button>
            <button class="btn btn-sm" data-close-rev="${r.id}">Mark resolved</button>
            <button class="btn btn-sm" data-open-prop="${p.id}">Open</button>
          </div>`;
        }).join('')}</div>`}
    </div>

    <div class="card" style="margin-top:14px">
      <h3>Closed</h3>
      ${closed.length === 0 ? '<div class="muted">None.</div>' :
        `<div class="list">${closed.slice(-20).reverse().map(r => {
          const p = Store.state.properties.find(x=>x.id===r.propertyId);
          if (!p) return '';
          return `<div class="list-item"><div class="grow">${escape(p.address)}<div class="meta">${escape(r.note||'')}</div></div><span class="pill pill-good">${escape(r.status)}</span></div>`;
        }).join('')}</div>`}
    </div>
  `;

  document.querySelectorAll('[data-close-rev]').forEach(b => b.addEventListener('click', e => {
    const r = Store.state.reviews.find(x=>x.id===b.dataset.closeRev);
    if (r) { r.status = 'resolved'; r.resolvedAt = todayISO(); Store.save(); toast('Review resolved.', 'good'); Router.go('reviews'); }
  }));
  document.querySelectorAll('[data-open-prop]').forEach(b => b.addEventListener('click', () => Router.go('propertyDetail', { id: b.dataset.openProp })));
  document.querySelectorAll('[data-book-rev]').forEach(b => b.addEventListener('click', () => openAppointmentForm({ propertyId: b.dataset.bookRev, type: 'Property review' })));
};

// Search results
Views.search = function({ q }) {
  const term = (q || '').toLowerCase();
  const props = Store.state.properties.filter(p => `${p.address} ${p.town||''} ${p.postcode||''} ${p.type||''}`.toLowerCase().includes(term));
  const buyers = Store.state.buyers.filter(b => `${b.fullName} ${b.email||''} ${b.mobile||''} ${(b.criteria?.locations||[]).join(' ')}`.toLowerCase().includes(term));
  document.getElementById('view-root').innerHTML = `
    <div class="page-head"><div><h1>Search</h1><div class="page-sub">Results for “${escape(q)}”</div></div></div>
    <div class="card"><h3>Properties (${props.length})</h3>${props.length===0?'<div class="muted">No matches.</div>':`<div class="prop-grid">${props.map(propertyCard).join('')}</div>`}</div>
    <div class="card" style="margin-top:14px"><h3>Buyers (${buyers.length})</h3>
      ${buyers.length===0?'<div class="muted">No matches.</div>':
        `<div class="list">${buyers.map(b=>`<div class="list-item" data-buyer="${b.id}" style="cursor:pointer"><div class="grow"><strong>${escape(b.fullName)}</strong><div class="meta">${escape(b.email||'')}${b.mobile?' · '+escape(b.mobile):''}</div></div><span class="pill pill-mute">${escape(b.position||'')}</span></div>`).join('')}</div>`}
    </div>
  `;
  document.querySelectorAll('[data-property]').forEach(el => el.addEventListener('click', () => Router.go('propertyDetail', { id: el.dataset.property })));
  document.querySelectorAll('[data-buyer]').forEach(el => el.addEventListener('click', () => Router.go('buyerDetail', { id: el.dataset.buyer })));
};

// ---------- Forms ----------
function openPropertyForm(existing) {
  const p = existing || { id: null, status: 'live', createdAt: todayISO(), listedAt: todayISO() };
  Modal.open(existing ? 'Edit property' : 'Add new property', `
    <form id="prop-form" class="form">
      <div class="form-grid-2">
        <div class="form-row"><label>Address</label><input name="address" required value="${escape(p.address||'')}"></div>
        <div class="form-row"><label>Town / City</label><input name="town" value="${escape(p.town||'')}"></div>
      </div>
      <div class="form-grid-3">
        <div class="form-row"><label>Postcode</label><input name="postcode" value="${escape(p.postcode||'')}"></div>
        <div class="form-row"><label>Status</label><select name="status">${['live','sstc','sold','withdrawn','for-rent','let','draft'].map(s=>`<option value="${s}" ${p.status===s?'selected':''}>${STATUS_LABELS[s]}</option>`).join('')}</select></div>
        <div class="form-row"><label>Listed on</label><input type="date" name="listedAt" value="${inputDateValue(p.listedAt)}"></div>
      </div>
      <div class="form-grid-3">
        <div class="form-row"><label>Property type</label><select name="type">${PROPERTY_TYPES.map(t=>`<option ${p.type===t?'selected':''}>${t}</option>`).join('')}</select></div>
        <div class="form-row"><label>Bedrooms</label><input type="number" min="0" name="bedrooms" value="${p.bedrooms||0}"></div>
        <div class="form-row"><label>Bathrooms</label><input type="number" min="0" name="bathrooms" value="${p.bathrooms||0}"></div>
      </div>
      <div class="form-grid-3">
        <div class="form-row"><label>Price (£) ${p.status==='for-rent'||p.status==='let'?'(pcm)':''}</label><input type="number" min="0" name="price" value="${p.price||''}"></div>
        <div class="form-row"><label>Tenure</label><select name="tenure"><option></option>${['Freehold','Leasehold','Share of freehold','Commonhold','N/A'].map(t=>`<option ${p.tenure===t?'selected':''}>${t}</option>`).join('')}</select></div>
        <div class="form-row"><label>EPC rating</label><select name="epc"><option></option>${['A','B','C','D','E','F','G'].map(t=>`<option ${p.epc===t?'selected':''}>${t}</option>`).join('')}</select></div>
      </div>
      <div class="form-grid-2">
        <div class="form-row"><label>Vendor / Landlord name</label><input name="vendorName" value="${escape(p.vendorName||'')}"></div>
        <div class="form-row"><label>Vendor phone</label><input name="vendorPhone" value="${escape(p.vendorPhone||'')}"></div>
      </div>
      <div class="form-row"><label>Description</label><textarea name="description">${escape(p.description||'')}</textarea></div>
      <div class="form-actions">
        ${existing ? `<button type="button" class="btn danger" id="delete-prop">Delete</button>` : ''}
        <button type="button" class="btn" id="cancel-prop">Cancel</button>
        <button type="submit" class="btn btn-primary">${existing?'Save':'Add property'}</button>
      </div>
    </form>
  `);

  document.getElementById('cancel-prop').addEventListener('click', Modal.close);
  if (existing) document.getElementById('delete-prop').addEventListener('click', () => {
    if (!confirm('Delete this property? This cannot be undone.')) return;
    Store.state.properties = Store.state.properties.filter(x => x.id !== p.id);
    Store.state.activity = Store.state.activity.filter(x => x.propertyId !== p.id);
    Store.state.appointments = Store.state.appointments.filter(x => x.propertyId !== p.id);
    Store.state.matchHistory = Store.state.matchHistory.filter(x => x.propertyId !== p.id);
    Store.state.reviews = Store.state.reviews.filter(x => x.propertyId !== p.id);
    Store.save(); Modal.close(); Router.go('properties', { status:'live' }); toast('Property deleted.', 'warn');
  });

  document.getElementById('prop-form').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const isNew = !p.id;
    const data = {
      id: p.id || uid(),
      address: f.get('address').trim(),
      town: f.get('town').trim(),
      postcode: f.get('postcode').trim().toUpperCase(),
      status: f.get('status'),
      type: f.get('type'),
      bedrooms: +f.get('bedrooms') || 0,
      bathrooms: +f.get('bathrooms') || 0,
      price: +f.get('price') || 0,
      tenure: f.get('tenure'),
      epc: f.get('epc'),
      vendorName: f.get('vendorName').trim(),
      vendorPhone: f.get('vendorPhone').trim(),
      description: f.get('description').trim(),
      listedAt: f.get('listedAt') ? new Date(f.get('listedAt')).toISOString() : (p.listedAt || todayISO()),
      createdAt: p.createdAt || todayISO(),
    };
    if (isNew) Store.state.properties.push(data);
    else Object.assign(Store.state.properties.find(x=>x.id===p.id), data);
    Store.save();
    let sentMsg = '';
    if ((data.status === 'live' || data.status === 'for-rent')) {
      const n = autoSendMatches(data);
      if (n) sentMsg = ` Sent to ${n} matched buyer${n>1?'s':''}.`;
    }
    Modal.close();
    toast((isNew?'Property added.':'Property saved.') + sentMsg, 'good');
    Router.go('propertyDetail', { id: data.id });
  });
}

function openBuyerForm(existing) {
  const b = existing || { id: null, createdAt: todayISO(), criteria: {} };
  const c = b.criteria || {};
  Modal.open(existing?'Edit buyer':'Register buyer', `
    <form id="buyer-form" class="form">
      <div class="form-grid-2">
        <div class="form-row"><label>Full name</label><input name="fullName" required value="${escape(b.fullName||'')}"></div>
        <div class="form-row"><label>Mobile</label><input name="mobile" required value="${escape(b.mobile||'')}"></div>
      </div>
      <div class="form-grid-2">
        <div class="form-row"><label>Email</label><input type="email" name="email" required value="${escape(b.email||'')}"></div>
        <div class="form-row"><label>Address</label><input name="address" value="${escape(b.address||'')}"></div>
      </div>
      <div class="form-grid-2">
        <div class="form-row"><label>Buying position</label><select name="position">${BUYER_POSITIONS.map(p=>`<option ${b.position===p?'selected':''}>${p}</option>`).join('')}</select></div>
        <div class="form-row"><label>Notes</label><input name="notes" value="${escape(b.notes||'')}"></div>
      </div>

      <div class="section-title">Buying criteria</div>
      <div class="form-grid-3">
        <div class="form-row"><label>Min budget (£)</label><input type="number" name="minBudget" value="${c.minBudget||''}"></div>
        <div class="form-row"><label>Max budget (£)</label><input type="number" name="maxBudget" value="${c.maxBudget||''}"></div>
        <div class="form-row"><label>Min bedrooms</label><input type="number" min="0" name="minBeds" value="${c.minBeds||''}"></div>
      </div>
      <div class="form-grid-2">
        <div class="form-row"><label>Property types (comma separated, leave blank for any)</label>
          <input name="propertyTypes" value="${escape((c.propertyTypes||[]).join(', '))}" placeholder="e.g. Detached, Semi-detached, Bungalow"></div>
        <div class="form-row"><label>Locations / postcodes (comma separated)</label>
          <input name="locations" value="${escape((c.locations||[]).join(', '))}" placeholder="e.g. SW18, Wimbledon, Putney"></div>
      </div>

      <div class="form-actions">
        ${existing ? `<button type="button" class="btn danger" id="delete-buyer">Delete</button>` : ''}
        <button type="button" class="btn" id="cancel-buyer">Cancel</button>
        <button type="submit" class="btn btn-primary">${existing?'Save':'Register'}</button>
      </div>
    </form>
  `);

  document.getElementById('cancel-buyer').addEventListener('click', Modal.close);
  if (existing) document.getElementById('delete-buyer').addEventListener('click', () => {
    if (!confirm('Delete this buyer and all their documents?')) return;
    Store.state.buyers = Store.state.buyers.filter(x=>x.id!==b.id);
    Store.state.appointments = Store.state.appointments.filter(x=>x.buyerId!==b.id);
    Store.state.matchHistory = Store.state.matchHistory.filter(x=>x.buyerId!==b.id);
    Store.save(); Modal.close(); Router.go('buyers'); toast('Buyer deleted.', 'warn');
  });

  document.getElementById('buyer-form').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const isNew = !b.id;
    const data = {
      id: b.id || uid(),
      fullName: f.get('fullName').trim(),
      mobile: f.get('mobile').trim(),
      email: f.get('email').trim(),
      address: f.get('address').trim(),
      position: f.get('position'),
      notes: f.get('notes').trim(),
      criteria: {
        minBudget: f.get('minBudget') ? +f.get('minBudget') : null,
        maxBudget: f.get('maxBudget') ? +f.get('maxBudget') : null,
        minBeds: f.get('minBeds') ? +f.get('minBeds') : null,
        propertyTypes: f.get('propertyTypes').split(',').map(s=>s.trim()).filter(Boolean),
        locations: f.get('locations').split(',').map(s=>s.trim()).filter(Boolean),
      },
      documents: b.documents || [],
      createdAt: b.createdAt || todayISO(),
    };
    if (isNew) Store.state.buyers.push(data);
    else Object.assign(Store.state.buyers.find(x=>x.id===b.id), data);
    Store.save();

    // immediate match send to new buyer
    let sent = 0;
    if (isNew) {
      const ms = matchesForBuyer(data, 65);
      for (const m of ms) {
        Store.state.matchHistory.push({ id: uid(), propertyId: m.property.id, buyerId: data.id, when: todayISO(), score: m.score });
        Store.state.activity.push({ id: uid(), propertyId: m.property.id, kind: 'auto-match', when: todayISO(), note: `Sent to ${data.fullName} on registration (${m.score}% match)` });
        sent++;
      }
      Store.save();
    }
    Modal.close();
    toast(isNew ? `Buyer registered.${sent?` Sent ${sent} matching properties.`:''}` : 'Buyer saved.', 'good');
    Router.go('buyerDetail', { id: data.id });
  });
}

function openAppointmentForm(existing) {
  const a = existing && existing.id ? existing : { id: null, type: existing?.type || 'Viewing', when: existing?.when || new Date(Date.now()+86400000).toISOString(), status:'scheduled', propertyId: existing?.propertyId || '', buyerId: existing?.buyerId || '' };
  Modal.open(existing && existing.id?'Edit appointment':'Book appointment', `
    <form id="appt-form" class="form">
      <div class="form-grid-2">
        <div class="form-row"><label>Type</label><select name="type">${APPT_TYPES.map(t=>`<option ${a.type===t?'selected':''}>${t}</option>`).join('')}</select></div>
        <div class="form-row"><label>When</label><input type="datetime-local" name="when" required value="${inputDateTimeValue(a.when)}"></div>
      </div>
      <div class="form-grid-2">
        <div class="form-row"><label>Property</label>
          <select name="propertyId"><option value="">— Select property —</option>
            ${Store.state.properties.map(p=>`<option value="${p.id}" ${a.propertyId===p.id?'selected':''}>${escape(p.address)} (${STATUS_LABELS[p.status]||p.status})</option>`).join('')}
          </select></div>
        <div class="form-row"><label>Buyer / Contact</label>
          <select name="buyerId"><option value="">— Select buyer —</option>
            ${Store.state.buyers.map(b=>`<option value="${b.id}" ${a.buyerId===b.id?'selected':''}>${escape(b.fullName)}</option>`).join('')}
          </select></div>
      </div>
      <div class="form-grid-2">
        <div class="form-row"><label>Location (if no property)</label><input name="location" value="${escape(a.location||'')}"></div>
        <div class="form-row"><label>Contact name (if no buyer)</label><input name="contactName" value="${escape(a.contactName||'')}"></div>
      </div>
      <div class="form-row"><label>Notes</label><textarea name="notes">${escape(a.notes||'')}</textarea></div>
      <div class="form-grid-2">
        <div class="form-row"><label>Status</label>
          <select name="status">${['scheduled','completed','cancelled','no-show'].map(s=>`<option ${a.status===s?'selected':''}>${s}</option>`).join('')}</select></div>
        <div class="form-row"><label>Duration (mins)</label><input type="number" name="duration" value="${a.duration||30}"></div>
      </div>
      <div class="form-actions">
        ${existing && existing.id ? `<button type="button" class="btn danger" id="delete-appt">Delete</button>` : ''}
        <button type="button" class="btn" id="cancel-appt">Cancel</button>
        <button type="submit" class="btn btn-primary">${existing && existing.id?'Save':'Book'}</button>
      </div>
    </form>
  `);

  document.getElementById('cancel-appt').addEventListener('click', Modal.close);
  if (existing && existing.id) document.getElementById('delete-appt').addEventListener('click', () => {
    Store.state.appointments = Store.state.appointments.filter(x => x.id !== a.id);
    Store.save(); Modal.close(); toast('Appointment deleted.', 'warn'); Router.go(Router.current.view, Router.current.params);
  });

  document.getElementById('appt-form').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const data = {
      id: a.id || uid(),
      type: f.get('type'),
      when: new Date(f.get('when')).toISOString(),
      propertyId: f.get('propertyId') || null,
      buyerId: f.get('buyerId') || null,
      location: f.get('location').trim(),
      contactName: f.get('contactName').trim(),
      notes: f.get('notes').trim(),
      status: f.get('status'),
      duration: +f.get('duration') || 30,
    };
    if (a.id) Object.assign(Store.state.appointments.find(x=>x.id===a.id), data);
    else Store.state.appointments.push(data);

    // log activity if a viewing for a property
    if (data.propertyId && (data.type === 'Viewing' || data.type === 'Second viewing')) {
      Store.state.activity.push({
        id: uid(), propertyId: data.propertyId, kind: 'viewing', when: data.when,
        note: `${data.type} booked${data.buyerId?` with ${Store.state.buyers.find(b=>b.id===data.buyerId)?.fullName||''}`:''}`
      });
    }
    Store.save(); Modal.close(); toast('Appointment saved.', 'good');
    Router.go(Router.current.view, Router.current.params);
  });
}

function openActivityForm(p) {
  Modal.open(`Log activity — ${p.address}`, `
    <form id="act-form" class="form">
      <div class="form-grid-2">
        <div class="form-row"><label>Type</label><select name="kind">
          <option value="web-view">Web view</option>
          <option value="enquiry">Enquiry</option>
          <option value="viewing">Viewing</option>
          <option value="offer">Offer</option>
          <option value="note">Note</option>
        </select></div>
        <div class="form-row"><label>When</label><input type="datetime-local" name="when" value="${inputDateTimeValue(todayISO())}"></div>
      </div>
      <div class="form-row"><label>Note</label><textarea name="note"></textarea></div>
      <div class="form-actions">
        <button type="button" class="btn" id="cancel-act">Cancel</button>
        <button type="submit" class="btn btn-primary">Log</button>
      </div>
    </form>
  `);
  document.getElementById('cancel-act').addEventListener('click', Modal.close);
  document.getElementById('act-form').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    Store.state.activity.push({
      id: uid(), propertyId: p.id, kind: f.get('kind'),
      when: new Date(f.get('when')).toISOString(), note: f.get('note').trim()
    });
    Store.save(); Modal.close(); toast('Activity logged.', 'good');
    Router.go('propertyDetail', { id: p.id });
  });
}

// ---------- Demo data ----------
function seedDemo() {
  if (!confirm('Replace current data with demo data?')) return;
  const now = Date.now();
  const day = 86400000;
  Store.state = defaultState();
  const props = [
    { address:'14 Linden Avenue', town:'Wimbledon', postcode:'SW19 7QR', status:'live', type:'Semi-detached', bedrooms:4, bathrooms:2, price:875000, tenure:'Freehold', epc:'C', vendorName:'Mr & Mrs Hughes', vendorPhone:'07700 900111', description:'Bright four-bed family home with south-facing garden, close to the village.', listedAt: new Date(now - 28*day).toISOString() },
    { address:'Flat 3, 22 Riverside Court', town:'Putney', postcode:'SW15 1LB', status:'live', type:'Apartment', bedrooms:2, bathrooms:2, price:599950, tenure:'Leasehold', epc:'B', vendorName:'Ms K Patel', vendorPhone:'07700 900222', description:'Modern riverside apartment with concierge and gym.', listedAt: new Date(now - 4*day).toISOString() },
    { address:'7 Old Kent Cottages', town:'Greenwich', postcode:'SE10 8DT', status:'live', type:'Cottage', bedrooms:3, bathrooms:1, price:725000, tenure:'Freehold', epc:'D', vendorName:'Estate of M. Brown', vendorPhone:'020 7946 0001', description:'Period cottage with original features, set back from the road.', listedAt: new Date(now - 65*day).toISOString() },
    { address:'29 The Grove', town:'Wimbledon', postcode:'SW19 4DR', status:'sold', type:'Detached', bedrooms:5, bathrooms:3, price:1450000, tenure:'Freehold', epc:'C', vendorName:'Mr P Larsson', listedAt: new Date(now - 95*day).toISOString(), soldAt: new Date(now - 12*day).toISOString() },
    { address:'12 Mill Lane', town:'Putney', postcode:'SW15 4AS', status:'sold', type:'Terraced', bedrooms:3, bathrooms:2, price:820000, tenure:'Freehold', epc:'D', vendorName:'Ms J Doyle', listedAt: new Date(now - 110*day).toISOString(), soldAt: new Date(now - 30*day).toISOString() },
    { address:'Flat 6, 18 High Street', town:'Wimbledon', postcode:'SW19 5BA', status:'for-rent', type:'Apartment', bedrooms:1, bathrooms:1, price:1850, tenure:'Leasehold', epc:'B', vendorName:'Mrs L Chen (LL)', vendorPhone:'07700 900333', description:'One-bed central Wimbledon flat, available unfurnished.', listedAt: new Date(now - 16*day).toISOString() },
    { address:'8 Park Road', town:'Putney', postcode:'SW15 6AG', status:'for-rent', type:'Maisonette', bedrooms:2, bathrooms:1, price:2350, tenure:'Leasehold', epc:'C', vendorName:'Putney Lettings Ltd', vendorPhone:'020 7946 0123', description:'Two-bed maisonette over two floors with private patio.', listedAt: new Date(now - 35*day).toISOString() },
    { address:'4 Maple Close', town:'Greenwich', postcode:'SE10 9LB', status:'let', type:'Terraced', bedrooms:3, bathrooms:1, price:2700, tenure:'Freehold', epc:'D', listedAt: new Date(now - 80*day).toISOString(), letAt: new Date(now - 5*day).toISOString() },
  ].map(p => ({ id: uid(), createdAt: p.listedAt, ...p }));
  Store.state.properties = props;

  const buyers = [
    { fullName:'Sarah Whitfield', mobile:'07700 900401', email:'sarah.w@example.com', address:'5 Kingsway, London W2 6BD', position:'Mortgage approved', notes:'Looking to move before September.', criteria:{ minBudget:600000, maxBudget:900000, minBeds:3, propertyTypes:['Semi-detached','Detached','Terraced'], locations:['Wimbledon','SW19','Putney'] } },
    { fullName:'David Patel', mobile:'07700 900402', email:'d.patel@example.com', address:'12 Cromwell Rd, SW7 4DT', position:'Cash buyer', notes:'Investor, prefers turnkey condition.', criteria:{ minBudget:400000, maxBudget:700000, minBeds:1, propertyTypes:['Apartment','Maisonette'], locations:['Putney','Greenwich','SE10','SW15'] } },
    { fullName:'Emma & Joe Larkin', mobile:'07700 900403', email:'larkin.family@example.com', address:'6 Larch Avenue, SW18 5RN', position:'Property to sell - sold STC', notes:'First time movers — needs garden and good schools.', criteria:{ minBudget:700000, maxBudget:950000, minBeds:4, propertyTypes:['Semi-detached','Detached'], locations:['Wimbledon','SW19'] } },
    { fullName:'Anita Roe', mobile:'07700 900404', email:'anita.roe@example.com', address:'18 Putney Hill, SW15 6BX', position:'Tenant looking', notes:'Prefers unfurnished, ASAP.', criteria:{ minBudget:1500, maxBudget:2200, minBeds:1, propertyTypes:['Apartment','Maisonette'], locations:['Wimbledon','Putney','SW19','SW15'] } },
    { fullName:'Michael O’Donnell', mobile:'07700 900405', email:'m.odonnell@example.com', address:'42 Heath Road, SE10 8RB', position:'First time buyer', notes:'Mortgage agreed in principle £450k.', criteria:{ minBudget:350000, maxBudget:475000, minBeds:2, propertyTypes:['Apartment','Maisonette','Terraced'], locations:['Greenwich','SE10'] } },
  ].map(b => ({ id: uid(), createdAt: new Date(now - 40*day + Math.random()*30*day).toISOString(), documents:[], ...b }));
  Store.state.buyers = buyers;

  // Generate match history & activity for live/for-rent properties
  for (const p of props) {
    if (p.status === 'live' || p.status === 'for-rent') {
      autoSendMatches(p);
      // simulate web views & enquiries
      const baseEvents = p.address.includes('Old Kent') ? 1 : (p.address.includes('Riverside') ? 9 : 5);
      for (let i=0;i<baseEvents;i++) {
        const offset = Math.random() * 14 * day;
        Store.state.activity.push({
          id: uid(), propertyId: p.id,
          kind: Math.random()<0.7 ? 'web-view' : (Math.random()<0.6?'enquiry':'viewing'),
          when: new Date(now - offset).toISOString(),
          note: 'Imported from portal feed (demo)'
        });
      }
    }
  }

  // Sample appointments
  const today = new Date(); today.setHours(0,0,0,0);
  const sched = (offsetDays, hour, mins, type, propIdx, buyerIdx) => ({
    id: uid(), type, when: new Date(today.getTime() + offsetDays*day + hour*3600000 + mins*60000).toISOString(),
    propertyId: propIdx != null ? props[propIdx].id : null,
    buyerId: buyerIdx != null ? buyers[buyerIdx].id : null,
    status: offsetDays < 0 ? 'completed' : 'scheduled', duration: 30, location:'', contactName:'', notes:''
  });
  Store.state.appointments = [
    sched(0, 10, 0, 'Viewing', 0, 0),
    sched(0, 14, 30, 'Valuation', null, null),
    sched(1, 11, 0, 'Viewing', 1, 1),
    sched(2, 16, 0, 'Take-on', 2, null),
    sched(3, 9, 30, 'Viewing', 5, 3),
    sched(-2, 10, 0, 'Viewing', 0, 2),
    sched(7, 13, 0, 'Property review', 2, null),
  ];

  ensureReviewsForOverdue();
  Store.save();
  toast('Demo data loaded.', 'good');
  Router.go('dashboard');
}

// ---------- Init ----------
function init() {
  Store.load();

  // Sidebar nav
  document.querySelectorAll('.nav-item').forEach(b => {
    b.addEventListener('click', () => {
      Router.go(b.dataset.view, b.dataset.status ? { status: b.dataset.status } : {});
    });
  });

  // Top bar buttons
  document.getElementById('quick-add-property').addEventListener('click', () => openPropertyForm());
  document.getElementById('quick-add-buyer').addEventListener('click', () => openBuyerForm());
  document.getElementById('quick-add-appointment').addEventListener('click', () => openAppointmentForm({}));

  // Search
  const search = document.getElementById('global-search');
  let st;
  search.addEventListener('input', () => {
    clearTimeout(st);
    st = setTimeout(() => {
      const q = search.value.trim();
      if (q.length === 0) Router.go('dashboard');
      else Router.go('search', { q });
    }, 250);
  });

  // Modal close
  document.getElementById('modal-close').addEventListener('click', Modal.close);
  document.getElementById('modal').addEventListener('click', e => { if (e.target.id==='modal') Modal.close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') Modal.close(); });

  // Footer actions
  document.getElementById('seed-btn').addEventListener('click', seedDemo);
  document.getElementById('reset-btn').addEventListener('click', () => {
    if (!confirm('Reset all data? This cannot be undone.')) return;
    Store.reset(); toast('All data cleared.', 'warn'); Router.go('dashboard');
  });

  // First-run welcome with demo offer
  if (Store.state.properties.length === 0 && Store.state.buyers.length === 0) {
    setTimeout(() => toast('Welcome — click “Load demo data” in the sidebar to explore the system.', ''), 400);
  }

  ensureReviewsForOverdue();
  Router.go('dashboard');
}

document.addEventListener('DOMContentLoaded', init);
