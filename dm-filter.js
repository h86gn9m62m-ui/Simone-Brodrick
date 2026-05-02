/* ==========================================================================
   DM Filter — Inbox triage for Instagram / social DMs
   Heuristic classifier: spam / collab / inquiry / personal + tone analysis
   ========================================================================== */

(() => {
  'use strict';

  /* -------------------- Keyword dictionaries -------------------- */

  const SPAM_KEYWORDS = [
    'crypto','bitcoin','btc','ethereum','forex','trading signals','invest with',
    'investment opportunity','passive income','make money fast','earn from home',
    'work from home opportunity','100% return','double your','guaranteed profit',
    'click here','click the link','dm me to','message me on whatsapp','whatsapp +',
    'telegram me','telegram @','contact me on telegram',
    'free followers','grow your account','gain followers','100k followers',
    'verified badge','blue tick','get verified','meta verification',
    'sponsorship offer','contract attached','payment proof',
    'congratulations you won','you have been selected','you are the lucky',
    'prize','lottery','airdrop','nft drop','mint live',
    'meta team','instagram team','copyright violation','copyright infringement',
    'your account will be','account suspended','verify your account',
    'urgent action required','action needed within',
    'cashapp','venmo me','send me $','western union','gift card',
    'hot single','sexy girl','onlyfans','only fans','of model','sugar daddy',
    'hello dear','hi dear','hi sweetie','my dear friend','greetings dear',
  ];

  const COLLAB_KEYWORDS = [
    'collab','collaborate','collaboration',
    'work together','partnership','partner with','partnering with',
    'feature you','feature your','featured on','featured in','feature in our',
    'gifted','gifting','pr package','pr send','press send','press release','media kit','rate card',
    'campaign','brand ambassador','ambassador program','brand partnership',
    'creative project','creative direction','editorial','lookbook',
    'shoot together','photoshoot with','styling','content creation',
    'sponsor','sponsored post','paid partnership','paid post','paid collaboration',
    'commission piece','design for our','tattoo for our','flash for',
    'agency','talent agency','representing artists','our roster','signed with',
    'magazine','editorial feature','interview you','feature interview',
    'pop-up','pop up event','guest spot','residency',
  ];

  // Tone signals
  const TONE_FRIENDLY = [
    'please','thank you','thanks','hi ','hello','hey ','lovely','beautiful',
    'gorgeous','admire','love your work','obsessed with your','your work is',
    'huge fan','really appreciate'
  ];
  const TONE_PUSHY = [
    '!!','!!!','urgent','asap','right now','immediately','last chance',
    'only today','expires today','limited time','don\'t miss','final call'
  ];
  const TONE_PROFESSIONAL = [
    'regards,','sincerely','best wishes','best regards','kind regards',
    'dear ','to whom it may concern','introduce myself','i am writing',
    'on behalf of','our company','at our studio','our team at'
  ];
  const TONE_CASUAL = [
    'lol','haha','omg','tbh','idk','lmao','xx','xoxo','heyy','hii'
  ];

  /* -------------------- Scoring -------------------- */

  function spamScore(m) {
    let s = 0;
    const reasons = [];
    const text = (m.text || '').toLowerCase();
    const username = (m.username || '').toLowerCase();

    // Profile signals
    if ((m.mutualFollowers || 0) === 0) {
      s += 2; reasons.push('No mutual followers');
    }
    if (typeof m.followers === 'number' && m.followers < 50) {
      s += 2; reasons.push(`Very low follower count (${m.followers})`);
    }
    if (m.following && m.followers && m.following > m.followers * 10 && m.following > 200) {
      s += 2; reasons.push('Follows >> followers (bot pattern)');
    }
    if (m.hasProfilePic === false) {
      s += 2; reasons.push('No profile picture');
    }
    if (!m.bio || m.bio.trim().length < 5) {
      s += 1; reasons.push('Empty or minimal bio');
    }
    if (typeof m.accountAgeDays === 'number' && m.accountAgeDays < 30) {
      s += 2; reasons.push(`Account is new (${m.accountAgeDays}d old)`);
    }
    if (/\d{4,}$/.test(username)) {
      s += 1; reasons.push('Username ends in many digits');
    }
    if (/^user_?\d+$/i.test(username) || /^[a-z]{2,5}\d{5,}$/.test(username)) {
      s += 2; reasons.push('Generic auto-generated username');
    }

    // Message content
    let kwHits = 0;
    const matchedKw = [];
    for (const k of SPAM_KEYWORDS) {
      if (text.includes(k)) { kwHits++; matchedKw.push(k); }
    }
    if (kwHits) {
      s += Math.min(kwHits * 2, 6);
      reasons.push(`Spam phrases: "${matchedKw.slice(0, 3).join('", "')}"${matchedKw.length > 3 ? ` +${matchedKw.length - 3} more` : ''}`);
    }

    const links = (text.match(/https?:\/\/\S+|bit\.ly|tinyurl|t\.co\/|linktr\.ee/gi) || []).length;
    if (links === 1) { s += 1; reasons.push('Contains a link'); }
    if (links >= 2) { s += 3; reasons.push(`Multiple links (${links})`); }

    let emojiCount = 0;
    try {
      emojiCount = (text.match(/\p{Extended_Pictographic}/gu) || []).length;
    } catch (_) { /* older browsers */ }
    if (emojiCount >= 6) { s += 1; reasons.push('Excessive emojis'); }

    if (text.length > 0 && text.length < 12 && links === 0) {
      s += 1; reasons.push('Suspiciously short opener');
    }
    if (/\bhello dear\b|\bhi dear\b|\bgreetings dear\b/i.test(text)) {
      s += 1; reasons.push('Generic mass-DM salutation');
    }

    return { score: s, reasons };
  }

  function collabScore(m) {
    let s = 0;
    const reasons = [];
    const text = (m.text || '').toLowerCase();
    const matched = [];
    for (const k of COLLAB_KEYWORDS) {
      if (text.includes(k)) { matched.push(k); }
    }
    if (matched.length) {
      s += matched.length * 2;
      reasons.push(`Collab phrases: "${matched.slice(0, 3).join('", "')}"${matched.length > 3 ? ` +${matched.length - 3} more` : ''}`);
    }
    if ((m.followers || 0) > 1000) {
      s += 1; reasons.push('Established follower base');
    }
    if (m.bio && /(brand|studio|agency|team|founder|director|manager|magazine|editor|stylist|pr )/i.test(m.bio)) {
      s += 2; reasons.push('Business / professional bio');
    }
    if (m.bio && /\.(com|co|uk|net|io)\b/i.test(m.bio)) {
      s += 1; reasons.push('Website in bio');
    }
    return { score: s, reasons };
  }

  function detectTone(text) {
    const t = (text || '').toLowerCase();
    const tones = [];
    if (TONE_FRIENDLY.some(k => t.includes(k))) tones.push('friendly');
    if (TONE_PROFESSIONAL.some(k => t.includes(k))) tones.push('professional');
    if (TONE_PUSHY.some(k => t.includes(k))) tones.push('pushy');
    if (TONE_CASUAL.some(k => t.includes(k))) tones.push('casual');
    if (!tones.length) tones.push('neutral');
    return tones;
  }

  function classify(m) {
    const spam = spamScore(m);
    const collab = collabScore(m);
    const tone = detectTone(m.text);

    let category;
    if (collab.score >= 4 && spam.score < 6) {
      category = 'collab';
    } else if (spam.score >= 5) {
      category = 'spam';
    } else if ((m.mutualFollowers || 0) > 0 && spam.score < 3 && collab.score < 3) {
      category = 'personal';
    } else {
      category = 'inquiry';
    }
    return { category, spam, collab, tone };
  }

  /* -------------------- State -------------------- */

  /** @type {Array<{id:string, msg:object, result:object, status:'pending'|'kept'|'deleted'}>} */
  let items = [];

  /* -------------------- Sample data -------------------- */

  const SAMPLE = [
    {
      id: '1', username: 'lina.studio', name: 'Lina · Studio Lumen',
      followers: 14200, following: 890, mutualFollowers: 4,
      hasProfilePic: true, accountAgeDays: 1240,
      bio: 'Creative director · Studio Lumen · london — lumen.studio',
      text: "Hi Simone — I run Studio Lumen, a small editorial brand in East London. We're putting together a Spring lookbook around hand-drawn marks and would love to discuss a paid collaboration with you. Could I send our media kit and rate offer over email?",
      timestamp: '2026-04-28T10:14:00Z'
    },
    {
      id: '2', username: 'crypto_wealth_8842', name: 'Daniel Investments',
      followers: 38, following: 4200, mutualFollowers: 0,
      hasProfilePic: false, accountAgeDays: 11,
      bio: 'DM me 💰💰',
      text: "Hello dear 💰💰 I want to introduce you to a passive income opportunity. 100% return in 7 days guaranteed!! Click the link in my bio and DM me on telegram @danwealth to start trading bitcoin today.",
      timestamp: '2026-04-29T03:02:00Z'
    },
    {
      id: '3', username: 'mae_robins', name: 'Mae R.',
      followers: 612, following: 540, mutualFollowers: 11,
      hasProfilePic: true, accountAgeDays: 2200,
      bio: 'plants, books, slow mornings',
      text: "Heyy Simone! Just booked my flight for May — so excited for the appointment! Question — should I moisturise the night before or leave the skin alone? xx",
      timestamp: '2026-04-30T18:40:00Z'
    },
    {
      id: '4', username: 'meta.support.review', name: 'Meta Support',
      followers: 4, following: 0, mutualFollowers: 0,
      hasProfilePic: false, accountAgeDays: 2,
      bio: '',
      text: "URGENT: Your account has been reported for copyright violation. Action required within 24 hours or your account will be suspended. Verify your account here: https://bit.ly/meta-verify-now",
      timestamp: '2026-05-01T07:11:00Z'
    },
    {
      id: '5', username: 'oat.and.olive', name: 'Oat & Olive Magazine',
      followers: 48000, following: 1100, mutualFollowers: 2,
      hasProfilePic: true, accountAgeDays: 1900,
      bio: 'Independent print magazine · Issue 12 out now · oatandolive.com',
      text: "Dear Simone, I'm the features editor at Oat & Olive Magazine. We'd love to interview you for our 'Quiet Craft' issue — a long-form piece on your fine line work. Could we set up a call next week?",
      timestamp: '2026-05-01T11:25:00Z'
    },
    {
      id: '6', username: 'user_993817264', name: '',
      followers: 2, following: 1800, mutualFollowers: 0,
      hasProfilePic: false, accountAgeDays: 5,
      bio: '',
      text: "hi",
      timestamp: '2026-05-01T14:02:00Z'
    },
    {
      id: '7', username: 'jordan.tattoos', name: 'Jordan Wells',
      followers: 9800, following: 410, mutualFollowers: 38,
      hasProfilePic: true, accountAgeDays: 2600,
      bio: 'Fine line · guest spots · Manchester',
      text: "Hi Simone! Would you be open to doing a guest spot at my studio in Manchester this summer? Happy to discuss dates and a flash collab if you're up for it.",
      timestamp: '2026-04-27T09:00:00Z'
    },
    {
      id: '8', username: 'free.followers.boost', name: 'Growth Hacks',
      followers: 120, following: 7400, mutualFollowers: 0,
      hasProfilePic: true, accountAgeDays: 60,
      bio: 'Get verified · 100k followers fast · DM',
      text: "🚀🚀🚀 Want a blue tick + 100k real followers this week? We can get you Meta verified guaranteed! Click here https://tinyurl.com/grow-fast and DM us 🔥🔥🔥🔥🔥🔥",
      timestamp: '2026-04-26T20:00:00Z'
    },
    {
      id: '9', username: 'theo.makes', name: 'Theo (client)',
      followers: 380, following: 290, mutualFollowers: 6,
      hasProfilePic: true, accountAgeDays: 1500,
      bio: 'illustrator',
      text: "Thank you so much for the consultation today — the sketch is beautiful, I love the placement idea. See you on the 14th!",
      timestamp: '2026-04-25T16:22:00Z'
    },
    {
      id: '10', username: 'wildflower.skincare', name: 'Wildflower Skincare',
      followers: 22000, following: 800, mutualFollowers: 0,
      hasProfilePic: true, accountAgeDays: 1100,
      bio: 'Botanical skincare · gifting + paid partnerships · wildflowerskin.co',
      text: "Hi! We're Wildflower — a small botanical skincare brand. We'd love to send you a gifted PR package with our new aftercare balm, and discuss a paid partnership post if you enjoy it. Could I get an address?",
      timestamp: '2026-04-24T13:44:00Z'
    }
  ];

  /* -------------------- Persistence -------------------- */

  const STORAGE_KEY = 'dm-filter:state:v1';

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (_) {}
  }
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (_) { return null; }
  }

  /* -------------------- Loading data -------------------- */

  function loadMessages(rawList) {
    items = rawList.map((m, i) => ({
      id: m.id || `m_${Date.now()}_${i}`,
      msg: m,
      result: classify(m),
      status: 'pending'
    }));
    saveState();
    render();
  }

  function parseImport(text) {
    text = text.trim();
    if (!text) throw new Error('No data provided.');
    // JSON array
    if (text.startsWith('[') || text.startsWith('{')) {
      const parsed = JSON.parse(text);
      const arr = Array.isArray(parsed) ? parsed : (parsed.messages || parsed.data || [parsed]);
      return arr;
    }
    // CSV (very forgiving — header row required)
    const lines = text.split(/\r?\n/).filter(Boolean);
    const header = lines.shift().split(',').map(h => h.trim());
    return lines.map(line => {
      const cells = splitCSV(line);
      const obj = {};
      header.forEach((h, i) => {
        let v = cells[i] !== undefined ? cells[i] : '';
        if (['followers','following','mutualFollowers','accountAgeDays'].includes(h)) {
          v = v === '' ? undefined : Number(v);
        } else if (h === 'hasProfilePic') {
          v = v === 'true' || v === '1';
        }
        obj[h] = v;
      });
      return obj;
    });
  }

  function splitCSV(line) {
    const out = []; let cur = ''; let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (inQuotes) {
        if (c === '"' && line[i+1] === '"') { cur += '"'; i++; }
        else if (c === '"') { inQuotes = false; }
        else { cur += c; }
      } else {
        if (c === ',') { out.push(cur); cur = ''; }
        else if (c === '"') { inQuotes = true; }
        else { cur += c; }
      }
    }
    out.push(cur);
    return out;
  }

  /* -------------------- Rendering -------------------- */

  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));

  function render() {
    renderStats();
    renderColumns();
  }

  function visibleItems() {
    const q = ($('#search')?.value || '').toLowerCase().trim();
    const toneFilter = $('#toneFilter')?.value || '';
    const showDeleted = $('#showDeleted')?.checked;
    return items.filter(it => {
      if (!showDeleted && it.status === 'deleted') return false;
      if (q) {
        const hay = `${it.msg.username || ''} ${it.msg.name || ''} ${it.msg.text || ''} ${it.msg.bio || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (toneFilter && !it.result.tone.includes(toneFilter)) return false;
      return true;
    });
  }

  function renderStats() {
    const counts = { spam: 0, collab: 0, inquiry: 0, personal: 0, deleted: 0, kept: 0, total: items.length };
    for (const it of items) {
      counts[it.result.category]++;
      if (it.status === 'deleted') counts.deleted++;
      if (it.status === 'kept') counts.kept++;
    }
    const el = $('#stats');
    if (!el) return;
    el.innerHTML = `
      <span class="stat"><strong>${counts.total}</strong> total</span>
      <span class="stat stat-spam"><strong>${counts.spam}</strong> spam</span>
      <span class="stat stat-collab"><strong>${counts.collab}</strong> collab</span>
      <span class="stat stat-inquiry"><strong>${counts.inquiry}</strong> inquiry</span>
      <span class="stat stat-personal"><strong>${counts.personal}</strong> personal</span>
      <span class="stat stat-muted"><strong>${counts.deleted}</strong> marked for deletion</span>
    `;
  }

  function renderColumns() {
    const cats = ['spam','collab','inquiry','personal'];
    const visible = visibleItems();
    const board = $('#board');
    if (!board) return;
    board.innerHTML = cats.map(cat => {
      const list = visible.filter(it => it.result.category === cat);
      return `
        <section class="col col-${cat}" data-cat="${cat}">
          <header class="col-head">
            <h2>${labelFor(cat)}</h2>
            <span class="col-count">${list.length}</span>
          </header>
          <div class="col-body">
            ${list.length ? list.map(renderCard).join('') : `<p class="col-empty">Nothing here.</p>`}
          </div>
        </section>
      `;
    }).join('');

    // Wire up card actions
    $$('.card').forEach(card => {
      const id = card.dataset.id;
      card.querySelector('.act-delete')?.addEventListener('click', () => setStatus(id, 'deleted'));
      card.querySelector('.act-keep')?.addEventListener('click', () => setStatus(id, 'kept'));
      card.querySelector('.act-restore')?.addEventListener('click', () => setStatus(id, 'pending'));
      card.querySelector('.card-toggle')?.addEventListener('click', () => {
        card.classList.toggle('expanded');
      });
      card.querySelector('.cat-select')?.addEventListener('change', (e) => {
        const it = items.find(i => i.id === id);
        if (!it) return;
        it.result.category = e.target.value;
        saveState();
        render();
      });
    });
  }

  function labelFor(cat) {
    return ({
      spam: 'Spam',
      collab: 'Collab / Work',
      inquiry: 'Inquiry',
      personal: 'Personal'
    })[cat] || cat;
  }

  function renderCard(it) {
    const m = it.msg;
    const r = it.result;
    const initials = ((m.name || m.username || '?').trim()[0] || '?').toUpperCase();
    const reasons = [...r.spam.reasons.map(x => ({ kind: 'spam', text: x })),
                     ...r.collab.reasons.map(x => ({ kind: 'collab', text: x }))];
    const statusClass = it.status === 'deleted' ? 'is-deleted'
                       : it.status === 'kept' ? 'is-kept' : '';
    return `
      <article class="card ${statusClass}" data-id="${it.id}">
        <header class="card-head">
          <div class="avatar">${escapeHtml(initials)}</div>
          <div class="card-id">
            <p class="card-name">${escapeHtml(m.name || m.username || 'Unknown')}</p>
            <p class="card-handle">@${escapeHtml(m.username || 'unknown')}</p>
          </div>
          <div class="card-meta">
            <span title="Mutual followers">${m.mutualFollowers || 0} mutual</span>
            <span>·</span>
            <span title="Followers">${formatN(m.followers)} followers</span>
          </div>
        </header>

        <p class="card-text">${escapeHtml(truncate(m.text || '', 240))}</p>

        <div class="tone-row">
          ${r.tone.map(t => `<span class="tone tone-${t}">${t}</span>`).join('')}
          <span class="score score-spam" title="Spam score">spam ${r.spam.score}</span>
          <span class="score score-collab" title="Collab score">collab ${r.collab.score}</span>
        </div>

        <button class="card-toggle" type="button">Why this category? ▾</button>
        <div class="card-detail">
          ${m.bio ? `<p class="detail-bio"><em>Bio:</em> ${escapeHtml(m.bio)}</p>` : ''}
          ${reasons.length ? `<ul class="reasons">
            ${reasons.map(rs => `<li class="reason reason-${rs.kind}">${escapeHtml(rs.text)}</li>`).join('')}
          </ul>` : '<p class="reasons-empty">No specific signals.</p>'}
          <label class="cat-relabel">Reclassify:
            <select class="cat-select">
              ${['spam','collab','inquiry','personal'].map(c =>
                `<option value="${c}" ${c === r.category ? 'selected' : ''}>${labelFor(c)}</option>`
              ).join('')}
            </select>
          </label>
        </div>

        <footer class="card-actions">
          ${it.status === 'deleted'
            ? `<button class="btn btn-ghost act-restore" type="button">Restore</button>`
            : `
              <button class="btn btn-danger act-delete" type="button">Mark for deletion</button>
              <button class="btn btn-ghost act-keep" type="button">${it.status === 'kept' ? '✓ Kept' : 'Keep'}</button>
            `}
        </footer>
      </article>
    `;
  }

  function setStatus(id, status) {
    const it = items.find(i => i.id === id);
    if (!it) return;
    it.status = status;
    saveState();
    render();
  }

  /* -------------------- Bulk actions -------------------- */

  function markAllSpamForDeletion() {
    let n = 0;
    for (const it of items) {
      if (it.result.category === 'spam' && it.status !== 'deleted') {
        it.status = 'deleted'; n++;
      }
    }
    saveState();
    render();
    flash(`${n} spam message${n === 1 ? '' : 's'} marked for deletion.`);
  }

  function clearDeleted() {
    const before = items.length;
    items = items.filter(it => it.status !== 'deleted');
    saveState();
    render();
    flash(`${before - items.length} message(s) cleared.`);
  }

  function exportClean() {
    const kept = items.filter(it => it.status !== 'deleted').map(it => ({
      ...it.msg,
      _category: it.result.category,
      _tone: it.result.tone,
      _status: it.status
    }));
    const blob = new Blob([JSON.stringify(kept, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inbox-clean-${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  }

  function exportDeleteList() {
    const list = items.filter(it => it.status === 'deleted').map(it => ({
      username: it.msg.username,
      name: it.msg.name,
      reason: it.result.category,
      preview: (it.msg.text || '').slice(0, 80)
    }));
    const blob = new Blob([JSON.stringify(list, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `to-delete-${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  }

  /* -------------------- Helpers -------------------- */

  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    }[c]));
  }
  function truncate(s, n) { return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function formatN(n) {
    if (typeof n !== 'number') return '—';
    if (n >= 1000) return (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'k';
    return String(n);
  }
  function flash(msg) {
    const el = $('#flash');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(flash._t);
    flash._t = setTimeout(() => el.classList.remove('is-show'), 2400);
  }

  /* -------------------- Init -------------------- */

  function init() {
    // Restore saved state if present
    const saved = loadState();
    if (saved && Array.isArray(saved) && saved.length) {
      items = saved.map(it => ({
        ...it,
        // re-classify on load in case heuristics evolved
        result: it.result || classify(it.msg)
      }));
    } else {
      loadMessages(SAMPLE);
      return;
    }
    render();
  }

  document.addEventListener('DOMContentLoaded', () => {
    init();

    $('#btn-sample')?.addEventListener('click', () => loadMessages(SAMPLE));
    $('#btn-clear')?.addEventListener('click', () => {
      if (!confirm('Clear all messages from the inbox?')) return;
      items = []; saveState(); render();
    });
    $('#btn-import')?.addEventListener('click', () => {
      const ta = $('#importText');
      try {
        const arr = parseImport(ta.value);
        loadMessages(arr);
        $('#importPanel').classList.remove('is-open');
        ta.value = '';
        flash(`Imported ${arr.length} message(s).`);
      } catch (e) {
        alert('Could not parse import: ' + e.message);
      }
    });
    $('#btn-import-file')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const arr = parseImport(String(reader.result));
          loadMessages(arr);
          flash(`Imported ${arr.length} message(s) from ${file.name}.`);
        } catch (err) {
          alert('Could not parse file: ' + err.message);
        }
      };
      reader.readAsText(file);
    });
    $('#btn-toggle-import')?.addEventListener('click', () => {
      $('#importPanel').classList.toggle('is-open');
    });

    $('#btn-mark-spam')?.addEventListener('click', markAllSpamForDeletion);
    $('#btn-clear-deleted')?.addEventListener('click', () => {
      if (!confirm('Permanently remove messages marked for deletion from this view?')) return;
      clearDeleted();
    });
    $('#btn-export')?.addEventListener('click', exportClean);
    $('#btn-export-delete')?.addEventListener('click', exportDeleteList);

    $('#search')?.addEventListener('input', renderColumns);
    $('#toneFilter')?.addEventListener('change', renderColumns);
    $('#showDeleted')?.addEventListener('change', render);
  });
})();
