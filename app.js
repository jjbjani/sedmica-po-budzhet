{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const eur = n => n.toFixed(2).replace('.', ',') + ' €';
const icon = (id, cls) => `<svg${cls ? ` class="${cls}"` : ''} aria-hidden="true"><use href="#i-${id}"/></svg>`;
const MEALS = [['breakfast','Закуска'],['lunch','Обяд'],['dinner','Вечеря']];
const APPL = [['stove','Котлон'],['oven','Фурна'],['airfryer','Еър фрайър'],['pressure','Уред под налягане'],['multicooker','Мултикукър'],['microwave','Микровълнова'],['toaster','Тостер']];
// where each appliance sits on the kitchen picture (centre of its label, % of width and height)
// where each appliance is on the kitchen photo: [left, top, right, bottom] in % of the picture
const ARECT = {microwave:[17,12,43,28], toaster:[63,13,80,28], airfryer:[5,38,26,60], stove:[30,51,63,61], pressure:[59,42,81,59], multicooker:[81,35,99,52], oven:[30,63,65,95]};
const APN = {stove:'котлон', oven:'фурна', airfryer:'еър фрайър', pressure:'уред под налягане', multicooker:'мултикукър', microwave:'микровълнова', toaster:'тостер'};
const DIET = [['none','Всичко'],['vegetarian','Вегетарианско'],['vegan','Веган'],['nopork','Без свинско']];
const VIBES = [['quick','Бързо, до 30 мин.'],['onepan','В един съд'],['batch','Готви веднъж, яж два пъти'],['family','Любими на децата'],['comfort','Класики'],['light','Леко и свежо'],['fiber','Повече фибри'],['takeout','Като от ресторант']];
const ALLERGY = [['gluten','Глутен'],['dairy','Мляко'],['egg','Яйца'],['fish','Риба'],['nuts','Ядки'],['soy','Соя'],['mustard','Горчица'],['celery','Целина'],['sulphites','Сулфити'],['peanuts','Фъстъци'],['shellfish','Ракообразни'],['sesame','Сусам']];
const DIS_QUICK = [['pork','Свинско'],['fish','Риба'],['mince','Кайма'],['mushrooms','Гъби'],['zucchini','Тиквички'],['pepper','Чушки'],['cabbage','Зеле'],['lentils','Леща']];
const PAN_QUICK = ['oil','salt','spices','flour','sugar','rice','pasta','onion','garlic','eggs','potato','yogurt'];
const MEALNAME = {breakfast:'Закуска', lunch:'Обяд', dinner:'Вечеря', side:'Салата', dessert:'Десерт'};
const TIERS = [['auto','Според бюджета'],['cheap','Най-евтини'],['mid','Средни'],['premium','Качествени']];
const TIERNAME = {auto:'Според бюджета', cheap:'Най-евтини', mid:'Средни', premium:'Качествени'};
const TOPT = [[30,'До 30 мин.'],[45,'До 45 мин.'],[60,'До 1 час'],[0,'Без значение']];
const DAYFULL = ['Понеделник','Вторник','Сряда','Четвъртък','Петък','Събота','Неделя'];
const FAV_AT = 3;                       // a dish becomes a favourite after it is confirmed this many times
let D, cfg, res, ban = {}, seed = 7, timer, opts = null, confirmed = {}, nope = {}, chosen = {}, bought = {}, shopDays = null, wid = 1;
let view = 'menu', sheet = null, sub = null, dr = null, pd = null, homeTab = 'have', editQ = null, sumOpen = false, boughtOpen = false, favQ = '';

// ---- settings kept on this device
const saved = (() => { try { return JSON.parse(localStorage.getItem('budget-week') || 'null'); } catch (e) { return null; } })();
cfg = Object.assign({ city:'68134', chain:'Кауфланд', adults:2, kids:2, meals:{breakfast:false,lunch:false,dinner:true},
  days:[1,1,1,1,1,1,1], prep:false, appl:['stove','oven','airfryer'], diet:'none', dislikes:[], budget:50, strict:false, mode:'auto', n:2,
  vibes:[], allergies:[], stock:null, target:null, tk:2200, tp:90, tier:'auto', fday:-1, fguests:0, promoFirst:true, salad:false, desserts:0,
  dessertAny:false, tWeek:45, tWeekend:0, two:[], twoN:1, twoWho:'own', favDays:[], prepDays:{}, lunchDays:{} }, saved || {});
if (!cfg.chains || !cfg.chains.length) cfg.chains = [cfg.chain];
if (cfg.diet === 'nogluten') { cfg.diet = 'none'; if (!cfg.allergies.includes('gluten')) cfg.allergies.push('gluten'); }
if (!cfg.stock) { cfg.stock = {}; for (const k of cfg.pantrySel || []) cfg.stock[k] = null; }   // "at home" with quantities; null = enough
delete cfg.pantrySel;
function save() { try { localStorage.setItem('budget-week', JSON.stringify(cfg)); } catch (e) {} }

const spiceIds = () => Object.keys(D.ingredients).filter(k => D.ingredients[k].g === 'Подправки');
const ingName = k => k === 'pork' ? 'Свинско' : k === 'fish' ? 'Риба' : k === 'spices' ? 'Подправки' : D.ingredients[k].n;
const unitOf = k => k === 'spices' ? 'kg' : D.ingredients[k].u;
const qtyTxt = (unit, q) => unit === 'pc' ? `${Math.ceil(q - 1e-9)} бр.` : (q >= 1 ? (Math.round(q * 100) / 100 + (unit === 'l' ? ' л' : ' кг')) : (Math.round(q * 1000) + (unit === 'l' ? ' мл' : ' г'))).replace('.', ',');
function pcfg(tier) {
  const pantry = [], stock = {};
  for (const [k, v] of Object.entries(cfg.stock)) { if (v == null) pantry.push(...(k === 'spices' ? spiceIds() : [k])); else stock[k] = v; }
  return Object.assign({}, cfg, { pantry, stock, favs: favList().map(ridx).filter(i => i >= 0),
    festive: cfg.fday >= 0 && cfg.days[cfg.fday] ? [{ d: cfg.fday, guests: cfg.fguests }] : [],
    tier: tier || (cfg.tier === 'auto' ? res?.tierUsed || 'cheap' : cfg.tier) });
}
const chip = (group, type, val, label, on, cls) => `<label class="ch${cls ? ' ' + cls : ''}"><input type="${type}" name="${group}" value="${esc(val)}"${on ? ' checked' : ''}><span>${label}</span></label>`;
const tog = (name, on, label) => `<span class="tg"><input type="checkbox" name="${name}"${on ? ' checked' : ''} aria-label="${esc(label)}"><i></i></span>`;
const stepper = (id, v, label, cls) => `<div class="stp${cls ? ' ' + cls : ''}"><button type="button" data-st="${id}" data-d="-1" aria-label="${esc(label)}: по-малко">−</button><output aria-live="polite">${v}</output><button type="button" data-st="${id}" data-d="1" aria-label="${esc(label)}: повече">+</button></div>`;
const info = t => `<div class="info">${icon('info')}<span>${t}</span></div>`;
const hero = (img, alt) => `<div class="hero"><img src="img/${img}.jpg" alt="${esc(alt)}"></div>`;

// ---- the week kept on this device: dishes by slot key, confirmed and chosen ones, bought products
const PKEY = 'budget-week-plan', FKEY = 'budget-week-favs';
function weekStart(add) {
  const t = new Date(); t.setHours(12, 0, 0, 0); const wd = (t.getDay() + 6) % 7;
  t.setDate(t.getDate() + (wd === 0 ? 0 : 7 - wd) + (add || 0)); return t;
}
const fmtD = d => d.getDate() + '.' + String(d.getMonth() + 1).padStart(2, '0');
const rid = k => k === Planner.NONE ? null : D.recipes[k].id, ridx = id => id == null ? Planner.NONE : D.recipes.findIndex(r => r.id === id);
function snap() {
  const s = {}; if (!res || res.error) return s;
  res.meals.forEach((m, i) => { s[m.key] = { k: m.recipe, c: !!confirmed[i], ch: !!chosen[i], no: nope[i], ban: ban[i] }; });
  return s;
}
function unsnap(s) {
  confirmed = {}; chosen = {}; nope = {}; ban = {};
  res.meals.forEach((m, i) => { const x = s[m.key]; if (!x) return;
    if (x.k === m.recipe) { if (x.c) confirmed[i] = true; if (x.ch) chosen[i] = true; }
    if (x.no) nope[i] = x.no; if (x.ban) ban[i] = x.ban; });
}
function saveState() {
  if (!res || res.error) return;
  const s = snap(), o = {};
  for (const k in s) o[k] = { r: rid(s[k].k), c: s[k].c, ch: s[k].ch, no: (s[k].no || []).map(rid), ban: (s[k].ban || []).map(rid) };
  try { localStorage.setItem(PKEY, JSON.stringify({ v: 1, seed, wid, slots: o, bought, shopDays, week: fmtD(weekStart()) })); } catch (e) {}
}
function loadState() {
  try { const st = JSON.parse(localStorage.getItem(PKEY) || 'null'); if (!st || st.v !== 1) return null;
    const s = {}; for (const k in st.slots) { const x = st.slots[k], r = ridx(x.r); if (r < 0 && x.r != null) continue;
      s[k] = { k: r, c: x.c, ch: x.ch, no: (x.no || []).map(ridx).filter(v => v >= 0), ban: (x.ban || []).map(ridx).filter(v => v >= 0) }; }
    seed = st.seed || seed; wid = st.wid || 1; bought = st.bought || {}; shopDays = st.shopDays || null; return s;
  } catch (e) { return null; }
}
// ---- favourites: confirmed FAV_AT times (over any weeks), or marked with the heart
function favData() { try { return Object.assign({ log: {}, manual: [], off: [] }, JSON.parse(localStorage.getItem(FKEY) || '{}')); } catch (e) { return { log: {}, manual: [], off: [] }; } }
function favSave(f) { try { localStorage.setItem(FKEY, JSON.stringify(f)); } catch (e) {} }
function favCounts() { const c = {}; for (const v of Object.values(favData().log)) c[v] = (c[v] || 0) + 1; return c; }
function favList() { const f = favData(), c = favCounts(); return [...new Set([...f.manual, ...Object.keys(c).filter(k => c[k] >= FAV_AT)])].filter(k => !f.off.includes(k) && ridx(k) >= 0); }
function logConfirm(i, on) {
  const f = favData(), m = res.meals[i], key = wid + '|' + m.key;
  if (on && m.recipe !== Planner.NONE) f.log[key] = rid(m.recipe); else delete f.log[key];
  favSave(f);
}
function toggleFav(id) {
  const f = favData(), isFav = favList().includes(id);
  if (isFav) { f.manual = f.manual.filter(x => x !== id); if (!f.off.includes(id)) f.off.push(id); }
  else { f.off = f.off.filter(x => x !== id); if (!f.manual.includes(id)) f.manual.push(id); }
  favSave(f);
}

// how = 'keep' restrictions changed: every dish that still fits stays | 'choices' confirmed and chosen stay
//       'again' a new week: only confirmed stay | 'fresh' a new week from scratch, other dishes than last week | 'restore' the saved week
function run(how, savedSnap) {
  const prev = savedSnap || snap(), lockKey = {};
  for (const k in prev) { const x = prev[k];
    if (x.k === undefined) continue;
    if (how === 'restore' || how === 'keep' || (how === 'choices' && (x.c || x.ch)) || (how === 'again' && x.c)) lockKey[k] = x.k; }
  if (!cfg.days.some(Boolean) || !Object.values(cfg.meals).some(Boolean)) { res = { error: 'Изберете поне един ден и едно хранене в „План“.' }; return render(); }
  const banK = {}; if (how === 'fresh') { for (const k in prev) if (prev[k].k != null && prev[k].k >= 0) banK[k] = [prev[k].k]; }
  else if (how !== 'again') for (const k in prev) if (prev[k].ban || prev[k].no) banK[k] = [...(prev[k].ban || []), ...(prev[k].no || [])];
  const banI = sl => { const b = {}; sl.forEach((s, i) => { if (banK[s.key]) b[i] = banK[s.key]; }); return b; };
  let c;
  const go = (cc, o) => Planner.plan(D, cc, Object.assign({ seed, lockKey, ban: banI(Planner.slots(cc)) }, o));
  if (cfg.tier === 'auto') {
    for (const t of ['premium', 'mid', 'cheap']) { c = pcfg(t); res = go(c, { runs: t === 'cheap' ? 6 : 3 }); res.tierUsed = t; if (res.error || res.bill.total <= cfg.budget) break; }
  } else { c = pcfg(cfg.tier); res = go(c, {}); res.tierUsed = cfg.tier; }
  if (!res.error) {
    const n = res.slots.length, low = Planner.plan(D, Object.assign({}, c, { tier: 'cheap', cheapest: true, budget: 1e6, vibes: [], target: null, favDays: [] }), { seed: 3, runs: 3, iters: Math.min(4000, 300 * n) });
    if (!low.error && res.bill.total > cfg.budget && low.bill.total < res.bill.total && !Object.keys(lockKey).length) { res = low; res.tierUsed = 'cheap'; }
    res.floor = low.error ? res.bill.total : Math.min(low.bill.total, res.bill.total);
    unsnap(prev); if (how === 'again' || how === 'fresh') { chosen = {}; nope = {}; ban = {}; } if (how === 'fresh') confirmed = {};
  }
  refreshOpts(true); render();
}
// products, shops or what is at home changed: same dishes, new shopping list
function reprice() {
  if (!res || res.error) return run('keep');
  const floor = res.floor;
  if (cfg.tier === 'auto') { for (const t of ['premium', 'mid', 'cheap']) { const r = Planner.rescore(D, pcfg(t), res); r.tierUsed = t; res = r; if (r.bill.total <= cfg.budget) break; } }
  else { const tu = cfg.tier; res = Planner.rescore(D, pcfg(tu), res); res.tierUsed = tu; }
  res.floor = floor; refreshOpts(); render();
}
// "I choose": the whole ranked list per meal (opts[i]); shown[key] are the rows on screen
let shown = {}, cnt = {};
function refreshOpts(full) {
  if (res.error) { opts = null; return; }
  opts = Planner.ranking(D, pcfg(res.tierUsed), res);
  if (full) { shown = {}; cnt = {}; }
  res.meals.forEach((m, i) => { const L = opts[i]; if (!L) return;
    const want = cfg.mode === 'choose' ? (cnt[m.key] ?? cfg.n) : 1, ks = L.map(o => o.k), cur = (shown[m.key] || []).filter(k => ks.includes(k)).slice(0, want);
    for (const k of ks) { if (cur.length >= Math.min(want, ks.length)) break; if (!cur.includes(k)) cur.push(k); }
    if (m.recipe !== Planner.NONE && ks.includes(m.recipe) && !cur.includes(m.recipe)) cur[0] = m.recipe;
    shown[m.key] = cur; });
}
function step(i, p, dir) {
  const m = res.meals[i], ks = opts[i].map(o => o.k), cur = shown[m.key], from = cur[p];
  let j = ks.indexOf(from);
  for (let n = 0; n < ks.length; n++) { j = (j + dir + ks.length) % ks.length; if (!cur.includes(ks[j])) break; }
  if (cur.includes(ks[j])) return;
  cur[p] = ks[j];
  if (from === m.recipe) pick(i, ks[j]); else render();
}
// choose dish k for meal i; another day that has it and is not confirmed gets its next best dish
function pick(i, k) {
  const m = res.meals[i];
  setPick(i, k); chosen[i] = true;
  if (m.meal !== 'side' && m.meal !== 'dessert') res.meals.forEach((x, j) => {
    if (j === i || res.slots[j].from || x.recipe !== k || confirmed[j]) return;
    const L = Planner.ranking(D, pcfg(res.tierUsed), res)[j] || [];
    const used = new Set(res.pick), alt = L.find(o => o.k !== k && !used.has(o.k));
    if (alt) { setPick(j, alt.k); const sh = shown[x.key]; if (sh) { const q = sh.indexOf(k); if (q >= 0) sh[q] = alt.k; } }
  });
  refreshOpts(); render();
}
function setPick(i, k) {
  res.pick[i] = k; res.slots.forEach((t2, j) => { if (t2.from) res.pick[j] = res.pick[res.slots.indexOf(t2.from)]; });
  const floor = res.floor, tu = res.tierUsed; res = Planner.rescore(D, pcfg(tu), res); res.floor = floor; res.tierUsed = tu;
}
function dayKcal() {
  const day = {}; res.meals.forEach(m => { if (m.recipe !== Planner.NONE) day[m.d] = (day[m.d] || 0) + Planner.recipeFacts(D, D.recipes[m.recipe]).kcal; });
  const v = Object.values(day); return Math.round(v.reduce((a, x) => a + x, 0) / v.length);
}

// ---- navigation

// ---- navigation: Меню, План, Настройки are pages; Покупки and У дома slide up over them
function show(v, push) {
  if (v === 'shop' || v === 'home') return openSheet(v);
  closeSheet(true);
  view = v;
  for (const x of ['menu', 'plan', 'set', 'sub']) $('#v-' + x).hidden = x !== v;
  $('#hback').hidden = !(v === 'set' || v === 'sub'); $('#hsp').hidden = !$('#hback').hidden;
  if (v === 'plan') { pd = null; drawPlan(); }
  if (v === 'set') drawSet();
  if (v === 'sub') drawSub();
  tabs();
  if (push !== false) try { history.pushState({ v, sub }, ''); } catch (e) {}
  window.scrollTo(0, 0);
}
function tabs() {
  const cur = sheet || view;
  document.querySelectorAll('.tab').forEach(t => t.toggleAttribute('aria-current', false));
  const tb = document.querySelector(`.tab[data-tab="${cur}"]`); if (tb) tb.setAttribute('aria-current', 'page');
  placeBlob();
}
function placeBlob() {          // the orange circle slides to the current tab; the dark bar is cut out around it
  const nav = document.querySelector('.tabbar nav'), tb = nav && nav.querySelector('.tab[aria-current]');
  if (nav) nav.style.setProperty('--tx', tb ? (tb.offsetLeft + tb.offsetWidth / 2) + 'px' : '-200px');
}
window.addEventListener('resize', () => { const nav = document.querySelector('.tabbar nav'); nav.style.transition = 'none'; placeBlob(); nav.offsetWidth; nav.style.transition = ''; });
function openSheet(v) {
  if (sheet === v) return closeSheet();
  if (sheet) $('#v-' + sheet).classList.remove('open');
  sheet = v; $('#v-' + v).classList.add('open'); $('#v-' + v).removeAttribute('inert'); $('#scrim').classList.add('on');
  document.body.classList.add('sheet-on'); tabs();
  setTimeout(() => { const b = $('#v-' + v + ' .shc'); if (b) b.focus(); }, 320);
}
function closeSheet(quiet) {
  if (!sheet) return;
  $('#v-' + sheet).classList.remove('open'); $('#v-' + sheet).setAttribute('inert', ''); sheet = null;
  $('#scrim').classList.remove('on'); document.body.classList.remove('sheet-on'); if (!quiet) tabs();
}

// ---- render all views that show the week
function render() {
  drawMenu(); drawShop(); drawHome();
  saveState();
}
const dblOn = d => (cfg.prepDays || {})[d] != null ? cfg.prepDays[d] : cfg.prep;
const lunchOn = d => !!(cfg.lunchDays || {})[d];
const canDbl = m => !cfg.prep ? false : m.meal === 'dinner' ? !m.fest && !m.part && !m.leftover && m.d < 6 && cfg.days[m.d + 1]
  : m.meal === 'lunch' && !m.part && !m.leftover && cfg.meals.dinner && !(cfg.fday === m.d && cfg.days[cfg.fday]);
const dblState = m => m.meal === 'lunch' ? lunchOn(m.d) : !!dblOn(m.d);
const THUMB = {};          // no pictures on dishes: a generic photo would not show the real recipe
function drawMenu() {
  const el = $('#v-menu');
  if (res.error) { el.innerHTML = `<h1 class="title">Меню</h1><div class="empty">${esc(res.error)}</div>`; return; }
  const b = res.bill, eat = res.meals.reduce((a, m) => a + (m.recipe === Planner.NONE ? 0 : m.eat), 0), over = b.total > cfg.budget, pct = Math.round(b.total / cfg.budget * 100);
  const ppl = cfg.adults + cfg.kids, n2 = Math.max(1, Math.min(ppl - 1, cfg.twoN || 1));
  const own = (cfg.twoWho || 'own') === 'own', nn = own ? n2 : Math.max(1, cfg.twoN || 1), hum = n => `${n} ${n === 1 ? 'човек' : 'души'}`;
  const partnerNone = m => res.meals.some(x => x.key === m.key.replace(/\|0$/, '|1') && x.recipe === Planner.NONE);
  const mname = m => MEALNAME[m.meal] + ((cfg.two || []).includes(m.meal) && (ppl > 1 || !own) && !m.fest && m.meal !== 'side' && m.meal !== 'dessert'
    ? (m.part ? ` · второ ястие за ${hum(nn)}${own ? '' : ' (отделно)'}` : own && !partnerNone(m) ? ` · за ${hum(ppl - n2)}` : ` · за всички ${ppl}`) : '');
  const noneTxt = m => m.meal === 'side' ? 'Без салата' : m.meal === 'dessert' ? 'Без десерт' : m.part ? 'Без второ ястие' : 'Без ' + MEALNAME[m.meal].toLowerCase();
  const portions = (rr, mm) => (rr.sv || 4) > 4 ? rr.sv * Math.max(1, mm.eat / rr.sv) : (mm.cookFor || mm.eat);
  const facts = (rr, mm) => {
    const n = portions(rr, mm), dc = Planner.dishCost(D, pcfg(res.tierUsed), rr, n), ff = Planner.recipeFacts(D, rr), c = Planner.carbOf(D, rr), p = Planner.proteinOf(rr), ua = Planner.usedAppl(rr, cfg);
    const alts = rr.ap.map((a, j) => ua[j] && ua[j] !== a ? APN[ua[j]] : null).filter(Boolean);
    const cp = [rr.m === 'main' && c ? c : '', (rr.m === 'main' || rr.m === 'breakfast') && p && p !== c ? p : ''].filter(Boolean).map(x => x.replace(' и ', '/')).join(' · ');
    return `${icon('clock', 'mi')}${rr.t} мин · ${Math.round(ff.kcal)} kcal · ${eur(dc / n)}/порц.<br>общо ${eur(dc)}${cp ? ' · ' + cp : ''}${alts.length ? ' · в ' + alts.join(', ') : ''}`;
  };
  const thumb = (m, rr) => THUMB[m.meal] ? `<img class="th" src="img/${THUMB[m.meal]}.jpg" alt="">` : '';
  const byDay = {}; res.meals.forEach((m, i) => (byDay[m.d] ||= []).push([m, i]));
  const cooks = res.meals.map((m, i) => i).filter(i => !res.meals[i].leftover && res.meals[i].recipe !== Planner.NONE), nconf = cooks.filter(i => confirmed[i]).length;
  const favs = favList(), choose = cfg.mode === 'choose';
  const dblBtn = (m, i) => canDbl(m) ? `<button class="btn ghost sm${dblState(m) ? ' on' : ''}" type="button" data-dbl="${m.d}" data-dm="${m.meal}" aria-pressed="${dblState(m)}" title="${m.meal === 'lunch' ? 'Остатъкът е вечерята днес' : 'Остатъкът е обядът утре'}">${icon('box', 'bi')}Сготви двойно</button>` : '';
  const card = (m, i) => {
    const hd = (no, rc) => `<div class="mealh"><span class="mt">${icon(m.meal === 'side' ? 'salad' : m.meal === 'dessert' ? 'cake' : 'fork', 'mi')}<span>${m.fest ? `Празнична вечеря · ${String(Math.round(m.eat * 10) / 10).replace('.', ',')} порции` : mname(m)}</span></span>${no || rc ? `<span class="mb">${no ? `<button type="button" class="no" data-noside="${i}" aria-label="${noneTxt(m)}">Без</button>` : ''}${rc ? `<button type="button" class="rc" data-open="${i}">${icon('book')}Рецепта</button>` : ''}</span>` : ''}</div>`;
    const head = hd();
    if (m.recipe === Planner.NONE) return (m.leftover ? head + `<div class="mcard left"><span class="n">${noneTxt(m)}</span><span class="m">${m.meal === 'dinner' ? 'няма остатък от обяда' : 'няма остатък от вечерята'}</span></div>`
      : `<div class="mcard left nonec"><span class="nt"><span class="mh">${icon(m.meal === 'side' ? 'salad' : m.meal === 'dessert' ? 'cake' : 'fork', 'mi')}${m.fest ? 'Празнична вечеря' : mname(m)}</span><span class="n">${noneTxt(m)}</span></span><button class="btn ghost sm" type="button" data-addside="${i}">${icon('plus', 'bi')}Добави</button></div>`);
    const r = D.recipes[m.recipe];
    if (m.leftover) return head + `<div class="mcard left"><span class="n">${esc(r.n)}</span><span class="m">${m.batchOf != null ? 'от ' + DAYFULL[res.meals[m.batchOf].d].toLowerCase() : m.meal === 'dinner' ? 'обядът от днес, сготвен двойно' : 'вечерята от вчера, сготвена двойно'} · без готвене</span></div>`;
    const dbl = m.cookFor > m.eat + 0.01 && (r.sv || 4) > 4 ? `цяла тава, ${Math.round(m.cookFor)} порции` : '';
    if (opts && opts[i] && shown[m.key] && !confirmed[i]) {
      const L = shown[m.key], more = opts[i].length > L.length;
      return hd(!m.fest, true) + `<div class="pick">${L.map((k, p) => { const o = opts[i].find(x => x.k === k), rr = D.recipes[k], on = k === m.recipe, u = o.usedAt >= 0 ? res.meals[o.usedAt] : null;
        const pill = on ? (choose ? '<span class="badge sel">Избрано</span>' : '') : Math.abs(o.delta) < 0.005 ? '<span class="badge ok">същата цена</span>'
          : o.delta < 0 ? `<span class="badge ok">${icon('leaf', 'bi')}седмица −${eur(-o.delta)}</span>` : `<span class="badge warn">седмица +${eur(o.delta)}</span>`;
        const notes = [o.clash ? `${esc(o.clash)} и в съседен ден` : '', o.over ? 'над бюджета' : '', o.slow ? 'над времето' : '',
          u && !on ? `има го в ${DAYFULL[u.d].toLowerCase()}${confirmed[o.usedAt] ? ' (потвърдено)' : ' (ще се смени)'}` : '', favs.includes(rr.id) ? '♥ любима' : ''].filter(Boolean).join(' · ');
        return `<div class="opt${on && choose ? ' on' : ''}${THUMB[m.meal] ? ' wt' : ''}">${choose && L.length > 1 ? `<button type="button" class="x" data-xrow="${i}|${p}" aria-label="Махни ${esc(rr.n)} от вариантите">×</button>` : ''}
          <button type="button" class="body${choose ? '' : ' nox'}" data-choose="${i}" data-k="${k}" aria-pressed="${on}">${thumb(m, rr)}<span class="n">${esc(rr.n)}</span><span class="m">${facts(rr, m)}</span>${pill}${notes ? `<span class="m">${notes}</span>` : ''}</button>
          ${opts[i].length > 1 ? `<span class="arr"><button type="button" data-mv="${i}|${p}|-1" aria-label="Предишно ястие">${icon('back')}</button><button type="button" data-mv="${i}|${p}|1" aria-label="Следващо ястие">${icon('next')}</button></span>` : '<span></span>'}</div>`; }).join('')}
        ${dbl ? `<span class="hint">${dbl}</span>` : ''}
        ${canDbl(m) || (choose && more) ? `<div class="acts3">${dblBtn(m, i)}${choose && more ? `<button class="btn ghost sm" type="button" data-addrow="${i}">+ Още вариант</button>` : ''}</div>` : ''}
        ${choose ? `<button class="btn full" type="button" data-confirm="${i}">Потвърди избора</button>` : ''}</div>`;
    }
    return hd(false, true) + `<div class="mcard${confirmed[i] ? ' done' : ''}${m.fest ? ' fest' : ''}${THUMB[m.meal] ? ' row2' : ''}">${thumb(m, r)}<span><span class="n">${esc(r.n)}${favs.includes(r.id) ? ' <span style="color:var(--red)">♥</span>' : ''}</span>
      <span class="m">${facts(r, m)}${dbl ? '<br>' + dbl : ''}</span>${confirmed[i] ? `<span class="badge done">${icon('check', 'bi')}Потвърдено</span>` : ''}</span>
      ${canDbl(m) || confirmed[i] ? `<div class="acts3" style="grid-column:1/-1">${dblBtn(m, i)}${confirmed[i] ? `<button class="btn ghost sm" type="button" data-unconfirm="${i}">Промени</button>` : ''}</div>` : ''}</div>`;
  };
  el.innerHTML = `<div class="sum1" aria-live="polite">
      <div class="sh"><span class="ico">${icon('basket')}</span><span><b>За покупки</b><small>от ${eur(cfg.budget).replace(',00', '')} бюджет</small></span><span class="big">${eur(b.total)}</span></div>
      <div class="meter${over ? ' over' : ''}"><i style="width:${Math.min(100, pct)}%"></i><span>${pct}%</span></div>
      <div class="sf"><span>${over ? 'Над бюджета с ' + eur(b.total - cfg.budget) : 'Остават ' + eur(cfg.budget - b.total)}</span><button type="button" class="brk" data-brk="1" aria-expanded="${sumOpen}">Разбивка ${icon(sumOpen ? 'up' : 'next')}</button></div>
      ${sumOpen ? `<div class="stats"><span><b>${eur(b.total - b.waste)}</b>изяждате</span><a href="#" data-go="left"><b>${eur(b.waste)}</b>остават вкъщи</a><span><b>${eur(b.total / ppl / cfg.days.filter(Boolean).length)}</b>на човек на ден</span>
        <span><b>${String(Math.round(eat * 10) / 10).replace('.', ',')}</b>порции</span><span><b>${b.stores.length > 1 ? b.stores.length + ' магазина' : esc(b.stores[0] || cfg.chain)}</b>${esc(D.cities[cfg.city].name)}</span><span><b>${TIERNAME[res.tierUsed]}</b>продукти</span>${cfg.target ? `<span><b>${dayKcal()}</b>kcal на ден (цел ${cfg.target.kcal})</span>` : ''}</div>` : ''}</div>
    ${cooks.length ? `<div class="confbar"><span>${icon('check', 'mi')}<span><b>${nconf}/${cooks.length}</b> потвърдени</span></span>${nconf < cooks.length ? '<button class="btn" type="button" data-confirmall="1">Потвърди всички</button>' : ''}</div>` : ''}
    ${(res.dropped || []).length ? `<div class="empty">Няма ${res.dropped.map(x => x === 'side' ? 'салати' : 'десерти').join(' и ')}, които отговарят на ограниченията ви.</div>` : ''}
    ${(cfg.favDays || []).length ? `<div class="empty">♥ Само любими: ${cfg.favDays.length === 7 ? 'цялата седмица' : cfg.favDays.map(d => Planner.DAYS[d]).join(', ')}.</div>` : ''}
    ${Object.keys(byDay).map((d, j, all) => `<section class="day" aria-label="${DAYFULL[d]}"><h2 class="dayh"><span>${DAYFULL[d]}</span><small>ден ${j + 1} от ${all.length}</small></h2>` + byDay[d].map(([m, i]) => card(m, i)).join('') + '</section>').join('')}
    <button class="btn line full" type="button" data-newweek="1">${icon('cal', 'bi')}Нова седмица</button>`;
}
// usable cost of what is needed, at the price of the pack bought
function needCost(l) {
  if (l.byWeight || !l.packs) return l.pcs ? l.pay * l.qty / l.pcs : l.pay;
  return l.pay * (l.unit === 'pc' ? Math.ceil(l.qty - 1e-9) : l.qty) / (l.packs * l.size);
}
function drawShop() {
  const el = $('#shop-b');
  if (res.error) { el.innerHTML = '<div class="empty">Няма меню.</div>'; $('#bd-shop').hidden = true; return; }
  const sb = Planner.billFor(D, pcfg(res.tierUsed), res, shopDays), sig = shopDays ? shopDays.join('') : 'all', bk = l => sig + '|' + l.id, isB = l => !!bought[bk(l)];
  res.shop = sb;
  const buy = sb.lines.filter(l => l.kind !== 'pantry'), home = sb.lines.filter(l => l.kind === 'pantry'), todo = buy.filter(l => !isB(l)), done = buy.filter(isB);
  const SO = [sb.main, ...sb.stores.filter(s => s !== sb.main)], byStore = {}; todo.forEach(l => (byStore[l.ch] ||= []).push(l));
  const dd = s => s.slice(8, 10) + '.' + s.slice(5, 7);
  const promo = l => !l.promo ? '' : `<span class="tag pr">${!l.promoSince ? 'промоция' : l.promoSince === D.days[0] ? 'промоция поне от ' + dd(l.promoSince) : l.promoSince === D.date ? 'нова промоция от ' + dd(l.promoSince) : 'промоция от ' + dd(l.promoSince)}${l.regular && l.regular > l.pay + 0.005 ? ' · вместо ' + eur(l.regular) : ''}</span>`;
  const tags = l => [promo(l), l.kind === 'swap' ? `<span class="tag">замяна: ${esc(D.ingredients[l.swapTo].n)}</span>` : '', l.kind === 'guess' ? '<span class="tag">няма в данните на веригата · средна цена</span>' : '',
    l.kind === 'nosize' ? '<span class="tag">≈ грамажът не е в данните</span>' : '', l.kind === 'manual' ? '<span class="tag">≈ ръчна цена</span>' : ''].join(' ');
  const days = l => (l.days || []).length === cfg.days.filter(Boolean).length && !shopDays ? 'цялата седмица' : (l.days || []).map(d => Planner.DAYS[d]).join(', ');
  const packTxt = l => l.packs ? `${l.packs} × ${l.typical ? '≈' : ''}${qtyTxt(l.unit, l.size)}` : l.byWeight ? 'на тегло' : '';
  const line = l => `<div class="li${isB(l) ? ' got' : ''}"><input class="cb" type="checkbox" data-buy="${esc(bk(l))}"${isB(l) ? ' checked' : ''} aria-label="Купено: ${esc(l.name)}"><span class="nm">${esc(l.name)}</span><span class="pr">${eur(l.pay)}</span>
      <span class="q">Нужни <b>${qtyTxt(l.unit, l.qty)} = ${eur(needCost(l))}</b>${l.have ? ` (имате ${qtyTxt(l.unit, l.have)})` : ''} · купувате ${packTxt(l)}${l.product ? ': ' + esc(l.product) : ''} · за ${days(l)} ${tags(l)}</span>
      ${isB(l) ? '' : `<span class="ac end"><button class="btn ghost sm" type="button" data-have="${esc(l.id)}" data-q="${l.qty}">${icon('home', 'bi')}Имам го</button></span>`}</div>`;
  const paid = done.reduce((a, l) => a + l.pay, 0), on = cfg.days.map((v, d) => v ? d : -1).filter(d => d >= 0);
  $('#bd-shop').hidden = !todo.length; $('#bd-shop').textContent = todo.length;
  el.innerHTML = `<div class="daysel" role="group" aria-label="Пазаруване за дни"><button type="button" data-sall="1" aria-pressed="${!shopDays}">Цялата седмица</button>${on.map(d => `<button type="button" data-sday="${d}" aria-pressed="${!!shopDays && shopDays.includes(d)}">${Planner.DAYS[d]}</button>`).join('')}</div>
    ${SO.filter(s => byStore[s]).map(s => { const L = byStore[s].sort((a, c) => a.group.localeCompare(c.group) || c.pay - a.pay), sum = L.reduce((a, l) => a + l.pay, 0);
      return `<div class="storeh"><span><span class="sq">${esc(s[0])}</span>${esc(s)}${(D.asof || {})[s] ? `<small class="asof">цени към ${dd(D.asof[s])}</small>` : ''}</span><span>${eur(sum)}</span></div><div class="seglist">${L.map(line).join('')}</div>`; }).join('')}
    ${!todo.length && buy.length ? '<div class="empty">Всичко е купено.</div>' : ''}
    ${done.length ? `<button class="fold" type="button" data-bfold="1" aria-expanded="${boughtOpen}">${icon('check', 'mi')}Вече е купено (${done.length}) · ${eur(paid)}${icon(boughtOpen ? 'up' : 'down', 'chv')}</button>${boughtOpen ? `<div class="seglist">${done.map(line).join('')}</div>` : ''}` : ''}
    ${home.length ? `<div class="storeh sm"><span>${icon('home', 'mi')}Имате вкъщи · не се купуват</span></div><div class="seglist">${home.map(l => `<div class="li noc"><span class="nm">${esc(l.name)}</span><span></span>
        <span class="q">Нужни ${qtyTxt(l.unit, l.need)} · ${cfg.stock[l.id] != null ? 'имате ' + qtyTxt(l.unit, cfg.stock[l.id]) : 'количеството не е въведено'}</span>
        <span class="ac end"><button class="btn ghost sm" type="button" data-buyagain="${esc(l.id)}">${icon('list', 'bi')}Купи</button></span></div>`).join('')}</div>` : ''}
    <div class="card tot"><span class="t">Общо</span><span class="t">${eur(sb.total)}</span>${paid ? `<span>Купено</span><span>${eur(paid)}</span><span class="t">Остава да платите</span><span class="t">${eur(sb.total - paid)}</span>` : ''}
      <span>Изяждате от това</span><span>${eur(sb.total - sb.waste)}</span><span>Остават вкъщи продукти за</span><span>${eur(sb.waste)}</span></div>
    ${info(`${shopDays ? 'Само за ястията в избраните дни. ' : ''}${esc(D.cities[cfg.city].name)} · цени към ${esc(D.date.split('-').reverse().join('.'))}. Началото на промоцията е по архивите от ${dd(D.days[0])} до ${dd(D.days[D.days.length - 1])}; докога е, не е в данните.${Object.keys(D.asof || {}).length ? ' ' + Object.entries(D.asof).map(([c, d]) => `${esc(c)}: няма данни в последните архиви, цените са към ${dd(d)}.`).join(' ') : ''} „Имам го“ премества продукта в „У дома“.`)}
    <button class="btn line full" type="button" id="copy">Копирай некупеното</button>${done.length ? '<button class="btn ghost full" type="button" id="unbuy">Изчисти отметките</button>' : ''}`;
}
// what the week needs of each product (for "at home")
function weekNeed() { const n = {}; if (!res.error) for (const l of res.bill.lines) n[l.id] = l.need ?? l.qty; return n; }
function drawHome() {
  const el = $('#home-b'), st = Object.entries(cfg.stock), need = weekNeed();
  const lefts = res.error ? [] : res.bill.lines.filter(l => l.left > 1e-6 && l.kind !== 'pantry');
  const row = ([k, v]) => {
    const u = unitOf(k), ed = editQ === k, val = v == null ? '' : u === 'pc' ? Math.round(v) : Math.round(v * 1000);
    const nd = k === 'spices' ? null : need[k], short = nd != null && v != null && v < nd - 1e-9;
    const status = nd == null ? 'не се ползва тази седмица' : `нужни ${qtyTxt(u, nd)} · ${v == null ? 'въведете колко имате' : short ? `<b class="bad">не стига, купувате още ${qtyTxt(u, nd - v)}</b>` : '<b class="good">стига ✓</b>'}`;
    return `<div class="li noc"><span class="nm">${esc(ingName(k))}</span><span class="pr">${v == null ? '—' : 'имате ' + qtyTxt(u, v)}</span><span class="q">${status}</span>
      ${ed ? `<span class="ac qe"><label class="hint" for="qe">Имате</label><input id="qe" type="number" inputmode="decimal" min="0" value="${val}"><span>${u === 'pc' ? 'бр.' : u === 'l' ? 'мл' : 'г'}</span><button class="btn sm" type="button" data-qsave="${esc(k)}">Запази</button></span>`
        : `<span class="ac"><button class="btn ghost sm" type="button" data-qedit="${esc(k)}">${icon('scale', 'bi')}Количество</button><button class="btn ghost sm push" type="button" data-buyagain="${esc(k)}">${icon('list', 'bi')}Купи</button></span>`}</div>`;
  };
  el.innerHTML = `<div class="seg" role="tablist">${chip('htab', 'radio', 'have', 'Налични', homeTab === 'have')}${chip('htab', 'radio', 'left', 'Очаквани остатъци', homeTab === 'left')}</div>
    ${homeTab === 'have' ? `${st.length ? `<div class="seglist">${st.map(row).join('')}</div>` : '<div class="empty">Още нищо. Добавете продуктите, които имате, и те няма да се купуват.</div>'}
      ${info('Количеството се вади от покупките: имате 400 г ориз, трябват 1 кг, купувате 600 г. „Купи“ връща продукта в покупките. Менюто не се сменя.')}
      <div class="lab">${icon('plus', 'mi')}Бързо добавяне</div><div class="chips">${PAN_QUICK.filter(k => !(k in cfg.stock)).map(k => `<button class="btn ghost sm" type="button" data-addstock="${k}">+ ${esc(ingName(k))}</button>`).join('')}</div>
      <label class="lab" for="sq">${icon('search', 'mi')}Добави продукт</label><input class="inp" id="sq" type="search" placeholder="Търсете продукт…" autocomplete="off"><div class="chips" id="sres"></div>`
    : `${lefts.length ? `<div class="seglist">${lefts.map(l => `<div class="li noc"><span class="nm">${esc(l.name)}</span><span class="pr">${qtyTxt(l.unit, l.left)}</span>
        <span class="q">на стойност ${eur(l.pay * l.left / (l.packs ? l.packs * l.size : l.left + l.qty))} · остатък от опаковката</span></div>`).join('')}</div>` : '<div class="empty">Тази седмица не остават продукти.</div>'}
      ${info('Това ще остане след седмицата от купените опаковки. При „Нова седмица“ може да се прехвърли в „Налични“.')}`}`;
}
function search(q, taken, attr) {
  q = q.trim().toLowerCase(); if (q.length < 2) return '';
  return Object.keys(D.ingredients).filter(k => !taken.includes(k) && D.ingredients[k].n.toLowerCase().includes(q)).slice(0, 8)
    .map(k => `<button type="button" class="btn ghost sm" ${attr}="${k}">+ ${esc(D.ingredients[k].n)}</button>`).join('') || '<span class="hint">Няма такъв продукт в рецептите.</span>';
}
// ---- План: this week, edited as a draft (pd) and applied with one button
const PF = ['budget', 'days', 'meals', 'vibes', 'fday', 'fguests', 'salad', 'desserts', 'dessertAny', 'prep'];
function drawPlan() {
  if (!pd) { pd = {}; for (const k of PF) pd[k] = structuredClone(cfg[k]); }
  const fl = res && !res.error ? res.floor : null, dirty = PF.some(k => JSON.stringify(pd[k]) !== JSON.stringify(cfg[k]));
  const mx = Math.max(200, pd.budget), d0 = weekStart(), d6 = weekStart(6), MON = ['януари','февруари','март','април','май','юни','юли','август','септември','октомври','ноември','декември'];
  const sec = (id, ic, t, s, body) => `<details class="acc"${pOpen.has(id) ? ' open' : ''} data-acc="${id}"><summary>${icon(ic, 'ai')}<span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span>${icon('next', 'chev')}</summary><div class="accb">${body}</div></details>`;
  $('#v-plan').innerHTML = `<h1 class="title">План за седмицата</h1><p class="sub">${d0.getDate()}–${d6.getDate()} ${MON[d6.getMonth()]}</p>
    <div class="pcard"><div class="ph">${icon('coins', 'ai')}<b>Бюджет</b><label class="pill"><input id="pbud" type="number" inputmode="numeric" min="5" max="2000" value="${pd.budget}" aria-label="Бюджет в евро"> €</label></div>
      <input type="range" id="prange" min="15" max="${mx}" step="1" value="${pd.budget}" aria-label="Бюджет" style="--p:${(pd.budget - 15) / (mx - 15) * 100}%">
      ${fl != null ? `<p class="hint">${pd.budget < fl ? `Под най-евтината възможна седмица (${eur(fl)}).` : `Най-евтината седмица с тези настройки: ${eur(fl)}.`}</p>` : ''}</div>
    <div class="pcard"><div class="ph">${icon('cal', 'ai')}<b>Дни</b></div><div class="dayrow">${Planner.DAYS.map((l, i) => chip('pdays', 'checkbox', i, l, pd.days[i], 'sm')).join('')}</div></div>
    <div class="pcard"><div class="ph">${icon('fork', 'ai')}<b>Хранения</b></div><div class="grid3">${MEALS.map(([k, l]) => chip('pmeals', 'checkbox', k, l, pd.meals[k], 'sm')).join('')}</div></div>
    ${sec('style', 'chef', 'Стил на готвене', pd.vibes.length ? pd.vibes.length + ' избрани' : 'Предпочитания, не забрана', `<div class="chips">${VIBES.map(([k, l]) => chip('pvibes', 'checkbox', k, l, pd.vibes.includes(k), 'sm')).join('')}</div>`)}
    ${sec('fest', 'cloche', 'Празнична вечеря', pd.fday >= 0 ? `${DAYFULL[pd.fday]} · ${pd.fguests} гости` : 'Ден и гости', `<select class="inp sel" id="pfday" aria-label="Ден на празничната вечеря"><option value="-1">Няма</option>${DAYFULL.map((l, i) => `<option value="${i}"${pd.fday === i ? ' selected' : ''}>${l}</option>`).join('')}</select>
      ${pd.fday >= 0 ? `<div class="row"><b>Гости</b>${stepper('pfg', pd.fguests, 'Гости')}</div>` : ''}<p class="hint">По-скъпо ястие за специален ден: риба, телешко, агнешко, бонфиле.</p>`)}
    ${sec('sides', 'salad', 'Салати и десерти', [pd.salad ? 'салата' : '', pd.desserts ? pd.desserts + ' десерта' : ''].filter(Boolean).join(' · ') || 'Без', `<div class="row irow"><img src="img/x_salad.png" alt=""><b>Салата към вечерята</b>${tog('psalad', pd.salad, 'Салата към вечерята')}</div>
      <div class="row irow"><img src="img/x_dessert.png" alt=""><b>Десерт на седмица</b><span></span></div><div class="seg">${[[0,'Без'],[1,'1'],[2,'2'],[3,'3']].map(([k, l]) => chip('pdes', 'radio', k, l, pd.desserts === k)).join('')}</div>
      ${pd.desserts ? `<div class="row"><span><b>И в делнични дни</b><small>Иначе в събота и неделя.</small></span>${tog('pdany', pd.dessertAny, 'Десерти и в делнични дни')}</div>` : ''}`)}
    <div class="row irow"><img src="img/x_prep.png" alt=""><span><b>Готвене за два дни</b><small>Всяка вечеря става и обяд за утре. За отделен ден: „Сготви двойно“ в менюто.</small></span>${tog('pprep', pd.prep, 'Готвене за два дни')}</div>
    <button class="btn full" type="button" id="papply"${dirty ? '' : ' disabled'}>${dirty ? 'Приложи промените' : 'Няма промени'}</button>
    <button class="btn line full" type="button" data-newweek="1">${icon('cal', 'bi')}Нова седмица</button>`;
}
const pOpen = new Set();
function readPlan(e) {
  const t = e.target, n = t.name || t.id, all = nm => [...document.querySelectorAll(`#v-plan input[name=${nm}]:checked`)].map(i => i.value);
  if (n === 'pdays') { const d = all('pdays').map(Number); pd.days = Planner.DAYS.map((_, i) => d.includes(i) ? 1 : 0); }
  if (n === 'pmeals') { const m = all('pmeals'); pd.meals = { breakfast: m.includes('breakfast'), lunch: m.includes('lunch'), dinner: m.includes('dinner') }; }
  if (n === 'pvibes') pd.vibes = all('pvibes');
  if (n === 'pfday') pd.fday = +t.value;
  if (n === 'psalad') pd.salad = t.checked;
  if (n === 'pdes') pd.desserts = +t.value;
  if (n === 'pdany') pd.dessertAny = t.checked;
  if (n === 'pprep') { pd.prep = t.checked; }
  if (n === 'pbud' || n === 'prange') pd.budget = Math.max(5, Math.min(2000, Math.round(+t.value || pd.budget)));
  const y = window.scrollY; drawPlan(); window.scrollTo(0, y);
}
function applyPlan() {
  const ch = PF.filter(k => JSON.stringify(pd[k]) !== JSON.stringify(cfg[k]));
  for (const k of PF) cfg[k] = structuredClone(pd[k]);
  if (ch.includes('prep')) { cfg.prepDays = {}; cfg.lunchDays = {}; }
  save(); run(ch.every(k => k === 'budget' || k === 'vibes') ? 'choices' : 'keep'); show('menu');
}
// ---- settings: list and pages; a page edits a draft (dr) until "Запази промените"
const PAGES = {
  shops: { t: 'Магазини', img: 'shop_head', th: 'th_shop', sum: c => `${D.cities[c.city].name} · ${c.chains.join(', ')}` },
  home: { t: 'Домакинство', img: null, th: 'th_home', sum: c => `${c.adults} ${c.adults === 1 ? 'възрастен' : 'възрастни'} · ${c.kids} ${c.kids === 1 ? 'дете' : 'деца'}${c.two.length ? ' · две ястия' : ''}` },
  appl: { t: 'Уреди и време', img: null, th: 'th_appl', sum: c => `${c.appl.length} ${c.appl.length === 1 ? 'уред' : 'уреда'} · ${c.tWeek ? 'до ' + c.tWeek + ' мин.' : 'без ограничение'} в делник` },
  diet: { t: 'Хранене и ограничения', img: 'diet_head', th: 'th_diet', sum: c => `${DIET.find(x => x[0] === c.diet)[1]}${c.allergies.length ? ' · ' + c.allergies.length + ' алергии' : ''} · ${c.dislikes.length} нежелани` },
  kcal: { t: 'Калории и протеин', img: 'kcal_head', th: 'th_kcal', sum: c => c.target ? `${c.tk} kcal · ${c.tp} г за възрастен` : 'Без цел' },
  prod: { t: 'Продукти и избор', img: 'prod_head', th: 'th_prod', sum: c => `${TIERNAME[c.tier]} · ${c.mode === 'choose' ? c.n + ' варианта' : 'програмата избира'}` },
  favs: { t: 'Любими рецепти', img: null, th: null, sum: () => `${favList().length} любими` },
};
function drawSet() {
  $('#v-set').innerHTML = `<h1 class="title">Настройки</h1><p class="sub">Твоето домакинство и предпочитания.</p>${hero('set_head', 'Кухненски плот с буркани и растения')}
    ${Object.entries(PAGES).map(([k, p]) => `<button class="srow" type="button" data-page="${k}">${p.th ? `<img src="img/${p.th}.jpg" alt="">` : `<span class="ph">${icon('heart')}</span>`}<span><b>${p.t}</b><small>${esc(p.sum(cfg))}</small></span>${icon('next', 'chev')}</button>`).join('')}
    ${info('Настройките се пазят на това устройство.')}
    <button class="btn line full" type="button" id="rewiz">↻ Мини отново през въпросите</button>`;
}
// kitchen photo: tap an appliance to mark it; marked ones get a red outline and a red label
function applPic(sel, name) {
  return `<div class="apic"><img src="img/appl2.jpg" alt="Кухня с котлон, фурна, еър фрайър, микровълнова, тостер, мултикукър и уред под налягане">
    ${APPL.map(([k, l]) => { const [x0, y0, x1, y1] = ARECT[k]; return `<label class="ap" style="left:${x0}%;top:${y0}%;width:${x1 - x0}%;height:${y1 - y0}%"><input type="checkbox" name="${name}" value="${k}"${sel.includes(k) ? ' checked' : ''}><i></i><span${k === 'pressure' ? ' class="lt"' : k === 'multicooker' ? ' class="r"' : ''}>${l}</span></label>`; }).join('')}</div>`;
}
function drawSub() {
  const p = PAGES[sub], c = dr, el = $('#v-sub');
  let body = '';
  if (sub === 'shops') body = `<div class="row"><b>${icon('pin', 'mi')}Град</b><select class="inp sel" id="city" style="width:auto;min-width:170px" aria-label="Град">${Object.entries(D.cities).map(([k, x]) => `<option value="${k}"${k === c.city ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
      <div class="grid2">${Object.entries(D.cities[c.city].chains).map(([k, x]) => chip('chains', 'checkbox', k, `${esc(k)} · ${x.stores}`, c.chains.includes(k), 'cbx')).join('')}</div>
      ${info('Всеки продукт се избира там, където е по-изгоден. Числото е броят магазини с данни в града.')}
      <div class="row"><span><b>Първо промоции</b><small>При цена, близка до обичайния избор.</small></span>${tog('promo', c.promoFirst, 'Първо промоции')}</div>
      <div class="row"><span><b>Само продукти от данните на веригата</b><small>Изключва рецепти със съставки извън данните.</small></span>${tog('strict', c.strict, 'Само продукти от данните на веригата')}</div>`;
  if (sub === 'home') { const ppl = c.adults + c.kids, n = c.twoN, w = c.twoWho !== 'extra';
    body = `<div id="stbl">${tableSVG(c.adults, c.kids)}</div><div class="card" style="display:grid;gap:10px"><div class="row" style="border:0;padding:0;background:none"><b>${icon('users', 'mi')}Възрастни</b>${stepper('adults', c.adults, 'Възрастни')}</div>
      <div class="row" style="border:0;padding:0;background:none"><b>${icon('users', 'mi')}Деца</b>${stepper('kids', c.kids, 'Деца')}</div></div>
      <div class="lab">${icon('fork', 'mi')}Две различни ястия на</div><div class="grid4">${chip('two', 'checkbox', 'none', 'Няма', !c.two.length)}${MEALS.map(([k, l]) => chip('two', 'checkbox', k, l, c.two.includes(k))).join('')}</div>
      ${c.two.length ? `<div class="card" style="display:grid;gap:10px"><div class="row" style="border:0;padding:0;background:none"><b>Второто ястие е за</b><span style="display:flex;gap:8px;align-items:center">${stepper('twoN', n, 'Второто ястие е за')}${n === 1 ? 'човек' : 'души'}</span></div>
        <b>Кой е той?</b><div class="grid2">${chip('twowho', 'radio', 'own', 'От домакинството', w)}${chip('twowho', 'radio', 'extra', 'Отделно, не е от тях', !w)}</div></div>
        ${info(w ? `<b>Първото ястие е за ${Math.max(1, ppl - Math.min(n, ppl - 1))}, второто за ${Math.min(n, ppl - 1)}.</b> Ако второто е „Без“, първото е за всички ${ppl}.` : `<b>Първото ястие е за всички ${ppl}, второто за още ${n}.</b> Ако второто е „Без“, първото не се променя.`)}` : info('„Няма“: всички ядат едно и също.')}`; }
  if (sub === 'appl') body = `<p class="sub" style="margin-top:-6px">Натиснете уредите, които имате, направо на снимката.</p>${applPic(c.appl, 'appl')}
      <div class="lab">${icon('clock', 'mi')}В делник</div><div class="grid4">${TOPT.map(([k, l]) => chip('tweek', 'radio', k, l, c.tWeek === k)).join('')}</div>
      <div class="lab">${icon('clock', 'mi')}В събота и неделя</div><div class="grid4">${TOPT.map(([k, l]) => chip('twe', 'radio', k, l, c.tWeekend === k)).join('')}</div>
      ${info('По-дълги рецепти се предлагат само ако няма подходящи и се отбелязват.')}`;
  if (sub === 'diet') { const dq = DIS_QUICK.map(x => x[0]), dl = [...new Set([...dq, ...c.dislikes])];
    body = `<div class="lab">${icon('fork', 'mi')}Хранене</div><div class="grid2">${DIET.map(([k, l]) => chip('diet', 'radio', k, l, c.diet === k)).join('')}</div>
      <div class="lab">${icon('alert', 'mi')}Алергии <small>Рецептите с тях не се предлагат.</small></div><div class="grid3">${ALLERGY.map(([k, l]) => chip('al', 'checkbox', k, l, c.allergies.includes(k), 'cbx')).join('')}</div>
      ${info('Горчица: и в майонезата. Целина: в бульона на кубчета. Сулфити: във виното. В рецептите няма фъстъци, ракообразни и сусам.')}
      <div class="lab">${icon('thumb', 'mi')}Не обичам</div><div class="grid3">${dl.map(k => chip('dis', 'checkbox', k, esc(ingName(k)), c.dislikes.includes(k), 'cbx')).join('')}</div>
      <input class="inp" id="dq" type="search" placeholder="Търсете продукт…" autocomplete="off" aria-label="Търсете продукт, който не обичате"><div class="chips" id="dres"></div>`; }
  if (sub === 'kcal') body = `<div class="grid2">${chip('tmode', 'radio', 'none', 'Без цел', !c.target)}${chip('tmode', 'radio', 'target', 'Имам цел', !!c.target)}</div>
      ${c.target ? `<div class="card" style="display:grid;gap:8px"><b>${icon('flame', 'mi')}kcal на ден</b>${stepper('tk', c.tk, 'kcal на ден', 'wide')}</div><div class="card" style="display:grid;gap:8px"><b>${icon('muscle', 'mi')}Протеин, г на ден</b>${stepper('tp', c.tp, 'Протеин', 'wide')}</div>` : ''}
      ${info('Стойностите са за един възрастен. Децата получават по-малки порции.')}`;
  if (sub === 'prod') body = `<div class="lab">${icon('basket', 'mi')}Продукти</div><div class="grid2">${TIERS.map(([k, l]) => chip('tier', 'radio', k, l, c.tier === k)).join('')}</div>
      ${info(c.tier === 'auto' ? 'По-качествени продукти, докато бюджетът позволява.' : c.tier === 'cheap' ? 'Винаги най-евтиният продукт от групата.' : c.tier === 'mid' ? 'Продукти от средата на рафта.' : 'Продукти от горната част на рафта.')}
      <div class="lab">${icon('fork', 'mi')}Избор на ястия</div><div style="display:grid;gap:8px">${chip('mode', 'radio', 'auto', 'Програмата избира, аз сменям със стрелките', c.mode === 'auto', 'cbx')}${chip('mode', 'radio', 'choose', 'Аз избирам от няколко варианта', c.mode === 'choose', 'cbx')}</div>
      ${c.mode === 'choose' ? `<div class="lab">Брой предложения</div><div class="grid3">${[2, 3, 4].map(n => chip('nopt', 'radio', n, n + ' варианта', c.n === n)).join('')}</div>` : ''}`;
  if (sub === 'favs') { const fl = favList(), cn = favCounts(), q = favQ.trim().toLowerCase();
    const all = D.recipes.filter(r => !q || r.n.toLowerCase().includes(q)).sort((a, b) => fl.includes(b.id) - fl.includes(a.id) || a.n.localeCompare(b.n));
    const T = { breakfast: 'закуска', main: 'основно', side: 'салата', dessert: 'десерт' };
    body = `${info(`Натиснете името, за да видите рецептата, или ♥, за да я добавите или махнете. Ястие става любимо и само, когато го потвърдите ${FAV_AT} пъти. Любими сега: ${fl.length}.`)}
      <input class="inp" id="fq" type="search" placeholder="Търсете рецепта…" value="${esc(favQ)}" autocomplete="off" aria-label="Търсете рецепта">
      <div class="seglist">${all.map(r => { const on = fl.includes(r.id); return `<div class="li noc fav"><button class="nm recv" type="button" data-recview="${esc(r.id)}" aria-label="Виж рецептата: ${esc(r.n)}">${esc(r.n)}<small>${r.fest ? 'празнично' : T[r.m]} · ${r.t} мин${cn[r.id] ? ` · потвърдена ${cn[r.id]}×` : ''} · <u>виж рецептата</u></small></button>
        <button class="hb${on ? ' on' : ''}" type="button" data-togfav="${esc(r.id)}" aria-pressed="${on}" aria-label="${on ? 'Махни от любими' : 'Добави в любими'}: ${esc(r.n)}">${on ? '♥' : '♡'}</button></div>`; }).join('')}</div>`; }
  el.innerHTML = `<h1 class="title">${p.t}</h1>${p.img ? hero(p.img, p.t) : ''}${body}${sub === 'favs' ? '' : '<div class="sticky"><button class="btn full" type="button" id="subsave">✓ Запази промените</button></div>'}`;
}
function readSub(e) {
  const t = e.target, n = t.name || t.id, all = nm => [...document.querySelectorAll(`#v-sub input[name=${nm}]:checked`)].map(i => i.value);
  if (n === 'city') { dr.city = t.value; const chs = D.cities[dr.city].chains; dr.chains = dr.chains.filter(k => chs[k]); if (!dr.chains.length) dr.chains = [Object.keys(chs)[0]]; }
  if (n === 'chains') { const c = all('chains'); if (!c.length) { t.checked = true; return; } dr.chains = c; }
  if (n === 'promo') dr.promoFirst = t.checked;
  if (n === 'strict') dr.strict = t.checked;
  if (n === 'two') { if (t.value === 'none') dr.two = []; else { dr.two = all('two').filter(x => x !== 'none'); } }
  if (n === 'twowho') dr.twoWho = t.value;
  if (n === 'appl') { const a = all('appl'); dr.appl = a.length ? a : (t.checked = true, [t.value]); }
  if (n === 'tweek') dr.tWeek = +t.value;
  if (n === 'twe') dr.tWeekend = +t.value;
  if (n === 'diet') dr.diet = t.value;
  if (n === 'al') dr.allergies = all('al');
  if (n === 'dis') dr.dislikes = [...dr.dislikes.filter(k => !document.querySelector(`#v-sub input[name=dis][value="${k}"]`)), ...all('dis')];
  if (n === 'tmode') dr.target = t.value === 'target' ? { kcal: dr.tk, protein: dr.tp } : null;
  if (n === 'tier') dr.tier = t.value;
  if (n === 'mode') dr.mode = t.value;
  if (n === 'nopt') dr.n = +t.value;
  const y = window.scrollY; drawSub(); window.scrollTo(0, y);
}
const STEP = { adults: [1, 8, 1], kids: [0, 8, 1], twoN: [1, 15, 1], tk: [1200, 4000, 50], tp: [0, 250, 5] };
function saveSub() {
  const old = cfg; dr.chain = dr.chains[0]; if (dr.target) dr.target = { kcal: dr.tk, protein: dr.tp };
  cfg = dr; save();
  const ch = k => JSON.stringify(old[k]) !== JSON.stringify(cfg[k]);
  if (['city', 'adults', 'kids', 'two', 'twoN', 'twoWho', 'appl', 'diet', 'allergies', 'dislikes', 'strict'].some(ch)) run('keep');
  else if (['tWeek', 'tWeekend', 'target', 'tk', 'tp'].some(ch)) run('choices');
  else if (['chains', 'promoFirst', 'tier'].some(ch)) reprice();
  else if (['mode', 'n'].some(ch)) { refreshOpts(true); render(); }
  show('set');
}

let recView = null;   // recipe opened from Settings → Favourites (not from the menu)
function openRecipe(i, rid) {
  recView = rid || null;
  const r = rid ? D.recipes[ridx(rid)] : D.recipes[res.meals[i].recipe], m = rid ? { cookFor: r.sv || 4 } : res.meals[i];
  const f = Planner.recipeFacts(D, r), k = m.cookFor / (r.sv || 4), fav = favList().includes(r.id), cn = favCounts()[r.id] || 0;
  const q = (id, v) => { const u = D.ingredients[id].u, x = v * k; return u === 'pc' ? Math.ceil(x) + ' бр.' : Math.round(x * 1000) + (u === 'l' ? ' мл' : ' г'); };
  const ph = PHOTOS[r.id];
  $('#dlgb').innerHTML = `${ph ? `<img class="rph" src="${esc(ph)}" alt="${esc(r.n)}" width="900" height="675" decoding="async" onerror="this.remove()">` : ''}<h2 id="dlgt">${esc(r.n)}</h2>
    <div class="facts"><span>${r.t} мин.</span><span>${esc(r.cu)} кухня</span><span>${Math.round(f.kcal)} kcal · ${Math.round(f.p)} г протеин на порция</span></div>
    <p><button class="btn ${fav ? '' : 'ghost'} sm" type="button" data-fav="${esc(r.id)}" aria-pressed="${fav}">${fav ? '♥ В любими' : '♡ Добави в любими'}</button> <span class="hint">потвърдена ${cn} ${cn === 1 ? 'път' : 'пъти'}</span></p>
    ${Object.keys(r.alt || {}).length ? `<p class="hint">Може да се приготви и с ${Object.entries(r.alt).map(([a, b]) => b.map(x => APN[x]).join(' или ') + ' вместо ' + APN[a]).join('; ')}.</p>` : ''}
    <h3>Продукти за ${String(Math.round(m.cookFor * 10) / 10).replace('.', ',')} порции${(r.sv || 4) > 4 ? ' (цяла тава)' : ''}</h3>
    <ul>${Object.entries(r.ing).map(([id, v]) => `<li>${esc(D.ingredients[id].n)} — ${q(id, v)}</li>`).join('')}</ul>
    <h3>Приготвяне</h3><ol>${r.st.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <button class="btn full" type="button" id="close">Затвори</button>`;
  $('#dlg').classList.add('on'); $('#close').focus({ preventScroll: true });
  for (const el of [$('#dlg'), $('#dlgb'), $('#dlgb').parentElement]) if (el) el.scrollTop = 0;
}
// ---- new week: normal, all favourites, or chosen days from favourites; leftovers can go to "at home"
function openNewWeek() {
  const fl = favList(), lefts = res.error ? [] : res.bill.lines.filter(l => l.left > 1e-6 && l.kind !== 'pantry');
  $('#dlgb').innerHTML = `<h2 id="dlgt">Нова седмица</h2><p class="sub">Ново меню с други ястия, нов списък за покупки, отметките се изчистват.</p>
    <h3 class="nwh">За кои дни</h3><div class="chips" id="nwon">${Planner.DAYS.map((l, i) => chip('nwon', 'checkbox', i, l, cfg.days[i])).join('')}</div>
    <h3 class="nwh">Хранения</h3><div class="chips">${[['breakfast', 'Закуска'], ['lunch', 'Обяд'], ['dinner', 'Вечеря']].map(([k, l]) => chip('nwml', 'checkbox', k, l, cfg.meals[k])).join('')}</div>
    <h3 class="nwh">Ястия</h3>
    <div style="display:grid;gap:8px;margin:12px 0">${chip('nw', 'radio', 'normal', 'Обикновена седмица', true, 'cbx')}
      ${chip('nw', 'radio', 'all', `Цялата седмица от любими (${fl.length})`, false, 'cbx')}${chip('nw', 'radio', 'days', 'Някои дни само от любими', false, 'cbx')}</div>
    <div class="chips" id="nwdays" hidden>${Planner.DAYS.map((l, i) => chip('nwd', 'checkbox', i, l, false)).join('')}</div>
    ${fl.length < 3 ? info(`Имате ${fl.length} любими. Ястие става любимо, когато го потвърдите ${FAV_AT} пъти, или с ♥ в рецептата. С по-малко от 3 любими за хранене любимите се предпочитат, а останалото е обикновено меню.`) : ''}
    ${Object.keys(confirmed).length ? `<div class="row" style="margin-top:10px"><span><b>Запази потвърдените ястия</b><small>${Object.keys(confirmed).length} ястия остават същите</small></span>${tog('nwkeep', false, 'Запази потвърдените ястия')}</div>` : ''}
    ${lefts.length ? `<div class="row" style="margin-top:10px"><span><b>Остатъците → в „Налични“</b><small>${lefts.length} продукта от тази седмица</small></span>${tog('nwleft', true, 'Остатъците в Налични')}</div>` : ''}
    <p class="nwwarn" id="nwwarn" hidden>Изберете поне един ден и едно хранене.</p>
    <div class="grid2" style="margin-top:14px"><button class="btn ghost" type="button" id="close">Отказ</button><button class="btn" type="button" id="nwgo">Направи</button></div>`;
  $('#dlg').classList.add('on');
}
function newWeek() {
  const v = document.querySelector('#dlg input[name=nw]:checked').value, ds = [...document.querySelectorAll('#dlg input[name=nwd]:checked')].map(i => +i.value);
  const tl = document.querySelector('#dlg input[name=nwleft]');
  const on = [...document.querySelectorAll('#dlg input[name=nwon]:checked')].map(i => +i.value), ml = [...document.querySelectorAll('#dlg input[name=nwml]:checked')].map(i => i.value);
  if (!on.length || !ml.length) { const w = $('#nwwarn'); if (w) w.hidden = false; return; }
  cfg.days = Planner.DAYS.map((_, i) => on.includes(i)); for (const k of ['breakfast', 'lunch', 'dinner']) cfg.meals[k] = ml.includes(k);
  if (tl && tl.checked) for (const l of res.bill.lines) if (l.left > 1e-6 && l.kind !== 'pantry' && cfg.stock[l.id] !== null) cfg.stock[l.id] = (cfg.stock[l.id] || 0) + l.left;
  cfg.favDays = v === 'all' ? cfg.days.map((x, i) => x ? i : -1).filter(i => i >= 0) : v === 'days' ? ds.filter(i => cfg.days[i]) : [];
  save(); $('#dlg').classList.remove('on');
  const keep = document.querySelector('#dlg input[name=nwkeep]');
  seed += 101; wid += 1; bought = {}; shopDays = null; run(keep && keep.checked ? 'again' : 'fresh'); show('menu'); window.scrollTo(0, 0);
}

// ---- first visit: six questions

// ---- first visit: six questions
const WZ = 'budget-week-setup';
let wstep = 0;
const wAll = n => [...document.querySelectorAll(`#wiz input[name=${n}]:checked`)].map(i => i.value);
// the table photo with a place setting for every person; children get the smaller set with a cup
function tableSVG(a, k) {
  const n = Math.min(16, a + k), side = Math.min(n, 12), top = Math.ceil(side / 2), bot = side - top, ends = n - side;
  const L = 6, R = 94, T = 15, B = 85, per = Math.max(top, bot, 1), w = Math.min(26, (R - L) / per);
  const seats = [];
  for (let i = 0; i < Math.max(top, bot); i++) {
    if (i < top) seats.push([L + (R - L) * (i + .5) / top, T + w * .62, 180]);
    if (i < bot) seats.push([L + (R - L) * (i + .5) / bot, B - w * .62, 0]);
  }
  [[L + 4, 50, 90], [R - 4, 50, -90], [L + 4, 50, 90], [R - 4, 50, -90]].slice(0, ends).forEach(s => seats.push(s));
  return `<div class="tset" role="img" aria-label="Маса с ${a} ${a === 1 ? 'възрастен' : 'възрастни'} и ${k} ${k === 1 ? 'дете' : 'деца'}"><img src="img/table.jpg" alt="">
    ${seats.map(([x, y, r], i) => `<img class="pl" src="img/set_${i < a ? 'adult' : 'kid'}.png" alt="" style="left:${x}%;top:${y * 1.5 / 1.5}%;width:${(i < a ? w : w * .82) * .98}%;transform:translate(-50%,-50%) rotate(${r}deg)">`).join('')}</div>`;
}
function tableSVGold(a, k) {
  const n = Math.min(16, a + k), W = 400, H = 250, tx = 70, ty = 72, tw = 260, th = 106;
  const top = Math.min(6, Math.ceil(Math.min(n, 12) / 2)), bot = Math.min(6, Math.min(n, 12) - top), ends = n - top - bot, pos = [];
  for (let i = 0; i < top; i++) pos.push([tx + tw * (i + .5) / top, ty + 24, 0]);
  for (let i = 0; i < bot; i++) pos.push([tx + tw * (i + .5) / bot, ty + th - 24, 180]);
  const E = [[tx + 24, ty + th / 2, 270], [tx + tw - 24, ty + th / 2, 90], [tx + 24, ty + th / 2 - 30, 270], [tx + tw - 24, ty + th / 2 - 30, 90]];
  for (let i = 0; i < ends; i++) pos.push(E[i]);
  const plate = ([x, y, r], i) => { const kid = i >= a, R = kid ? 16 : 22;
    return `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-22" y="-62" width="44" height="26" rx="8" fill="#c98b52" opacity=".55"/>
      <circle r="${R}" fill="#fff" stroke="#e6d6c3" stroke-width="2"/><circle r="${R - 6}" fill="${kid ? '#fde3c3' : '#f7efe4'}"/>
      ${kid ? '<circle cx="21" cy="-8" r="6" fill="#fff" stroke="#e6d6c3" stroke-width="1.5"/>' : `<path d="M-${R + 7} -12v24M${R + 7} -12v24" stroke="#9a8a7c" stroke-width="2.4" stroke-linecap="round"/>`}</g>`; };
  return `<svg class="tbl" viewBox="0 0 ${W} ${H}" role="img" aria-label="Маса с ${a} ${a === 1 ? 'възрастен' : 'възрастни'} и ${k} ${k === 1 ? 'дете' : 'деца'}">
    <rect width="${W}" height="${H}" rx="18" fill="#f3e3cf"/><rect x="${tx - 4}" y="${ty + 6}" width="${tw + 8}" height="${th}" rx="20" fill="#b9814a" opacity=".35"/>
    <rect x="${tx}" y="${ty}" width="${tw}" height="${th}" rx="18" fill="#dcae78"/><path d="M${tx + 14} ${ty + 30}h${tw - 28}M${tx + 14} ${ty + 58}h${tw - 28}M${tx + 14} ${ty + 86}h${tw - 28}" stroke="#c99863" stroke-width="2" opacity=".6"/>
    <g transform="translate(${W / 2} ${ty + th / 2})"><circle r="11" fill="#fff" opacity=".9"/><path d="M-4 -2c2-6 6-6 8 0M0 -8v-6" stroke="#5f8f3a" stroke-width="2.5" fill="none" stroke-linecap="round"/></g>
    ${pos.map(plate).join('')}</svg>`;
}
// the meals photo: tap a dish; picked ones get a red outline
const MREG = { breakfast: [0, 4, 34, 98], lunch: [35, 18, 61, 88], dinner: [62, 6, 99.5, 98] };
const xrow = (img, name, on, title, sub) => `<div class="row irow"><img src="img/${img}.png" alt=""><span><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${tog(name, on, title)}</div>`;
const WSTEPS = [
  { h: 'Къде пазаруваш?', b: () => `${hero('w1', 'Пазарска торба с продукти')}
      <div class="row"><b>${icon('pin', 'mi')}Град</b><select class="inp sel" id="wcity" style="width:auto;min-width:170px" aria-label="Град">${Object.entries(D.cities).map(([k, c]) => `<option value="${k}"${k === cfg.city ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
      <div class="lab" style="font-size:24px">${icon('store', 'ai')}Магазини</div><div class="grid2" id="wch">${wChains()}</div>
      <p class="hint" style="text-align:center"><b style="color:var(--ink)">Можеш да избереш няколко магазина.</b><br>Всеки продукт се избира там, където е по-изгоден.</p>`,
    read: () => { cfg.city = $('#wcity').value; const c = wAll('wchains'); cfg.chains = c.length ? c : [Object.keys(D.cities[cfg.city].chains)[0]]; cfg.chain = cfg.chains[0]; } },
  { h: 'Колко сте вкъщи?', b: () => `<div id="wtbl">${tableSVG(cfg.adults, cfg.kids)}</div>
      <div class="row"><b>${icon('users', 'mi')}Възрастни</b>${stepper('adults', cfg.adults, 'Възрастни', 'solid')}</div><div class="row"><b>${icon('child', 'mi')}Деца</b>${stepper('kids', cfg.kids, 'Деца', 'solid')}</div>
      <p class="hint" style="text-align:center">Децата получават по-малки порции.</p>`, read: () => {} },
  { h: 'Кои хранения да планираме?', b: () => `<div class="mpic"><img src="img/w3.jpg" alt="Закуска, супа и вечеря на кухненска маса">${MEALS.map(([k, l]) => { const [x0, y0, x1, y1] = MREG[k];
        return `<label class="ap" style="left:${x0}%;top:${y0}%;width:${x1 - x0}%;height:${y1 - y0}%"><input type="checkbox" name="wmeals" value="${k}"${cfg.meals[k] ? ' checked' : ''}><i></i><span class="top">${l}</span></label>`; }).join('')}</div>
      <div class="lab">${icon('cal', 'mi')}Дни</div><div class="dayrow">${Planner.DAYS.map((l, i) => chip('wdays', 'checkbox', i, l, cfg.days[i], 'sm')).join('')}</div>
      <div class="lab">Още</div>${xrow('x_salad', 'wsalad', cfg.salad, 'Салата към вечерята')}${xrow('x_prep', 'wprep', cfg.prep, 'Вечерята става и обяд за утре')}
      <div class="row irow"><img src="img/x_dessert.png" alt=""><b>Десерт на седмица</b><span></span></div><div class="seg">${[[0,'Без'],[1,'1'],[2,'2'],[3,'3']].map(([k, l]) => chip('wdes', 'radio', k, l, cfg.desserts === k)).join('')}</div>`,
    read: () => { const m = wAll('wmeals'); cfg.meals = { breakfast: m.includes('breakfast'), lunch: m.includes('lunch'), dinner: m.includes('dinner') || !m.length };
      const d = wAll('wdays').map(Number); cfg.days = Planner.DAYS.map((_, i) => d.length ? (d.includes(i) ? 1 : 0) : 1);
      cfg.salad = wAll('wsalad').length > 0; cfg.prep = wAll('wprep').length > 0; cfg.desserts = +(wAll('wdes')[0] || 0); } },
  { h: 'С какво готвиш?', b: () => `<p class="sub" style="margin-top:-8px">Натисни уредите, които имаш.</p>${applPic(cfg.appl, 'wappl')}
      <div class="lab">${icon('clock', 'mi')}Колко време имаш за готвене в делник?</div><div class="grid4">${TOPT.map(([k, l]) => chip('wtime', 'radio', k, l, cfg.tWeek === k)).join('')}</div>`,
    read: () => { const a = wAll('wappl'); cfg.appl = a.length ? a : ['stove']; cfg.tWeek = +(wAll('wtime')[0] || 0); } },
  { h: 'Има ли нещо, което не ядеш?', b: () => { const dq = DIS_QUICK.map(x => x[0]), extra = cfg.dislikes.filter(k => !dq.includes(k));
      return `${hero('w5', 'Зеленчуци, хляб, мляко и яйца')}
      <div class="lab">${icon('fork', 'mi')}Хранене</div><div class="grid2">${DIET.map(([k, l]) => chip('wdiet', 'radio', k, l, cfg.diet === k)).join('')}</div>
      <div class="lab">${icon('alert', 'mi')}Алергии <small>Отбележи алергиите си.</small></div><div class="grid3">${ALLERGY.map(([k, l]) => chip('wal', 'checkbox', k, l, cfg.allergies.includes(k), 'cbx')).join('')}</div>
      <div class="lab">${icon('thumb', 'mi')}Не обичам</div><div class="grid4">${DIS_QUICK.map(([k, l]) => chip('wdis', 'checkbox', k, `<img src="img/dis_${k}.jpg" alt=""><b>${l}</b>`, cfg.dislikes.includes(k), 'pic')).join('')}</div>
      ${extra.length ? `<div class="chips">${extra.map(k => `<button class="btn sm" type="button" data-wundis="${k}">× ${esc(ingName(k))}</button>`).join('')}</div>` : ''}
      <label class="lab" for="wdq">${icon('plus', 'mi')}Добави още</label><input class="inp" id="wdq" type="search" placeholder="Търсете продукт, напр. маслини…" autocomplete="off"><div class="chips" id="wdres"></div>`; },
    read: () => { cfg.diet = wAll('wdiet')[0] || 'none'; cfg.allergies = wAll('wal');
      const q = DIS_QUICK.map(x => x[0]); cfg.dislikes = [...cfg.dislikes.filter(k => !q.includes(k)), ...wAll('wdis')]; } },
  { h: 'Какъв е бюджетът и кой избира ястията?', b: () => `${hero('w6', 'Кошница със зеленчуци, тефтер и портмоне')}
      <div class="lab">${icon('coins', 'mi')}Бюджет за седмицата</div><div class="row" style="padding:6px 14px"><input class="inp" id="wbud" type="number" inputmode="numeric" min="10" max="2000" value="${cfg.budget}" aria-label="Бюджет за седмицата в евро" style="border:0;font-size:30px;font-weight:700;padding:0"><b style="font-size:26px">€</b></div>
      <div class="grid4" style="grid-template-columns:repeat(5,1fr)">${[40, 60, 80, 100, 150].map(v => `<button class="btn ghost sm" type="button" data-wb="${v}">${v} €</button>`).join('')}</div>
      <div class="lab">Кой избира ястията?</div>
      <button type="button" class="mcho" role="radio" data-wmode="choose" aria-checked="${cfg.mode === 'choose'}"><img src="img/mode_choose.png" alt=""><span><b>Аз избирам от няколко варианта</b><small>За всяко хранене 2–4 предложения; махаш излишните и потвърждаваш.</small></span><span class="bx"></span></button>
      <button type="button" class="mcho" role="radio" data-wmode="auto" aria-checked="${cfg.mode === 'auto'}"><img src="img/mode_auto.png" alt=""><span><b>Програмата избира, аз сменям</b><small>По едно ястие на хранене; със стрелките минаваш на друго.</small></span><span class="bx"></span></button>`,
    read: () => { cfg.budget = Math.max(10, Math.min(2000, Math.round(+$('#wbud').value || 60))); } },
];
function wChains() { return Object.entries(D.cities[cfg.city].chains).map(([k, c]) => chip('wchains', 'checkbox', k, `<em style="display:grid;text-align:left;font-style:normal"><b style="font-size:18px">${esc(k)}</b><small style="font-weight:400">${c.stores} обекта</small></em>`, cfg.chains.includes(k), 'cbx')).join(''); }
function wizShow(i) {
  wstep = i; const s = WSTEPS[i];
  $('#wizpg').style.width = ((i + 1) / WSTEPS.length * 100) + '%';
  $('#wizst').textContent = `Стъпка ${i + 1} от ${WSTEPS.length}`;
  $('#wizq').innerHTML = `<h2 id="wizh">${esc(s.h)}</h2>` + s.b();
  $('#wizback').style.visibility = i ? 'visible' : 'hidden'; $('#wizprev').hidden = !i; document.querySelector('.wnav').classList.toggle('first', !i);
  $('#wiznext').textContent = i === WSTEPS.length - 1 ? 'Покажи менюто' : 'Напред →';
  $('#wiz').classList.add('on'); $('#wiz').scrollTop = 0; document.body.style.overflow = 'hidden';
}
function wizEnd() {
  try { localStorage.setItem(WZ, '1'); localStorage.removeItem(PKEY); } catch (e) {}
  $('#wiz').classList.remove('on'); document.body.style.overflow = '';
  save(); run('keep', {}); show('menu');
}

// ---- events
function wire() {
  document.querySelector('.tabbar').addEventListener('click', e => { const t = e.target.closest('[data-tab]'); if (t) show(t.dataset.tab); });
  $('#hgear').addEventListener('click', () => show('set'));
  $('#logo').addEventListener('click', e => { e.preventDefault(); show('menu'); });
  $('#hback').addEventListener('click', () => show(view === 'sub' ? 'set' : 'menu'));
  $('#scrim').addEventListener('click', () => closeSheet());
  document.querySelectorAll('.shc').forEach(b => b.addEventListener('click', () => closeSheet()));
  window.addEventListener('popstate', e => { const s = e.state; if (!s) return; sub = s.sub; if (s.v === 'sub' && !dr) dr = structuredClone(cfg); show(s.v, false); });
  // menu
  $('#v-menu').addEventListener('click', e => {
    const g = a => e.target.closest(`[data-${a}]`), go = g('go');
    if (go) { e.preventDefault(); homeTab = 'left'; drawHome(); return openSheet('home'); }
    if (g('brk')) { sumOpen = !sumOpen; return drawMenu(); }
    if (g('newweek')) return openNewWeek();
    const xr = g('xrow'), ar = g('addrow'), mv = g('mv'), o = g('open'), ns = g('noside'), as = g('addside'), c = g('choose'), ok = g('confirm'), un = g('unconfirm'), all = g('confirmall'), db = g('dbl');
    if (db) { const d = +db.dataset.dbl;
      if (db.dataset.dm === 'lunch') cfg.lunchDays = Object.assign({}, cfg.lunchDays, { [d]: !lunchOn(d) });
      else cfg.prepDays = Object.assign({}, cfg.prepDays, { [d]: !dblOn(d) });
      save(); return run('keep'); }
    if (xr) { const [i, p] = xr.dataset.xrow.split('|').map(Number), m = res.meals[i], cur = shown[m.key], k = cur[p];
      cur.splice(p, 1); cnt[m.key] = cur.length; if (k === m.recipe) return pick(i, cur[0]); return render(); }
    if (ar) { const i = +ar.dataset.addrow, m = res.meals[i], cur = shown[m.key], nx = opts[i].find(x => !cur.includes(x.k)); if (nx) { cur.push(nx.k); cnt[m.key] = cur.length; } return render(); }
    if (mv) { const [i, p, d] = mv.dataset.mv.split('|').map(Number); return step(i, p, d); }
    if (o) return openRecipe(+o.dataset.open);
    if (ns) { const i = +ns.dataset.noside; delete confirmed[i]; logConfirm(i, false); chosen[i] = true; setPick(i, Planner.NONE); refreshOpts(); return render(); }
    if (as) { const i = +as.dataset.addside, L = Planner.ranking(D, pcfg(res.tierUsed), res)[i] || [], used = new Set(res.pick), x = L.find(y => !used.has(y.k)) || L[0]; if (x) return pick(i, x.k); return render(); }
    if (c) return pick(+c.dataset.choose, +c.dataset.k);
    if (ok) { const i = +ok.dataset.confirm; confirmed[i] = true; logConfirm(i, true); refreshOpts(); return render(); }
    if (un) { const i = +un.dataset.unconfirm; delete confirmed[i]; logConfirm(i, false); refreshOpts(); return render(); }
    if (all) { res.meals.forEach((m, i) => { if (!m.leftover && m.recipe !== Planner.NONE && !confirmed[i]) { confirmed[i] = true; logConfirm(i, true); } }); refreshOpts(); return render(); }
  });
  // shopping list
  $('#v-shop').addEventListener('click', async e => {
    const g = a => e.target.closest(`[data-${a}]`), sd = g('sday'), sa = g('sall'), hv = g('have'), ba = g('buyagain');
    if (g('bfold')) { boughtOpen = !boughtOpen; return drawShop(); }
    if (sa) { shopDays = null; return render(); }
    if (sd) { const d = +sd.dataset.sday; shopDays = shopDays ? (shopDays.includes(d) ? shopDays.filter(x => x !== d) : [...shopDays, d].sort()) : [d]; if (!shopDays.length) shopDays = null; return render(); }
    if (hv) { const id = hv.dataset.have; cfg.stock[id] = (cfg.stock[id] || 0) + +hv.dataset.q; save(); return reprice(); }
    if (ba) return buyAgain(ba.dataset.buyagain);
    if (e.target.id === 'unbuy') { const sig = shopDays ? shopDays.join('') : 'all'; for (const k in bought) if (k.startsWith(sig + '|')) delete bought[k]; return render(); }
    if (e.target.id !== 'copy') return;
    const b = res.shop, sig = shopDays ? shopDays.join('') : 'all', st = [b.main, ...b.stores.filter(s => s !== b.main)], L = b.lines.filter(l => l.kind !== 'pantry' && !bought[sig + '|' + l.id]);
    const txt = st.map(s => `${s}:\n` + L.filter(l => l.ch === s).map(l => `  ${l.name}: ${l.product || ''}${l.packs ? ' × ' + l.packs : ''} — ${eur(l.pay)}${l.promo ? ' (промоция)' : ''}`).join('\n')).join('\n\n') + `\n\nОбщо: ${eur(L.reduce((a, l) => a + l.pay, 0))}`;
    try { await navigator.clipboard.writeText(txt); e.target.textContent = 'Копирано'; } catch (err) { e.target.textContent = 'Копирането не е позволено'; }
  });
  $('#v-shop').addEventListener('change', e => { const k = e.target.dataset.buy; if (!k) return; if (e.target.checked) bought[k] = 1; else delete bought[k]; render(); });
  // at home
  $('#v-home').addEventListener('change', e => { if (e.target.name === 'htab') { homeTab = e.target.value; drawHome(); } });
  $('#v-home').addEventListener('input', e => { if (e.target.id === 'sq') $('#sres').innerHTML = search(e.target.value, Object.keys(cfg.stock), 'data-addstock'); });
  $('#v-home').addEventListener('click', e => {
    const g = a => e.target.closest(`[data-${a}]`), ad = g('addstock'), qe = g('qedit'), qs = g('qsave'), ba = g('buyagain');
    if (ad) { cfg.stock[ad.dataset.addstock] = null; editQ = ad.dataset.addstock; save(); reprice(); const x = $('#qe'); if (x) x.focus(); return; }
    if (qe) { editQ = qe.dataset.qedit; drawHome(); const x = $('#qe'); if (x) x.focus(); return; }
    if (qs) { const k = qs.dataset.qsave, v = $('#qe').value.trim(), u = unitOf(k); cfg.stock[k] = v === '' ? null : Math.max(0, +v.replace(',', '.') / (u === 'pc' ? 1 : 1000)); editQ = null; save(); return reprice(); }
    if (ba) return buyAgain(ba.dataset.buyagain);
  });
  // plan
  $('#v-plan').addEventListener('change', e => { if (e.target.id !== 'prange') readPlan(e); });
  $('#v-plan').addEventListener('input', e => { if (e.target.id === 'prange') { pd.budget = +e.target.value; $('#pbud').value = pd.budget; e.target.style.setProperty('--p', (pd.budget - 15) / (+e.target.max - 15) * 100 + '%'); const b = $('#papply'); b.disabled = false; b.textContent = 'Приложи промените'; } });
  $('#v-plan').addEventListener('toggle', e => { const d = e.target.closest('[data-acc]'); if (d) { if (d.open) pOpen.add(d.dataset.acc); else pOpen.delete(d.dataset.acc); } }, true);
  $('#v-plan').addEventListener('click', e => {
    const g = a => e.target.closest(`[data-${a}]`), st = g('st');
    if (g('newweek')) return openNewWeek();
    if (e.target.id === 'papply') return applyPlan();
    if (st && st.dataset.st === 'pfg') { pd.fguests = Math.max(0, Math.min(20, pd.fguests + +st.dataset.d)); const y = window.scrollY; drawPlan(); window.scrollTo(0, y); }
  });
  // settings
  $('#v-set').addEventListener('click', e => { const p = e.target.closest('[data-page]'); if (p) { sub = p.dataset.page; dr = structuredClone(cfg); favQ = ''; return show('sub'); } if (e.target.id === 'rewiz') wizShow(0); });
  $('#v-sub').addEventListener('change', e => { if (e.target.type !== 'search') readSub(e); });
  $('#v-sub').addEventListener('input', e => {
    if (e.target.id === 'dq') $('#dres').innerHTML = search(e.target.value, dr.dislikes, 'data-adddis');
    if (e.target.id === 'fq') { favQ = e.target.value; const p = e.target.selectionStart; drawSub(); const f = $('#fq'); f.focus(); f.setSelectionRange(p, p); }
  });
  $('#v-sub').addEventListener('click', e => {
    const g = a => e.target.closest(`[data-${a}]`), st = g('st'), ad = g('adddis'), tf = g('togfav');
    if (st) { const k = st.dataset.st, [lo, hi, sp] = STEP[k]; dr[k] = Math.max(lo, Math.min(hi, dr[k] + sp * +st.dataset.d)); if (k === 'tk' || k === 'tp') dr.target = { kcal: dr.tk, protein: dr.tp }; const y = window.scrollY; drawSub(); window.scrollTo(0, y); }
    if (ad) { dr.dislikes.push(ad.dataset.adddis); drawSub(); }
    if (tf) { toggleFav(tf.dataset.togfav); const y = window.scrollY; drawSub(); window.scrollTo(0, y); render(); }
    const rv = g('recview'); if (rv) openRecipe(null, rv.dataset.recview);
    if (e.target.id === 'subsave') saveSub();
  });
  // dialogs
  $('#dlg').addEventListener('click', e => {
    if (e.target.id === 'dlg' || e.target.id === 'close') return $('#dlg').classList.remove('on');
    if (e.target.id === 'nwgo') return newWeek();
    const f = e.target.closest('[data-fav]'); if (f && recView) { const id = f.dataset.fav; toggleFav(id); if (view === 'sub') drawSub(); openRecipe(null, id); return; }
    if (f) { toggleFav(f.dataset.fav); const i = res.meals.findIndex(m => m.recipe !== Planner.NONE && D.recipes[m.recipe].id === f.dataset.fav); render(); if (i >= 0) openRecipe(i); }
  });
  $('#dlg').addEventListener('change', e => { if (e.target.name === 'nw') $('#nwdays').hidden = e.target.value !== 'days'; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { $('#dlg').classList.remove('on'); closeSheet(); } });
  // wizard
  $('#wiznext').addEventListener('click', () => { WSTEPS[wstep].read(); if (wstep < WSTEPS.length - 1) wizShow(wstep + 1); else wizEnd(); });
  const back = () => { WSTEPS[wstep].read(); wizShow(Math.max(0, wstep - 1)); };
  $('#wizprev').addEventListener('click', back); $('#wizback').addEventListener('click', back);
  $('#wizskip').addEventListener('click', wizEnd);
  $('#wiz').addEventListener('click', e => {
    const st = e.target.closest('[data-st]'), wb = e.target.closest('[data-wb]'), wm = e.target.closest('[data-wmode]'), wa = e.target.closest('[data-wadddis]'), wu = e.target.closest('[data-wundis]');
    if (st) { const k = st.dataset.st, [lo, hi] = STEP[k]; cfg[k] = Math.max(lo, Math.min(hi, cfg[k] + +st.dataset.d)); st.parentElement.querySelector('output').textContent = cfg[k]; if ($('#wtbl')) $('#wtbl').innerHTML = tableSVG(cfg.adults, cfg.kids); }
    if (wb) $('#wbud').value = wb.dataset.wb;
    if (wm) { cfg.mode = wm.dataset.wmode; if (cfg.mode === 'choose') cfg.n = 2; document.querySelectorAll('[data-wmode]').forEach(b => b.setAttribute('aria-checked', b === wm)); }
    if (wa || wu) { WSTEPS[wstep].read(); if (wa && !cfg.dislikes.includes(wa.dataset.wadddis)) cfg.dislikes.push(wa.dataset.wadddis); if (wu) cfg.dislikes = cfg.dislikes.filter(k => k !== wu.dataset.wundis); const y = $('#wiz').scrollTop; wizShow(wstep); $('#wiz').scrollTop = y; }
  });
  $('#wiz').addEventListener('input', e => { if (e.target.id === 'wdq') $('#wdres').innerHTML = search(e.target.value, cfg.dislikes, 'data-wadddis'); });
  $('#wiz').addEventListener('change', e => { if (e.target.id === 'wcity') { cfg.city = e.target.value; cfg.chains = []; $('#wch').innerHTML = wChains(); } });
}
// a product at home goes back to the shopping list
function buyAgain(id) {
  if (id in cfg.stock) delete cfg.stock[id];
  else if ('spices' in cfg.stock && D.ingredients[id] && D.ingredients[id].g === 'Подправки') { delete cfg.stock.spices; for (const k of spiceIds()) if (k !== id) cfg.stock[k] = null; }
  save(); reprice();
}

// photos of dishes (img/dishes/list.json, written by the price robot); none yet = no photos
let PHOTOS = {};
fetch('img/dishes/list.json').then(r => r.ok ? r.json() : {}).then(p => { PHOTOS = p || {}; }).catch(() => {});
fetch('data.json').then(r => r.json()).then(d => {
  D = d; wire();
  const st = loadState(); run(st ? 'restore' : 'keep', st || {});
  try { history.replaceState({ v: 'menu' }, ''); } catch (e) {}
  show('menu', false);
  let done = null; try { done = localStorage.getItem(WZ); } catch (e) {}
  if (!done) { if (!saved) cfg.mode = 'choose'; wizShow(0); }
}).catch(err => { console.error(err); $('#v-menu').innerHTML = '<div class="empty">Данните не се заредиха. Опреснете страницата.</div>'; });
}

// инсталируемо приложение: регистрира sw.js (на сайта; в прегледи без поддръжка просто се пропуска)
try { if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
