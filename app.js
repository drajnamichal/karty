{
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const vib = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

/* ---------- konštanty ---------- */
const COUNTRIES = [
  { c: 'SK', n: 'Slovensko' },
  { c: 'CZ', n: 'Česko' },
  { c: 'AT', n: 'Rakúsko' }
];
const FORMATS = [
  ['auto', 'Automaticky'], ['ean13', 'EAN-13'], ['ean8', 'EAN-8'], ['upca', 'UPC-A'], ['upce', 'UPC-E'],
  ['code128', 'Code 128'], ['code39', 'Code 39'], ['code93', 'Code 93'], ['interleaved2of5', 'ITF'],
  ['rationalizedCodabar', 'Codabar'], ['qrcode', 'QR kód'], ['pdf417', 'PDF417'], ['azteccode', 'Aztec'],
  ['datamatrix', 'Data Matrix'], ['microqrcode', 'Micro QR'],
  ['databarexpandedstacked', 'GS1 DataBar Expanded'], ['databaromni', 'GS1 DataBar'], ['databarlimited', 'GS1 DataBar Limited'],
  ['none', 'Bez kódu (len číslo)']
];
const TWO_D = new Set(['qrcode', 'azteccode', 'datamatrix', 'microqrcode']);
const GS1 = new Set(['databarexpandedstacked', 'databaromni', 'databarlimited']);
const ZX2BWIP = {
  QRCode: 'qrcode', MicroQRCode: 'microqrcode', 'EAN-13': 'ean13', 'EAN-8': 'ean8', 'UPC-A': 'upca', 'UPC-E': 'upce',
  Code128: 'code128', Code39: 'code39', Code93: 'code93', ITF: 'interleaved2of5', Codabar: 'rationalizedCodabar',
  PDF417: 'pdf417', Aztec: 'azteccode', DataMatrix: 'datamatrix', DataBar: 'databaromni',
  DataBarExpanded: 'databarexpandedstacked', DataBarLimited: 'databarlimited'
};
const COLORS = ['#111113', '#e4002b', '#ff6a13', '#ffd400', '#1aa34a', '#0a7f6f', '#0050aa', '#5b3fd6', '#c2185b', '#8a6a4f', '#9aa0a6', '#f2f2f2'];
// Obchody bežné v SK / CZ / AT – iba názov a približná farba značky
const STORES = [
  ['Tesco Clubcard', '#00539f'], ['Lidl Plus', '#0050aa'], ['Kaufland Card', '#e10915'], ['Billa', '#ffe500'],
  ['Albert', '#1d7b3a'], ['Penny', '#cd1719'], ['Spar', '#e2001a'], ['Interspar', '#e2001a'], ['Hofer', '#00467f'],
  ['COOP Jednota', '#e30613'], ['Fresh', '#e2231a'], ['Terno', '#004f9f'], ['Globus', '#00a651'], ['Makro', '#003d7c'],
  ['dm', '#1c2e5d'], ['Rossmann', '#c3002f'], ['Teta', '#e4007c'], ['Bipa', '#e6007e'], ['Müller', '#f18700'],
  ['Dr.Max', '#00843d'], ['BENU', '#00a19a'], ['Notino', '#111113'], ['Douglas', '#111113'], ['Sephora', '#111113'],
  ['Marionnaud', '#111113'], ['Yves Rocher', '#007a3d'], ['IKEA Family', '#0058a3'], ['Decathlon', '#0082c3'],
  ['Hornbach', '#f7941d'], ['OBI', '#ff7d00'], ['Intersport', '#003e7e'], ['Sportisimo', '#e30613'],
  ['Hervis', '#e3000f'], ['Alza', '#21b04b'], ['Datart', '#ffd200'], ['Nay', '#e30613'], ['Martinus', '#111113'],
  ['Panta Rhei', '#e31e24'], ['Tchibo', '#003a70'], ['Pepco', '#00a0e0'], ['Takko', '#e30613'], ['H&M', '#e50010'],
  ['Lindex', '#111113'], ['CCC', '#e30613'], ['Deichmann', '#008a3e'], ['Shell', '#ffd500'], ['OMV', '#0a3c7d'],
  ['Slovnaft', '#00a651'], ['MOL', '#e2001a'], ['Orlen', '#e30613'], ['Benzina', '#e30613'], ['Payback', '#003eb0']
];

/* ---------- úložisko ---------- */
const KEY = 'zlavkarty.v1', PKEY = 'zlavkarty.prefs';
let mem = {};
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return mem[k] ?? null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } }
};
let cards = [], prefs = { tab: 'ALL', sort: 'use', defC: 'SK', hint: true };
try { cards = JSON.parse(ls.get(KEY) || '[]'); if (!Array.isArray(cards)) cards = []; } catch (e) { cards = []; }
try { Object.assign(prefs, JSON.parse(ls.get(PKEY) || '{}')); } catch (e) {}
const save = () => ls.set(KEY, JSON.stringify(cards));
const savePrefs = () => ls.set(PKEY, JSON.stringify(prefs));
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}

/* ---------- farby ---------- */
function lum(hex) {
  const h = (hex || '#000').replace('#', '');
  const n = h.length === 3 ? h.split('').map(x => x + x).join('') : h.padEnd(6, '0');
  const [r, g, b] = [0, 2, 4].map(i => { const v = parseInt(n.substr(i, 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  return .2126 * r + .7152 * g + .0722 * b;
}
const isLight = hex => lum(hex) > .45;
const fgFor = hex => isLight(hex) ? '#111113' : '#ffffff';
const initials = n => (n || '?').replace(/\b(card|club|clubcard|plus|family)\b/gi, '').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';
const storeColor = name => { const s = STORES.find(x => x[0].toLowerCase() === (name || '').trim().toLowerCase()); return s && s[1]; };

/* ---------- formát kódu ---------- */
function eanOk(d) {
  if (!/^\d+$/.test(d)) return false;
  const a = d.split('').map(Number), chk = a.pop();
  const s = a.reverse().reduce((t, v, i) => t + v * (i % 2 ? 1 : 3), 0);
  return (10 - s % 10) % 10 === chk;
}
function autoFormat(num) {
  const n = (num || '').trim();
  if (!n) return 'code128';
  if (/^\d{13}$/.test(n) && eanOk(n)) return 'ean13';
  if (/^\d{8}$/.test(n) && eanOk(n)) return 'ean8';
  if (/^\d{12}$/.test(n) && eanOk(n)) return 'upca';
  if (n.length > 40 || /[^\x20-\x7e]/.test(n)) return 'qrcode';
  return 'code128';
}
// vykreslí kód do canvasu; vráti false, ak sa nedá (napr. zlá kontrolná číslica)
function drawCode(cv, text, fmt, big) {
  if (!window.bwipjs || fmt === 'none' || !text) return false;
  const two = TWO_D.has(fmt);
  const opts = { bcid: fmt, text: String(text), scale: big ? (two ? 8 : 4) : (two ? 5 : 3), paddingwidth: 2, paddingheight: 2 };
  if (!two && fmt !== 'pdf417' && !GS1.has(fmt)) opts.height = big ? 26 : 16;
  if (fmt === 'databarexpandedstacked') opts.segments = 8;
  if (fmt === 'pdf417') opts.columns = 4;
  try { bwipjs.toCanvas(cv, opts); cv.classList.toggle('two', two); return true; } catch (e) { return false; }
}
function renderInto(cv, card, big) {
  const fmt = card.format || autoFormat(card.number);
  if (drawCode(cv, card.number, fmt, big)) return fmt;
  if (fmt !== 'none' && fmt !== 'code128' && drawCode(cv, card.number, 'code128', big)) return 'code128';
  return null;
}

/* ---------- hlavný zoznam ---------- */
const main = $('#main'), seg = $('#seg');
let query = '';
const flags = c => (c.countries || []).map(x => `<span>${esc(x)}</span>`).join('');
const starSvg = filled => `<svg class="ico" viewBox="0 0 24 24" style="${filled ? 'fill:currentColor' : ''}"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>`;

function sorted(list) {
  const by = {
    use: (a, b) => (b.uses || 0) - (a.uses || 0) || (b.lastUsed || 0) - (a.lastUsed || 0) || a.name.localeCompare(b.name, 'sk'),
    az: (a, b) => a.name.localeCompare(b.name, 'sk'),
    new: (a, b) => (b.created || 0) - (a.created || 0)
  }[prefs.sort] || ((a, b) => 0);
  return list.slice().sort(by);
}
const SORTS = { use: '↕ Často', az: '↕ A–Z', new: '↕ Nové' };

function renderSeg() {
  const cnt = c => cards.filter(x => (x.countries || []).includes(c)).length;
  const tabs = [['ALL', 'Všetky', cards.length], ...COUNTRIES.map(k => [k.c, k.c, cnt(k.c)])];
  seg.innerHTML = tabs.map(([k, l, n]) => `<button data-tab="${k}" aria-pressed="${prefs.tab === k}">${l}<small>${n}</small></button>`).join('') +
    `<button class="sort" id="bSort" aria-label="Zoradenie">${SORTS[prefs.sort]}</button>`;
}
function tile(c) {
  const bg = c.color || '#111113', lt = isLight(bg);
  return `<button class="card${lt ? ' lt' : ''}" data-id="${esc(c.id)}" style="background:${esc(bg)};color:${fgFor(bg)}">
    <span class="tags">${flags(c)}${c.fav ? '<svg class="fav" viewBox="0 0 24 24"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>' : ''}</span>
    <b>${esc(c.name)}</b><span class="ini" aria-hidden="true">${esc(initials(c.name))}</span></button>`;
}
function render() {
  renderSeg();
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const hint = isIOS && !standalone && prefs.hint
    ? `<div class="hint"><p><b>Pridaj si ju na plochu.</b> V Safari ťukni na Zdieľať <svg class="ico" viewBox="0 0 24 24" style="width:16px;height:16px;vertical-align:-3px"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg> → Pridať na plochu. Potom funguje ako appka aj offline.</p><button id="hX" aria-label="Skryť">×</button></div>` : '';

  if (!cards.length) {
    main.innerHTML = hint + `<div class="empty"><div class="stack"><i style="background:#ffd400;left:0;top:30px;transform:rotate(-8deg)"></i><i style="background:#0050aa;left:28px;top:16px;transform:rotate(4deg)"></i><i style="background:#e4002b;left:16px;top:2px"></i></div>
      <h2>Zatiaľ žiadne karty</h2><p>Naskenuj kód z plastovej karty alebo z fotky, prípadne zadaj číslo ručne.</p>
      <button class="pill" id="eAdd"><svg class="ico" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Pridať prvú kartu</button></div>`;
    return;
  }
  let list = prefs.tab === 'ALL' ? cards : cards.filter(c => (c.countries || []).includes(prefs.tab));
  const q = query.trim().toLowerCase();
  if (q) list = list.filter(c => (c.name + ' ' + c.number + ' ' + (c.note || '')).toLowerCase().includes(q));
  list = sorted(list);
  const fav = list.filter(c => c.fav), rest = list.filter(c => !c.fav);
  let html = hint;
  if (!list.length) html += `<div class="empty"><h2>${q ? 'Nič sa nenašlo' : 'V tejto krajine nič'}</h2><p>${q ? 'Skús iný výraz.' : 'Pridaj kartu a označ ju krajinou ' + esc(prefs.tab) + '.'}</p></div>`;
  if (fav.length) html += `<div class="sec">Obľúbené</div><div class="grid">${fav.map(tile).join('')}</div>`;
  if (rest.length) html += (fav.length ? `<div class="sec">Ostatné</div>` : `<div style="height:8px"></div>`) + `<div class="grid">${rest.map(tile).join('')}</div>`;
  main.innerHTML = html;
}

seg.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'bSort') { const k = Object.keys(SORTS); prefs.sort = k[(k.indexOf(prefs.sort) + 1) % k.length]; }
  else prefs.tab = b.dataset.tab;
  savePrefs(); render();
});
main.addEventListener('click', e => {
  if (e.target.closest('#eAdd')) return openAdd();
  if (e.target.closest('#hX')) { prefs.hint = false; savePrefs(); return render(); }
  const t = e.target.closest('.card'); if (t) openDetail(t.dataset.id);
});
$('#fab').onclick = () => openAdd();
$('#bSearch').onclick = () => {
  const box = $('#searchBox'), on = box.hidden;
  box.hidden = !on;
  if (on) $('#q').focus(); else { query = ''; $('#q').value = ''; render(); }
};
$('#q').addEventListener('input', e => { query = e.target.value; render(); });
$('#bSet').onclick = () => openSettings();

/* ---------- bottom sheet ---------- */
const sheet = $('#sheet'), scrim = $('#scrim');
let sheetClose = null;
function openSheet(title, html, onClose) {
  $('#shT').textContent = title; $('#shB').innerHTML = html; $('#shB').scrollTop = 0;
  sheetClose = onClose || null;
  sheet.hidden = scrim.hidden = false;
  requestAnimationFrame(() => { sheet.classList.add('on'); scrim.classList.add('on'); });
}
function closeSheet() {
  sheet.classList.remove('on'); scrim.classList.remove('on');
  setTimeout(() => { if (!sheet.classList.contains('on')) sheet.hidden = scrim.hidden = true; }, 260);
  const f = sheetClose; sheetClose = null; f && f();
}
$('#shX').onclick = closeSheet;
scrim.onclick = closeSheet;

/* ---------- pridanie ---------- */
const icoCam = '<svg class="ico" viewBox="0 0 24 24"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 8v8M10 8v8M13 8v8M17 8v8"/></svg>';
function openAdd() {
  openSheet('Pridať kartu', `
    <button class="opt" data-a="scan"><span class="oi">${icoCam}</span><span><b>Skenovať kamerou</b><small>Čiarový kód, QR, PDF417, Aztec…</small></span></button>
    <button class="opt" data-a="photo"><span class="oi"><svg class="ico" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/></svg></span><span><b>Z fotky alebo screenshotu</b><small>Napr. karta z e-mailu alebo z inej appky</small></span></button>
    <button class="opt" data-a="manual"><span class="oi"><svg class="ico" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></span><span><b>Zadať ručne</b><small>Prepíš číslo z karty</small></span></button>
    <button class="opt" data-a="import"><span class="oi"><svg class="ico" viewBox="0 0 24 24"><path d="M12 3v12m-4-4 4 4 4-4"/><path d="M5 17v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2"/></svg></span><span><b>Obnoviť zo zálohy</b><small>Súbor .json exportovaný z tejto appky</small></span></button>`);
  $('#shB').onclick = e => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'scan') { closeSheet(); startScan(); }
    if (a === 'photo') $('#fPhoto').click();
    if (a === 'manual') openForm({});
    if (a === 'import') $('#fImport').click();
  };
}

/* ---------- formulár ---------- */
function openForm(init) {
  const c = Object.assign({ id: null, name: '', number: '', format: 'auto', countries: [prefs.tab !== 'ALL' ? prefs.tab : prefs.defC], color: '', note: '', fav: false }, init);
  const editing = !!c.id && cards.some(x => x.id === c.id);
  let color = c.color || '', colorTouched = !!c.color, ctry = new Set(c.countries);
  openSheet(editing ? 'Upraviť kartu' : 'Nová karta', `
    <label class="f" for="fName">Názov</label>
    <input class="in" id="fName" value="${esc(c.name)}" placeholder="napr. Tesco Clubcard" autocomplete="off" enterkeyhint="next">
    <div class="sugg" id="fSugg"></div>
    <label class="f" for="fNum">Číslo karty</label>
    <div class="row"><input class="in" id="fNum" value="${esc(c.number)}" placeholder="Číslo pod čiarovým kódom" autocomplete="off" autocapitalize="characters" spellcheck="false">
      <button class="sq" id="fScan" aria-label="Naskenovať">${icoCam}</button></div>
    <label class="f" for="fFmt">Typ kódu</label>
    <select class="in" id="fFmt">${FORMATS.map(([v, l]) => `<option value="${v}"${v === c.format ? ' selected' : ''}>${l}</option>`).join('')}</select>
    <div class="prev"><canvas id="fCv"></canvas><p id="fPv"></p></div>
    <div class="warn" id="fWarn" hidden></div>
    <label class="f">Krajina</label>
    <div class="cc" id="fCc">${COUNTRIES.map(k => `<button type="button" data-c="${k.c}" aria-pressed="${ctry.has(k.c)}" aria-label="${k.n}">${k.c}</button>`).join('')}</div>
    <label class="f">Farba</label>
    <div class="sw" id="fSw">${COLORS.map(x => `<button type="button" data-col="${x}" style="background:${x}" aria-label="Farba ${x}"></button>`).join('')}<label aria-label="Vlastná farba"><input type="color" id="fCol"></label></div>
    <label class="f" for="fNote">Poznámka</label>
    <textarea class="in" id="fNote" placeholder="napr. PIN, meno držiteľa…">${esc(c.note)}</textarea>
    <div class="tg"><label for="fFav"><b>Obľúbená</b><br><small style="color:var(--mut)">Zobrazí sa vždy navrchu</small></label><input type="checkbox" id="fFav"${c.fav ? ' checked' : ''}></div>
    <div class="acts">${editing ? '<button class="ghost del" id="fDel">Vymazať</button>' : ''}<button class="pill" id="fSave">Uložiť</button></div>`);

  const nm = $('#fName'), num = $('#fNum'), fmt = $('#fFmt');
  const pickColor = () => { if (!colorTouched) color = storeColor(nm.value) || color || COLORS[0]; document.querySelectorAll('#fSw [data-col]').forEach(b => b.setAttribute('aria-pressed', b.dataset.col.toLowerCase() === color.toLowerCase())); $('#fCol').value = /^#[0-9a-f]{6}$/i.test(color) ? color : '#111113'; };
  const sugg = () => {
    const v = nm.value.trim().toLowerCase();
    const list = (v ? STORES.filter(s => s[0].toLowerCase().includes(v) && s[0].toLowerCase() !== v) : STORES.slice(0, 8)).slice(0, 8);
    $('#fSugg').innerHTML = list.map(s => `<button type="button" data-s="${esc(s[0])}"><i style="background:${s[1]}"></i>${esc(s[0])}</button>`).join('');
  };
  const preview = () => {
    const n = num.value.trim(), f = fmt.value === 'auto' ? autoFormat(n) : fmt.value, cv = $('#fCv'), pv = $('#fPv'), w = $('#fWarn');
    w.hidden = true;
    if (!n) { cv.hidden = true; pv.hidden = false; pv.textContent = 'Tu uvidíš náhľad kódu'; return; }
    if (f === 'none') { cv.hidden = true; pv.hidden = false; pv.textContent = n; return; }
    const ok = drawCode(cv, n, f, false);
    if (ok) { cv.hidden = false; pv.hidden = true; return; }
    if (drawCode(cv, n, 'code128', false)) { cv.hidden = false; pv.hidden = true; w.hidden = false; w.textContent = 'Číslo nesedí na zvolený typ – zobrazí sa ako Code 128.'; return; }
    cv.hidden = true; pv.hidden = false; pv.textContent = 'Kód sa nedá vytvoriť, uloží sa iba číslo.';
  };
  nm.addEventListener('input', () => { sugg(); pickColor(); });
  num.addEventListener('input', preview);
  fmt.addEventListener('change', preview);
  $('#fSugg').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; nm.value = b.dataset.s; colorTouched = false; color = ''; sugg(); pickColor(); if (!num.value) num.focus(); };
  $('#fCc').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; const k = b.dataset.c; ctry.has(k) ? ctry.delete(k) : ctry.add(k); b.setAttribute('aria-pressed', ctry.has(k)); };
  $('#fSw').onclick = e => { const b = e.target.closest('[data-col]'); if (!b) return; color = b.dataset.col; colorTouched = true; pickColor(); };
  $('#fCol').addEventListener('input', e => { color = e.target.value; colorTouched = true; pickColor(); });
  $('#fScan').onclick = () => {
    const draft = collect(); closeSheet();
    startScan(r => openForm(Object.assign(draft, r)), () => openForm(draft));
  };
  function collect() {
    return { id: c.id, name: nm.value.trim(), number: num.value.trim(), format: fmt.value, countries: [...ctry], color, note: $('#fNote').value.trim(), fav: $('#fFav').checked, uses: c.uses, lastUsed: c.lastUsed, created: c.created };
  }
  $('#fSave').onclick = () => {
    const d = collect();
    if (!d.name) { nm.focus(); return toast('Zadaj názov karty'); }
    if (!d.number) { num.focus(); return toast('Zadaj číslo karty'); }
    if (!d.countries.length) return toast('Vyber aspoň jednu krajinu');
    if (d.format === 'auto') d.format = autoFormat(d.number);
    d.color = d.color || storeColor(d.name) || COLORS[0];
    if (editing) { const i = cards.findIndex(x => x.id === c.id); cards[i] = Object.assign(cards[i], d); }
    else { d.id = uid(); d.created = Date.now(); d.uses = 0; cards.push(d); }
    save(); closeSheet(); render();
    toast(editing ? 'Uložené' : 'Karta pridaná');
    if (editing && !det.hidden) openDetail(c.id, true);
  };
  if (editing) $('#fDel').onclick = () => {
    const i = cards.findIndex(x => x.id === c.id), gone = cards.splice(i, 1)[0];
    save(); closeSheet(); closeDetail(); render();
    toast(`„${gone.name}“ vymazaná`, 'Späť', () => { cards.splice(i, 0, gone); save(); render(); });
  };
  sugg(); pickColor(); preview();
  if (!editing && !c.name) setTimeout(() => nm.focus(), 280);
}

/* ---------- detail ---------- */
const det = $('#det');
let detId = null, wake = null;
async function keepAwake() { try { wake = await navigator.wakeLock?.request('screen'); } catch (e) {} }
function openDetail(id, silent) {
  const c = cards.find(x => x.id === id); if (!c) return;
  detId = id;
  if (!silent) { c.uses = (c.uses || 0) + 1; c.lastUsed = Date.now(); save(); }
  const bg = c.color || '#111113';
  det.style.setProperty('--cbg', bg); det.style.setProperty('--cfg', fgFor(bg));
  det.classList.toggle('lt', isLight(bg));
  $('#dName').textContent = c.name;
  $('#dTags').innerHTML = (c.countries || []).map(x => `<span>${esc(x)}</span>`).join(' · ');
  const cv = $('#dCv'), used = renderInto(cv, c, true);
  cv.hidden = !used;
  $('#dNum').textContent = c.number;
  $('#dNote').textContent = c.note || '';
  $('#dFav').innerHTML = starSvg(c.fav);
  $('#dFav').setAttribute('aria-pressed', !!c.fav);
  $('#dTip').textContent = used ? 'Tip: na pokladni si zvýš jas displeja.' : '';
  if (det.hidden) { det.hidden = false; requestAnimationFrame(() => det.classList.add('on')); keepAwake(); }
}
function closeDetail() {
  if (det.hidden) return;
  det.classList.remove('on'); detId = null;
  setTimeout(() => { if (!det.classList.contains('on')) det.hidden = true; }, 280);
  try { wake && wake.release(); } catch (e) {} wake = null;
  render();
}
$('#dX').onclick = closeDetail;
$('#dEdit').onclick = () => { const c = cards.find(x => x.id === detId); c && openForm(c); };
$('#dFav').onclick = () => { const c = cards.find(x => x.id === detId); if (!c) return; c.fav = !c.fav; save(); openDetail(c.id, true); };
$('#dCopy').onclick = async () => {
  const c = cards.find(x => x.id === detId); if (!c) return;
  try { await navigator.clipboard.writeText(c.number); toast('Číslo skopírované'); } catch (e) { toast('Kopírovanie nie je dostupné'); }
};
// potiahnutie nadol zavrie detail
{ let y0 = null; det.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
  det.addEventListener('touchend', e => { if (y0 != null && e.changedTouches[0].clientY - y0 > 110) closeDetail(); y0 = null; }, { passive: true }); }

/* ---------- skenovanie ---------- */
const scan = $('#scan'), vid = $('#vid');
let onScan = null, onCancel = null, stream = null;
const ZXV = '2.2.4';
let zxReady = null;
// načíta WASM čítač kódov (zxing-cpp) – súbor sa cachuje v service workeri
function zx() {
  if (!window.ZXingWASM) return Promise.reject(new Error('nolib'));
  if (!zxReady) {
    zxReady = Promise.resolve(ZXingWASM.prepareZXingModule({ fireImmediately: true, overrides: { locateFile: (p, pre) => p.endsWith('.wasm') ? `https://cdn.jsdelivr.net/npm/zxing-wasm@${ZXV}/dist/reader/zxing_reader.wasm` : pre + p } }))
      .catch(e => { zxReady = null; throw e; });
  }
  return zxReady;
}
const ZXOPTS = { tryHarder: true, tryRotate: true, tryInvert: true, tryDownscale: true, maxNumberOfSymbols: 1, formats: [] };
function resultToCard(r) {
  let fmt = ZX2BWIP[r.format] || 'code128', text = r.text;
  if (fmt === 'databaromni' && /^\d{14}$/.test(text)) text = '(01)' + text;
  return { number: text, format: fmt };
}
const pickValid = list => (list || []).find(x => x.isValid && x.text);
let scanning = false, loopT = null;
function stopScan() {
  scanning = false; clearTimeout(loopT);
  try { stream && stream.getTracks().forEach(t => t.stop()); } catch (e) {}
  stream = null; vid.srcObject = null; scan.hidden = true; onScan = onCancel = null;
}
async function startScan(cb, cancel) {
  onScan = cb || (r => openForm(r));
  onCancel = cancel || null;
  scan.hidden = false; $('#sTorch').hidden = true; $('#sPad').hidden = false;
  $('#sMsg').textContent = 'Namier kameru na čiarový alebo QR kód.';
  if (!navigator.mediaDevices?.getUserMedia) { $('#sMsg').textContent = 'Kamera tu nie je dostupná. Použi fotku alebo zadaj číslo ručne.'; return; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    if (scan.hidden) { stream.getTracks().forEach(t => t.stop()); stream = null; return; }
    vid.srcObject = stream;
    await vid.play().catch(() => {});
    const track = stream.getVideoTracks()[0], caps = track.getCapabilities ? track.getCapabilities() : {};
    if (caps.torch) { $('#sTorch').hidden = false; $('#sPad').hidden = true; }
    if (caps.focusMode && caps.focusMode.includes('continuous')) track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
  } catch (e) {
    $('#sMsg').textContent = e && e.name === 'NotAllowedError'
      ? 'Prístup ku kamere je zamietnutý. Povoľ ho v Nastaveniach, alebo použi fotku.'
      : 'Kameru sa nepodarilo spustiť. Skús fotku alebo ručné zadanie.';
    return;
  }
  try { await zx(); } catch (e) { $('#sMsg').textContent = 'Skener sa nenačítal. Skontroluj pripojenie a skús znova.'; return; }
  scanning = true;
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d', { willReadFrequently: true });
  let n = 0;
  const tick = async () => {
    if (!scanning) return;
    const w = vid.videoWidth, h = vid.videoHeight;
    if (w && h) {
      // stred záberu (oblasť rámčeka) + každý 3. snímok celý záber
      const full = n++ % 3 === 2;
      const cw = full ? w : Math.round(w * .9), ch = full ? h : Math.round(Math.min(h, w * .9 / 1.2));
      const sx = (w - cw) / 2, sy = (h - ch) / 2, sc = Math.min(1, 1280 / Math.max(cw, ch));
      cv.width = Math.round(cw * sc); cv.height = Math.round(ch * sc);
      ctx.drawImage(vid, sx, sy, cw, ch, 0, 0, cv.width, cv.height);
      try {
        const hit = pickValid(await ZXingWASM.readBarcodes(ctx.getImageData(0, 0, cv.width, cv.height), ZXOPTS));
        if (hit && scanning) { vib(60); const r = resultToCard(hit), f = onScan; stopScan(); f && f(r); return; }
      } catch (e) {}
    }
    loopT = setTimeout(tick, 60);
  };
  tick();
}
let torch = false;
$('#sTorch').onclick = async () => { try { torch = !torch; await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch }] }); } catch (e) {} };
$('#sX').onclick = () => { const f = onCancel; stopScan(); f && f(); };
$('#sMan').onclick = () => { const f = onCancel; stopScan(); f ? f() : openForm({}); };
$('#sPhoto').onclick = () => { $('#fPhoto').click(); };

// dekódovanie z obrázka (fotka, screenshot)
async function decodeImage(file) {
  await zx();
  const hit = pickValid(await ZXingWASM.readBarcodes(file, ZXOPTS));
  if (!hit) throw new Error('notfound');
  return hit;
}
$('#fPhoto').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  const fromScan = !scan.hidden, cb = onScan || (r => openForm(r));
  toast('Hľadám kód na obrázku…');
  try {
    const r = resultToCard(await decodeImage(file));
    vib(60); if (fromScan) stopScan(); else if (!sheet.hidden) closeSheet();
    setTimeout(() => cb(r), fromScan ? 0 : 280);
    toast('Kód nájdený');
  } catch (err) {
    toast('Na obrázku sa kód nenašiel. Skús ostrejšiu fotku.');
  }
});

/* ---------- nastavenia, záloha ---------- */
function openSettings() {
  openSheet('Nastavenia', `
    <label class="f" for="sDef">Predvolená krajina pre nové karty</label>
    <select class="in" id="sDef">${COUNTRIES.map(k => `<option value="${k.c}"${k.c === prefs.defC ? ' selected' : ''}>${k.n} (${k.c})</option>`).join('')}</select>
    <label class="f">Záloha</label>
    <button class="opt" id="sExp"><span class="oi"><svg class="ico" viewBox="0 0 24 24"><path d="M12 15V3m-4 4 4-4 4 4"/><path d="M5 17v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2"/></svg></span><span><b>Exportovať karty</b><small>Uloží súbor .json, napr. do Súborov / iCloudu</small></span></button>
    <button class="opt" id="sImp"><span class="oi"><svg class="ico" viewBox="0 0 24 24"><path d="M12 3v12m-4-4 4 4 4-4"/><path d="M5 17v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2"/></svg></span><span><b>Importovať zo zálohy</b><small>Pridá karty, ktoré ešte nemáš</small></span></button>
    <button class="opt" id="sCopy"><span class="oi"><svg class="ico" viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg></span><span><b>Kopírovať zálohu ako text</b><small>Keď sťahovanie súboru nejde</small></span></button>
    <label class="f" for="sPaste">Vložiť zálohu ako text</label>
    <textarea class="in" id="sPaste" placeholder='[{"name":"…"}]'></textarea>
    <div class="acts"><button class="ghost" id="sPasteGo" style="flex:1">Importovať vložený text</button></div>
    <p style="color:var(--mut);font-size:13px;margin-top:22px">Karty sú uložené iba v tomto zariadení. ${cards.length} ${cards.length === 1 ? 'karta' : cards.length >= 2 && cards.length <= 4 ? 'karty' : 'kariet'}. Pravidelný export ťa chráni pred stratou dát.</p>`);
  $('#sDef').onchange = e => { prefs.defC = e.target.value; savePrefs(); };
  $('#sExp').onclick = exportData;
  $('#sImp').onclick = () => $('#fImport').click();
  $('#sCopy').onclick = async () => { try { await navigator.clipboard.writeText(JSON.stringify(cards)); toast('Záloha skopírovaná'); } catch (e) { toast('Kopírovanie nie je dostupné'); } };
  $('#sPasteGo').onclick = () => importText($('#sPaste').value);
}
async function exportData() {
  const name = `zlavkarty-${new Date().toLocaleDateString('sv')}.json`;
  const blob = new Blob([JSON.stringify({ app: 'zlavkarty', v: 1, cards }, null, 1)], { type: 'application/json' });
  try {
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Záloha kariet' }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Záloha stiahnutá');
}
function importText(txt) {
  let data;
  try { data = JSON.parse(txt); } catch (e) { return toast('Neplatný súbor zálohy'); }
  const list = Array.isArray(data) ? data : data && data.cards;
  if (!Array.isArray(list)) return toast('Neplatný súbor zálohy');
  let added = 0;
  for (const raw of list) {
    if (!raw || !raw.name || !raw.number) continue;
    const dup = cards.some(x => x.id === raw.id || (x.number === String(raw.number) && x.name === raw.name));
    if (dup) continue;
    cards.push({
      id: raw.id || uid(), name: String(raw.name), number: String(raw.number),
      format: FORMATS.some(f => f[0] === raw.format) && raw.format !== 'auto' ? raw.format : autoFormat(String(raw.number)),
      countries: (Array.isArray(raw.countries) ? raw.countries : [prefs.defC]).filter(c => COUNTRIES.some(k => k.c === c)),
      color: /^#[0-9a-f]{3,8}$/i.test(raw.color || '') ? raw.color : (storeColor(raw.name) || COLORS[0]),
      note: String(raw.note || ''), fav: !!raw.fav, uses: +raw.uses || 0, lastUsed: +raw.lastUsed || 0, created: +raw.created || Date.now()
    });
    added++;
  }
  cards.forEach(c => { if (!c.countries.length) c.countries = [prefs.defC]; });
  save(); closeSheet(); render();
  toast(added ? `Importované: ${added}` : 'Žiadne nové karty');
}
$('#fImport').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  importText(await f.text());
});

/* ---------- toast ---------- */
let tT = null;
function toast(msg, act, fn) {
  const t = $('#toast'), b = $('#tAct');
  $('#tMsg').textContent = msg;
  b.hidden = !act; b.textContent = act || '';
  b.onclick = () => { t.classList.remove('on'); fn && fn(); };
  t.classList.add('on'); clearTimeout(tT);
  tT = setTimeout(() => t.classList.remove('on'), act ? 5000 : 2200);
}

/* ---------- klávesy, štart ---------- */
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!scan.hidden) $('#sX').click(); else if (!sheet.hidden) closeSheet(); else if (!det.hidden) closeDetail();
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !det.hidden) keepAwake(); });

render();
// kódy sa kreslia až po načítaní knižnice – prekresli otvorený detail
window.addEventListener('load', () => { if (detId) openDetail(detId, true); });

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
}
}
