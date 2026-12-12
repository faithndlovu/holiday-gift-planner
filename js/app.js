/* =========================================================
   Holiday gift planner — app
   ========================================================= */
(() => {
'use strict';

/* ---------- Helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = o => JSON.parse(JSON.stringify(o));
const safeUrl = u => /^https:\/\/[^\s]+$/i.test(u || '') ? u : '';
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return 'link'; } };
const posNum = v => Math.max(0, parseFloat(v) || 0);

const COLORS = ['#c4122f', '#0e3b2c', '#d98c00', '#1f6fb2', '#7b3fa0', '#1f7a55', '#b8456b', '#5a6b2a'];
const CNAMES = {'#c4122f': 'Red', '#0e3b2c': 'Pine', '#d98c00': 'Amber', '#1f6fb2': 'Blue', '#7b3fa0': 'Purple', '#1f7a55': 'Green', '#b8456b': 'Rose', '#5a6b2a': 'Olive'};
const STATUS = ['idea', 'bought', 'wrapped', 'given'];
const SLABEL = {idea: 'Idea', bought: 'Bought', wrapped: 'Wrapped', given: 'Given'};

const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const parseDay = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
const defaultDay = () => { const t = today(), x = new Date(t.getFullYear(), 11, 25); return ymd(x < t ? new Date(t.getFullYear() + 1, 11, 25) : x); };

/* ---------- State ---------- */
let people = [];
let settings = {cur: 'R', day: defaultDay(), occ: 'Christmas', noSample: false};
let ready = false, sample = false, store = null, sel = null, tab = 'people';

const money = n => {
  const v = Math.round((+n || 0) * 100) / 100;
  return (v < 0 ? '−' : '') + settings.cur + Math.abs(v).toLocaleString(undefined, {minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2});
};

/* Shown only while the list is empty. Editing it turns it into your own list. */
const SAMPLES = [
  {id: 's1', name: 'Mom', rel: 'Family', budget: 900, color: '#c4122f', gifts: [{id: 'g1', name: 'Silk scarf', price: 450, status: 'wrapped', where: 'Woolworths'}, {id: 'g2', name: 'Hand cream set', price: 280, status: 'bought', where: 'The Body Shop'}], wishes: [{id: 'w1', text: 'Cookbook by Ottolenghi'}]},
  {id: 's2', name: 'Sipho', rel: 'Brother', budget: 600, color: '#1f6fb2', gifts: [{id: 'g3', name: 'Wireless earbuds', price: 650, status: 'idea', where: 'Takealot'}], wishes: [{id: 'w2', text: 'Running socks'}, {id: 'w3', text: 'Braai tongs'}]},
  {id: 's3', name: 'Lerato', rel: 'Best friend', budget: 400, color: '#d98c00', gifts: [{id: 'g4', name: 'Scented candle', price: 220, status: 'idea', where: 'Typo'}, {id: 'g5', name: 'Polaroid film', price: 260, status: 'given'}], wishes: []}
];
const sampleNote = '<span>This is a <b>sample list</b> so you can see how it works. Edit anything to make it yours, or start fresh.</span>' +
  '<span class="nacts"><button type="button" data-act="clearSample">Start with an empty list</button></span>';

const list = () => sample ? SAMPLES : people;
const cur = () => list().find(p => p.id === sel) || list()[0];
const planned = p => (p.gifts || []).reduce((n, g) => n + (+g.price || 0), 0);
const spent = p => (p.gifts || []).filter(g => g.status !== 'idea').reduce((n, g) => n + (+g.price || 0), 0);
const initial = p => esc((p.name || '?').trim().charAt(0).toUpperCase() || '?');

/* ---------- Render ---------- */
function renderTop() {
  const d = parseDay(settings.day) || parseDay(defaultDay());
  const n = Math.round((d - today()) / 864e5);
  const occ = settings.occ || 'the big day';
  $('#cdN').textContent = n > 0 ? n : '0';
  $('#cdL').textContent = n > 1 ? `days until ${occ}` : n === 1 ? `day until ${occ}` : n === 0 ? `It's ${occ}!` : `${occ.charAt(0).toUpperCase() + occ.slice(1)} has passed`;

  const all = list();
  const B = all.reduce((s, p) => s + (+p.budget || 0), 0);
  const P = all.reduce((s, p) => s + planned(p), 0);
  const S = all.reduce((s, p) => s + spent(p), 0);
  $('#kBudget').textContent = money(B);
  $('#kPlanned').textContent = money(P);
  $('#kSpent').textContent = money(S);
  const left = B - S;
  $('#kLeft').textContent = money(Math.abs(left));
  $('#kLeftL').textContent = left < 0 ? 'Over budget' : 'Left to spend';
  $('#kLeftBox').classList.toggle('over', left < 0 || (P > B && B > 0));
  const base = Math.max(B, P, 1);
  $('#mS').style.width = (S / base * 100) + '%';
  $('#mP').style.width = ((P - S) / base * 100) + '%';
  $('#meter').setAttribute('aria-label', `${money(S)} spent and ${money(P - S)} more planned of ${money(B)}`);

  const todo = all.flatMap(p => (p.gifts || []).filter(g => g.status === 'idea')).length;
  $('#shopN').textContent = todo || '';
}

function renderPeople() {
  const q = $('#q').value.trim().toLowerCase();
  const all = list().filter(p => !q || [p.name, p.rel, ...(p.gifts || []).map(g => g.name), ...(p.wishes || []).map(w => w.text)].join(' ').toLowerCase().includes(q));
  const c = cur();
  $('#people').innerHTML = all.length ? all.map(p => {
    const b = +p.budget || 0, pl = planned(p), n = (p.gifts || []).length;
    const done = (p.gifts || []).filter(g => g.status !== 'idea').length;
    return `<button type="button" class="pc" data-sel="${esc(p.id)}" aria-current="${!!c && c.id === p.id}">` +
      `<span class="av" style="background:${esc(p.color || COLORS[0])}">${initial(p)}</span>` +
      `<span class="nm"><span>${esc(p.name)}</span><small class="num">${money(pl)}${b ? ' / ' + money(b) : ''}</small></span>` +
      `<span class="mini${b && pl > b ? ' over' : ''}"><i style="width:${b ? Math.min(100, pl / b * 100) : 0}%"></i></span>` +
      `<span class="meta">${n} gift${n === 1 ? '' : 's'} · ${done} sorted</span></button>`;
  }).join('') : q
    ? `<div class="empty"><p>Nobody matches “${esc(q)}”.</p><button type="button" class="ghost" data-act="clearSearch">Clear search</button></div>`
    : `<div class="empty"><p>Your list is empty.</p><button type="button" class="pri" data-act="addP">+ Add the first person</button></div>`;
}

function renderPanel() {
  const p = cur();
  if (!p) {
    $('#panel').innerHTML = `<div class="empty" style="border:0;padding:48px 16px"><h2>Who's on your list?</h2><p class="hint">Add a person to start planning their gifts and budget.</p><button type="button" class="pri" data-act="addP">+ Add a person</button></div>`;
    return;
  }
  const b = +p.budget || 0, pl = planned(p), sp = spent(p), base = Math.max(b, pl, 1);
  const gifts = [...(p.gifts || [])].sort((a, z) => STATUS.indexOf(a.status) - STATUS.indexOf(z.status));
  const wishes = p.wishes || [];

  const giftRows = gifts.length ? gifts.map(g => {
    const link = safeUrl(g.link);
    const meta = [g.where && esc(g.where), link && `<a href="${esc(link)}" target="_blank" rel="noopener">${esc(host(link))}</a>`, g.note && esc(g.note)].filter(Boolean).join(' · ');
    const st = STATUS.includes(g.status) ? g.status : 'idea';
    const next = SLABEL[STATUS[(STATUS.indexOf(st) + 1) % STATUS.length]];
    return `<li class="gift${st === 'given' ? ' done' : ''}">` +
      `<button type="button" class="st st-${st}" data-cycle="${esc(g.id)}" title="Mark as ${next}" aria-label="${SLABEL[st]}. Mark ${esc(g.name)} as ${next}">${SLABEL[st]}</button>` +
      `<span class="t">${esc(g.name)}</span><span class="p num">${g.price ? money(g.price) : '—'}</span>` +
      `<span class="m">${meta}</span>` +
      `<span class="ed"><button type="button" data-editg="${esc(g.id)}" aria-label="Edit ${esc(g.name)}">Edit</button></span></li>`;
  }).join('') : '<li class="empty">No gifts yet — add an idea below.</li>';

  const wishRows = wishes.length ? wishes.map(w => {
    const l = safeUrl(w.link);
    return `<span class="wi">${l ? `<a href="${esc(l)}" target="_blank" rel="noopener">${esc(w.text)}</a>` : esc(w.text)}` +
      `<button type="button" data-towish="${esc(w.id)}" title="Turn into a gift idea">→ Gift</button>` +
      `<button type="button" data-rmwish="${esc(w.id)}" aria-label="Remove ${esc(w.text)}">×</button></span>`;
  }).join('') : '<span class="hint">Nothing yet.</span>';

  const budgetHint = b && pl > b ? `<div class="hint bad">${money(pl - b)} over budget</div>`
    : b ? `<div class="hint">${money(b - pl)} still free to plan</div>`
    : `<div class="hint">No budget set — <button type="button" class="ghost" data-act="editP" style="min-height:30px;padding:0 10px;font-size:13px">set one</button></div>`;

  $('#panel').innerHTML = `
    <div class="ph"><span class="av" style="background:${esc(p.color || COLORS[0])}">${initial(p)}</span>
      <div><h2>${esc(p.name)}${sample ? '<span class="tag">Sample</span>' : ''}</h2><div class="sub">${esc(p.rel || 'On your list')}</div></div>
      <div class="acts"><button type="button" class="ghost" data-act="editP">Edit</button></div></div>
    <div class="pbud">
      <div class="row"><span>Budget <b class="num">${b ? money(b) : 'not set'}</b></span><span>Planned <b class="num">${money(pl)}</b> · Spent <b class="num">${money(sp)}</b></span></div>
      <div class="meter"><i class="ms" style="width:${sp / base * 100}%"></i><i class="mp" style="width:${(pl - sp) / base * 100}%"></i></div>
      ${budgetHint}
    </div>
    <div class="sec"><h3>Gifts</h3><span class="hint">Tap a status to move it along</span></div>
    <ul class="gifts">${giftRows}</ul>
    <form class="addg" id="addG"><input id="nG" placeholder="Add a gift idea" maxlength="80" aria-label="Gift name"><input id="nGp" type="number" min="0" step="0.01" inputmode="decimal" placeholder="Price" aria-label="Price"><button type="submit" class="pri">Add gift</button></form>
    <div class="sec"><h3>Wish list</h3><span class="hint">Things ${esc(p.name)} has hinted at</span></div>
    <div class="wish">${wishRows}</div>
    <form class="addw" id="addW"><input id="nW" placeholder="Add a wish, or paste a link" maxlength="200" aria-label="Wish"><button type="submit">Add</button></form>`;
}

function renderShop() {
  const groups = {};
  list().forEach(p => (p.gifts || []).forEach(g => {
    if (g.status === 'idea' || g.status === 'bought') {
      const k = (g.where || '').trim() || 'Anywhere';
      (groups[k] = groups[k] || []).push({p, g});
    }
  }));
  const keys = Object.keys(groups).sort((a, b) => a === 'Anywhere' ? 1 : b === 'Anywhere' ? -1 : a.localeCompare(b));
  const head = `<div class="shop-head"><div><h2>Shopping list</h2><p class="hint">Everything still to buy, grouped by shop. Tick it off once it's in the bag.</p></div>${keys.length ? '<button type="button" class="ghost" data-act="print">Print list</button>' : ''}</div>`;
  $('#vShop').innerHTML = head + (keys.length ? keys.map(k => {
    const items = groups[k], todo = items.filter(x => x.g.status === 'idea');
    return `<div class="grp"><h3>${esc(k)}<small class="num">${todo.length ? money(todo.reduce((n, x) => n + (+x.g.price || 0), 0)) + ' to buy' : 'All bought ✓'}</small></h3>` +
      items.map(({p, g}) => `<label class="chk${g.status !== 'idea' ? ' got' : ''}"><input type="checkbox" data-buy="${esc(p.id)}|${esc(g.id)}" ${g.status !== 'idea' ? 'checked' : ''}><span><span class="gn">${esc(g.name)}</span><br><span class="who">for ${esc(p.name)}</span></span><span class="pr num">${g.price ? money(g.price) : ''}</span></label>`).join('') +
      `</div>`;
  }).join('') : '<div class="empty"><p>Nothing left to buy. Nicely done.</p><button type="button" class="ghost" data-tab="people">Back to people</button></div>');
}

function render() {
  renderTop();
  if (tab === 'people') { renderPeople(); renderPanel(); } else renderShop();
}
function setNote(html, warn) { const n = $('#note'); n.innerHTML = html; n.classList.toggle('warn', !!warn); }

function setTab(t) {
  tab = t;
  $('#tabP').setAttribute('aria-selected', tab === 'people');
  $('#tabS').setAttribute('aria-selected', tab === 'shop');
  $('#vPeople').classList.toggle('hide', tab !== 'people');
  $('#vShop').classList.toggle('hide', tab !== 'shop');
  render();
}

/* ---------- Saving (one write at a time per person) ---------- */
const pending = {}, running = {};
async function flush(id) {
  running[id] = true;
  while (pending[id] !== undefined) {
    const v = pending[id]; delete pending[id];
    try { v === null ? await store.remove(id) : await store.save(v); }
    catch (e) { setNote(e && e.code === 'quota_exceeded' ? 'Storage is full — remove a few gifts or people.' : 'A change could not be saved. Please try again.', true); }
  }
  running[id] = false;
}
function queue(p) { pending[p.id] = clone(p); if (!running[p.id]) flush(p.id); }
function commit(p) {
  const i = people.findIndex(x => x.id === p.id);
  if (i < 0) people.push(p); else people[i] = p;
  if (sample) { sample = false; setNote(''); }
  pending[p.id] = clone(p);
  if (!running[p.id]) flush(p.id);
  render();
}
function drop(id) {
  people = people.filter(x => x.id !== id);
  pending[id] = null; if (!running[id]) flush(id);
  if (!people.length && !settings.noSample) { sample = true; setNote(sampleNote); }
  render();
}
/* Turn the sample list into the person's own list, so every button works on it. */
function adopt() {
  if (!sample) return;
  people = clone(SAMPLES).map(p => ({...p, created: Date.now()}));
  sample = false;
  people.forEach(queue);
  setNote('');
  toast('The sample list is now yours — edit or remove anyone.');
}
function edit(fn) {
  if (!ready) return;
  adopt();
  const p = cur(); if (!p) return;
  const c = clone(p); fn(c); commit(c);
}
let saveSettings = async () => {};

/* ---------- Click handling ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;

  if ('close' in d) return t.closest('dialog').close();
  if (d.tab) return setTab(d.tab);
  if (d.sel) {
    sel = d.sel; render();
    if (matchMedia('(max-width:860px)').matches) $('#panel').scrollIntoView({behavior: 'smooth', block: 'start'});
    return;
  }

  switch (d.act) {
    case 'addP': return ready && openPerson(null);
    case 'editP': if (!ready) return; adopt(); return openPerson(cur());
    case 'clearSearch': $('#q').value = ''; return render();
    case 'print': return window.print();
    case 'clearSample':
      sample = false; settings.noSample = true; sel = null;
      setNote(''); saveSettings(); render();
      return toast('Starting fresh — add your first person.');
  }

  if (d.cycle) return edit(p => { const g = p.gifts.find(x => x.id === d.cycle); if (g) g.status = STATUS[(STATUS.indexOf(g.status) + 1) % STATUS.length]; });
  if (d.editg) { if (!ready) return; adopt(); return openGift(d.editg); }
  if (d.rmwish) {
    const p = cur(), w = p && (p.wishes || []).find(x => x.id === d.rmwish);
    edit(c => { c.wishes = (c.wishes || []).filter(x => x.id !== d.rmwish); });
    if (w) toast(`Removed “${w.text}”`, () => { const q = people.find(x => x.id === p.id); if (q) { const c = clone(q); (c.wishes = c.wishes || []).push(w); commit(c); } });
    return;
  }
  if (d.towish) return edit(p => {
    const w = p.wishes.find(x => x.id === d.towish); if (!w) return;
    p.wishes = p.wishes.filter(x => x !== w);
    (p.gifts = p.gifts || []).push({id: uid(), name: w.text, price: 0, status: 'idea', link: w.link || ''});
    toast(`Moved “${w.text}” to gifts`);
  });
});

/* Shopping list checkboxes */
document.addEventListener('change', e => {
  const b = e.target.dataset && e.target.dataset.buy; if (!b || !ready) return;
  const checked = e.target.checked;
  adopt();
  const [pid, gid] = b.split('|');
  const p = people.find(x => x.id === pid); if (!p) return;
  const c = clone(p), g = c.gifts.find(x => x.id === gid); if (!g) return;
  g.status = checked ? 'bought' : 'idea';
  commit(c);
});

/* Inline add forms in the person panel */
document.addEventListener('submit', e => {
  if (e.target.id === 'addG') {
    e.preventDefault();
    const n = $('#nG').value.trim(); if (!n) return $('#nG').focus();
    const pr = posNum($('#nGp').value);
    edit(p => (p.gifts = p.gifts || []).push({id: uid(), name: n, price: pr, status: 'idea'}));
    $('#nG') && $('#nG').focus();
  }
  if (e.target.id === 'addW') {
    e.preventDefault();
    const v = $('#nW').value.trim(); if (!v) return $('#nW').focus();
    const l = safeUrl(v);
    edit(p => (p.wishes = p.wishes || []).push({id: uid(), text: l ? host(l) : v, link: l}));
    $('#nW') && $('#nW').focus();
  }
});

$('#q').addEventListener('input', render);

/* Close any dialog by clicking its backdrop */
document.querySelectorAll('dialog').forEach(dlg => dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); }));

/* ---------- Person dialog ---------- */
let editingP = null, pColor = COLORS[0];
function drawSw() {
  $('#pSw').innerHTML = COLORS.map(c => `<button type="button" data-c="${c}" style="background:${c}" aria-label="${CNAMES[c]}" title="${CNAMES[c]}" aria-pressed="${c === pColor}"></button>`).join('');
}
$('#pSw').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) { pColor = b.dataset.c; drawSw(); } });
function resetDel() { const b = $('#pDel'); b.textContent = 'Remove person'; b.classList.remove('confirm'); }
function openPerson(p) {
  editingP = p && !sample ? p : null;
  $('#dpTitle').textContent = editingP ? 'Edit ' + editingP.name : 'Add a person';
  $('#pName').value = editingP ? editingP.name : '';
  $('#pRel').value = editingP ? editingP.rel || '' : '';
  $('#pBudget').value = editingP && editingP.budget ? editingP.budget : '';
  pColor = editingP && editingP.color ? editingP.color : COLORS[people.length % COLORS.length];
  drawSw();
  $('#pDel').classList.toggle('hide', !editingP); resetDel();
  $('#pErr').textContent = '';
  $('#dPerson').showModal(); $('#pName').focus();
}
$('#addPerson').addEventListener('click', () => openPerson(null));
$('#fPerson').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('#pName').value.trim();
  if (!name) { $('#pErr').textContent = 'Add a name.'; $('#pName').focus(); return; }
  const p = editingP ? clone(editingP) : {id: uid(), gifts: [], wishes: [], created: Date.now()};
  Object.assign(p, {name, rel: $('#pRel').value.trim(), budget: posNum($('#pBudget').value), color: pColor});
  sel = p.id; commit(p); $('#dPerson').close();
  if (!editingP) toast(`Added ${name}`);
});
$('#pDel').addEventListener('click', () => {
  const b = $('#pDel');
  if (!b.classList.contains('confirm')) { b.textContent = 'Tap again to remove'; b.classList.add('confirm'); return; }
  const p = editingP; $('#dPerson').close(); sel = null; drop(p.id);
  toast(`Removed ${p.name}`, () => { sel = p.id; commit(p); });
});

/* ---------- Gift dialog ---------- */
let editingG = null;
function openGift(gid) {
  const p = cur(); const g = p && (p.gifts || []).find(x => x.id === gid); if (!g) return;
  editingG = gid;
  $('#dgTitle').textContent = 'Gift for ' + p.name;
  $('#gName').value = g.name; $('#gPrice').value = g.price || ''; $('#gStatus').value = g.status;
  $('#gWhere').value = g.where || ''; $('#gLink').value = g.link || ''; $('#gNote').value = g.note || '';
  $('#gErr').textContent = '';
  $('#dGift').showModal(); $('#gName').focus();
}
$('#fGift').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('#gName').value.trim(); if (!name) { $('#gErr').textContent = 'Give the gift a name.'; return; }
  const link = $('#gLink').value.trim(); if (link && !safeUrl(link)) { $('#gErr').textContent = 'Links need to start with https://'; return; }
  edit(p => {
    const g = p.gifts.find(x => x.id === editingG); if (!g) return;
    Object.assign(g, {name, price: posNum($('#gPrice').value), status: $('#gStatus').value, where: $('#gWhere').value.trim(), link, note: $('#gNote').value.trim()});
  });
  $('#dGift').close();
});
$('#gDel').addEventListener('click', () => {
  const p = cur(); const g = p.gifts.find(x => x.id === editingG); $('#dGift').close();
  if (!g) return;
  edit(c => { c.gifts = c.gifts.filter(x => x.id !== editingG); });
  toast(`Deleted “${g.name}”`, () => { const q = people.find(x => x.id === p.id); if (q) { const c = clone(q); c.gifts.push(g); commit(c); } });
});

/* ---------- Settings ---------- */
function openSettings() {
  $('#sDay').value = settings.day; $('#sCur').value = settings.cur; $('#sOcc').value = settings.occ;
  $('#dSet').showModal();
}
$('#setBtn').addEventListener('click', openSettings);
$('#setBtn2').addEventListener('click', openSettings);
$('#fSet').addEventListener('submit', e => {
  e.preventDefault();
  Object.assign(settings, {cur: $('#sCur').value, day: $('#sDay').value || defaultDay(), occ: $('#sOcc').value.trim() || 'the big day'});
  $('#dSet').close(); render(); saveSettings();
  toast('Settings saved');
});

/* ---------- Theme ---------- */
const THEMES = ['auto', 'light', 'dark'], TLABEL = {auto: 'Auto', light: 'Light', dark: 'Dark'};
let theme = document.documentElement.dataset.theme || 'auto';
function applyTheme() {
  if (theme === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme;
  $('#themeL').textContent = TLABEL[theme];
  $('#themeBtn').setAttribute('aria-label', `Theme: ${TLABEL[theme]}. Change theme`);
  try { theme === 'auto' ? localStorage.removeItem('gift-planner-theme') : localStorage.setItem('gift-planner-theme', theme); } catch (e) {}
}
$('#themeBtn').addEventListener('click', () => { theme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]; applyTheme(); });
applyTheme();

/* ---------- Toast ---------- */
let tTimer, tUndo;
function toast(msg, undo) {
  $('#tMsg').textContent = msg; tUndo = undo;
  $('#tBtn').classList.toggle('hide', !undo);
  const el = $('#toast'); el.classList.add('hide'); void el.offsetWidth; el.classList.remove('hide');
  clearTimeout(tTimer); tTimer = setTimeout(() => el.classList.add('hide'), 6500);
}
$('#tBtn').addEventListener('click', () => { $('#toast').classList.add('hide'); if (tUndo) { const u = tUndo; tUndo = null; u(); } });
$('#tX').addEventListener('click', () => $('#toast').classList.add('hide'));

/* ---------- Storage ---------- */
function apply(ps, st, note) {
  if (st) Object.assign(settings, st);
  people = ps.filter(p => p && p.name);
  sample = !people.length && !settings.noSample;
  if (!ready) { ready = true; $('#addPerson').disabled = false; }
  setNote(sample ? sampleNote : note || '');
  render();
}
function useLocal() {
  const K = 'gift-planner-v1';
  const read = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
  const write = o => { try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) { throw {code: 'quota_exceeded', message: 'Browser storage is full.'}; } };
  store = {
    save: async p => { const o = read(); o.people = (o.people || []).filter(x => x.id !== p.id).concat(p); write(o); },
    remove: async id => { const o = read(); o.people = (o.people || []).filter(x => x.id !== id); write(o); }
  };
  saveSettings = async () => { const o = read(); o.settings = settings; write(o); };
  $('#saveInfo').textContent = 'Saved automatically in this browser.';
  const o = read(); apply(o.people || [], o.settings);
}

render();
(async () => {
  const slow = setTimeout(() => { if (!ready) setNote("Can't reach your saved list yet — still trying.", true); }, 10000);
  let db = null, user = null, id = null;
  try {
    if (window.claude && claude.use) { [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); id = user && await user.id(); }
  } catch (e) {}
  if (!db || !id) { clearTimeout(slow); useLocal(); return; }

  const coll = db.collection('data/users/' + id);
  store = {save: p => coll.doc(p.id).set(p), remove: pid => coll.doc(pid).delete()};
  let setBusy = false, setAgain = false;
  saveSettings = async () => {
    if (setBusy) { setAgain = true; return; }
    setBusy = true;
    do { setAgain = false; try { await coll.doc('_settings').set({kind: 'settings', ...settings}); } catch (e) { setNote('Settings could not be saved.', true); } } while (setAgain);
    setBusy = false;
  };
  $('#saveInfo').textContent = 'Saved to your account.';
  coll.onSnapshot(s => {
    if (s.empty && s.metadata.fromCache) return;
    clearTimeout(slow);
    const docs = s.docs.map(d => ({...d.data(), id: d.id}));
    const st = docs.find(d => d.kind === 'settings');
    apply(docs.filter(d => d.kind !== 'settings'), st && {cur: st.cur, day: st.day, occ: st.occ, noSample: !!st.noSample});
  }, () => { clearTimeout(slow); setNote('Your saved list could not be loaded right now.', true); });
})();

})();
