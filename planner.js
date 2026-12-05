/* Weekly menu planner: picks recipes for the chosen store, household and budget, then buys real packs. */
(function (root) {
  const KID = 0.6;                       // a child eats ~60% of an adult portion
  const DAYS = ['Пон', 'Вт', 'Ср', 'Чет', 'Пет', 'Съб', 'Нед'];
  const PROTEIN = { chicken: 'пиле', chicken_fillet: 'пиле', chicken_legs: 'пиле', pork_shoulder: 'свинско', pork_neck: 'свинско',
    pork_stew: 'свинско', mince: 'кайма', frankfurter: 'колбас', mackerel: 'риба', hake: 'риба', beans: 'бобови', lentils: 'бобови',
    beans_can: 'бобови', eggs: 'яйца', chickpeas_can: 'бобови', turkey: 'пуешко', chicken_liver: 'пиле', veal: 'телешко', lamb: 'агнешко',
    pork_tenderloin: 'свинско', sea_bream: 'риба', trout: 'риба', tuna_can: 'риба', ham: 'колбас', bacon: 'колбас', sausage: 'колбас', lukanka: 'колбас' };

  const CARB = { potato: 'картофи', rice: 'ориз', pasta: 'паста', spaghetti: 'паста', bread: 'хляб и тесто', tortilla: 'хляб и тесто',
    filo: 'хляб и тесто', flour: 'хляб и тесто', puff_pastry: 'хляб и тесто', fide: 'паста', couscous: 'кускус и булгур', bulgur: 'кускус и булгур', beans: 'бобови', lentils: 'бобови', beans_can: 'бобови', peas_can: 'бобови', chickpeas_can: 'бобови' };
  function carbOf(D, r) {
    if (r._carb !== undefined) return r._carb;
    const g = {};
    for (const id in r.ing) if (CARB[id]) g[CARB[id]] = (g[CARB[id]] || 0) + r.ing[id] * 10 * D.ingredients[id].c;
    let best = null, v = 0; for (const k in g) if (g[k] > v) { best = k; v = g[k]; }
    return (r._carb = best);
  }
  const ONEPAN = new Set(['bean_soup', 'lentil_stew', 'potato_stew', 'guvech', 'risotto', 'frank_peas', 'mishmash', 'scrambled', 'meatball_soup',
    'chicken_soup', 'veg_soup', 'af_drumsticks', 'oats', 'mackerel', 'meatballs', 'pancakes', 'french_toast']);
  const LEG = new Set(['beans', 'lentils', 'beans_can', 'peas_can']);
  function facts(D, r) { return r._f || (r._f = recipeFacts(D, r)); }
  function vibeOf(D, r) {
    if (r._v) return r._v;
    let veg = 0, leg = 0;
    for (const id in r.ing) { const g = D.ingredients[id].g; if (LEG.has(id)) leg += r.ing[id]; else if ((g === 'Плодове и зеленчуци' || g === 'Замразени') && id !== 'lemon' && id !== 'potato') veg += r.ing[id]; }
    const k = facts(D, r).kcal, v = new Set();
    if (r.t <= 30) v.add('quick');
    if (ONEPAN.has(r.id)) v.add('onepan');
    if (r.keeps >= 3) v.add('batch');
    if (r.kid) v.add('family');
    if ((r.cu === 'българска' && k >= 600) || ['moussaka', 'stuffed_peppers', 'guvech', 'pork_cabbage', 'meatballs', 'banitsa', 'mac_cheese'].includes(r.id)) v.add('comfort');
    if (k <= 560 && veg >= 0.5) v.add('light');
    if (leg >= 0.3 || veg >= 0.9) v.add('fiber');
    if (['мексиканска', 'азиатска', 'индийска', 'италианска'].includes(r.cu) || ['hake_puree', 'af_chicken_skewers', 'af_drumsticks'].includes(r.id)) v.add('takeout');
    return (r._v = v);
  }
  function usedAppl(r, cfg) { return r.ap.map(a => cfg.appl.includes(a) ? a : (r.alt[a] || []).find(x => cfg.appl.includes(x))); }
  function rng(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = s * 16807 % 2147483647) / 2147483647; }

  // ---- what the chosen store(s) offer for one ingredient
  const chainsOf = cfg => cfg.chains && cfg.chains.length ? cfg.chains : [cfg.chain];
  function offerFor(D, cfg, id) {
    const ing = D.ingredients[id];
    if (ing.manual != null) return { id, kind: 'manual', unitPrice: ing.manual };
    const city = D.cities[cfg.city], chs = chainsOf(cfg);
    const collect = k => { const prods = [], nos = []; for (const ch of chs) { const o = city.chains[ch].offers[k];
      if (o && o.length) o.forEach(p => prods.push(Object.assign({ ch }, p))); else if (o) nos.push(ch); } return { prods, nos }; };
    let c = collect(id);
    if (c.prods.length) return { id, kind: 'store', products: c.prods };
    if (c.nos.length) return { id, kind: 'nosize', unitPrice: city.median[id], ch: c.nos[0] };
    for (const alt of (D.subs[id] || [])) {
      c = collect(alt);
      if (c.prods.length) return { id, kind: 'swap', to: alt, products: c.prods };
      if (c.nos.length) return { id, kind: 'swap', to: alt, unitPrice: city.median[alt], ch: c.nos[0] };
    }
    if (cfg.strict || city.median[id] == null) return { id, kind: 'missing' };
    return { id, kind: 'guess', unitPrice: city.median[id] };
  }

  function eligible(D, cfg, r) {
    for (const a of r.ap) if (!cfg.appl.includes(a) && !(r.alt && r.alt[a] && r.alt[a].some(x => cfg.appl.includes(x)))) return false;
    const fl = new Set(); for (const id in r.ing) for (const f of D.ingredients[id].fl) fl.add(f);
    if (cfg.diet === 'vegetarian' && (fl.has('meat') || fl.has('fish'))) return false;
    if (cfg.diet === 'vegan' && (fl.has('meat') || fl.has('fish') || fl.has('dairy') || fl.has('egg') || r.ing.honey)) return false;
    if (cfg.diet === 'nopork' && fl.has('pork')) return false;
    if (cfg.diet === 'nogluten' && fl.has('gluten')) return false;
    for (const id in r.ing) if (cfg.dislikes.includes(id) || (cfg.dislikes.includes('pork') && D.ingredients[id].fl.includes('pork'))
      || (cfg.dislikes.includes('fish') && D.ingredients[id].fl.includes('fish'))) return false;
    const al = cfg.allergies || [];
    for (const id in r.ing) if (D.ingredients[id].fl.some(f => al.includes(f))) return false;
    if (cfg.maxTime && r.t > cfg.maxTime) return false;
    for (const id in r.ing) if (offerFor(D, cfg, id).kind === 'missing') return false;
    return true;
  }

  // ---- slots: which meals get cooked, which are leftovers
  const ORDER = { breakfast: 0, lunch: 1, dinner: 2, side: 3, dessert: 4 };
  function timeLimit(cfg, d) { return d >= 5 ? (cfg.tWeekend || 0) : (cfg.tWeek || 0); }
  // cost of one portion: what goes into the dish, at the city's typical price
  function portionCost(D, cfg, r) {
    const med = D.cities[cfg.city].median; let c = 0;
    for (const id in r.ing) { const g = D.ingredients[id]; const u = g.manual != null ? g.manual : med[id] != null ? med[id] : (D.subs[id] || []).map(a => med[a]).find(x => x != null) || 0; c += r.ing[id] * u; }
    return c / (r.sv || 4);
  }
  const NONE = -1;
  // dishes for a slot; on days marked "only favourites" just the favourite ones, if any fit
  function slotPool(pool, cfg, s) {
    const p = s.fest ? pool.fest : s.meal === 'breakfast' ? pool.breakfast : s.meal === 'side' ? pool.side : s.meal === 'dessert' ? pool.dessert : pool.main;
    if (!s.fest && (cfg.favDays || []).includes(s.d) && (cfg.favs || []).length) {
      const f = p.filter(k => cfg.favs.includes(k)); if (f.length >= 3) return f;   // fewer than 3: all dishes, favourites preferred (evaluate)
    }
    return p;
  }
  // who eats from slot i: everybody, if the second dish of the household was dropped
  function eatOf(sl, pick, i) {
    const s = sl[i]; if (s.full == null || !s.pair) return s.eat;
    const j = sl.indexOf(s.pair); return j >= 0 && pick[j] === NONE ? s.full : s.eat;
  }
  function servings(sl, pick, i) {         // portions cooked in slot i: its own eaters and tomorrow's lunch from it
    const s = sl[i]; return eatOf(sl, pick, i) + (s.next ? eatOf(sl, pick, sl.indexOf(s.next)) : 0);
  }
  function cookFor(D, sl, pick, i, fb) {
    const s = sl[i], k = pick[i];
    if (s.from || fb != null || k === NONE) return 0;
    const sv = D.recipes[k].sv || 4, e = eatOf(sl, pick, i);
    return sv > 4 ? sv * Math.max(1, e / sv) : servings(sl, pick, i);
  }
  function spread(days, n) {         // n days spread over the chosen week
    const on = days.map((v, d) => v ? d : -1).filter(d => d >= 0);
    return [...new Set(Array.from({ length: n }, (_, k) => on[Math.floor((k + 0.5) * on.length / n)]))];
  }
  // a slot = one dish cooked or eaten; key = day|meal|part, stable across recalculations
  // cfg.two: meals with a second dish for part of the household (cfg.twoN people eat it)
  function slots(cfg) {
    const out = [], ppl = cfg.adults + cfg.kids, eat = cfg.adults + KID * cfg.kids;
    // second dish: for n2 people of the household (their portions come off the first dish), or for n2 people from outside it
    const own = cfg.twoWho !== 'extra', n2 = own ? Math.max(0, Math.min(ppl - 1, cfg.twoN || 1)) : Math.max(1, cfg.twoN || 1);
    const e2 = own ? (ppl ? eat * n2 / ppl : 0) : n2, two = m => (cfg.two || []).includes(m) && n2 > 0;
    const push = (s, part) => { s.part = part || 0; s.key = s.d + '|' + s.meal + '|' + s.part; out.push(s); return s; };
    const add = (d, meal, e, extra) => {           // the dish for everyone, or two dishes split between people
      if (!two(meal)) return [push(Object.assign({ d, meal, eat: e }, extra))];
      const a = push(Object.assign({ d, meal, eat: own ? e - e2 : e }, extra)), b = push(Object.assign({ d, meal, eat: e2 }, extra), 1);
      if (own) { a.full = e; a.pair = b; }      // no second dish chosen: the first one is for everybody
      return [a, b];
    };
    cfg.days.forEach((on, d) => {
      if (!on) return;
      if (cfg.meals.breakfast) add(d, 'breakfast', eat);
      let lunches = [];
      // "cook double": yesterday's dinner is today's lunch (for all days with cfg.prep, or per day in cfg.prepDays)
      const prevs = out.filter(s => s.meal === 'dinner' && s.d === d - 1 && !s.fest && !s.from);
      const dbl = cfg.prep && prevs.length && ((cfg.prepDays || {})[d - 1] != null ? cfg.prepDays[d - 1] : true);
      if (cfg.meals.lunch || dbl) {
        if (dbl) {
          const ls = prevs.map(p => { const l = push({ d, meal: 'lunch', eat: p.eat, from: p }, p.part); p.next = l; if (p.full != null) l.full = p.full; return l; });
          ls.forEach((l, j) => { if (l.full != null) l.pair = ls.find(x => x !== l && x.from === prevs[j].pair); });
        }
        else lunches = add(d, 'lunch', eat);
      }
      const f = (cfg.festive || []).find(x => x.d === d);
      if (f) push({ d, meal: 'dinner', eat: eat + (f.guests || 0), fest: true });
      else if (cfg.prep && cfg.meals.dinner && lunches.length && (cfg.lunchDays || {})[d]) {
        // "cook double" at lunch: the same dish is today's dinner
        const ds = lunches.map(l => { const x = push({ d, meal: 'dinner', eat: l.eat, from: l }, l.part); l.next = x; if (l.full != null) x.full = l.full; return x; });
        ds.forEach((x, j) => { if (x.full != null) x.pair = ds.find(y => y !== x && y.from === lunches[j].pair); });
      }
      else if (cfg.meals.dinner) add(d, 'dinner', eat);
      if (cfg.salad && (cfg.meals.dinner || f)) push({ d, meal: 'side', eat: f ? eat + (f.guests || 0) : eat });
    });
    // desserts: N a week, weekend first unless asked otherwise
    const n = Math.min(cfg.desserts || 0, cfg.days.filter(Boolean).length);
    if (n) {
      const dd = cfg.dessertAny ? spread(cfg.days, n) : [6, 5, 4, 3, 2, 1, 0].filter(d => cfg.days[d]).slice(0, n).sort();
      for (const d of dd) { const f = (cfg.festive || []).find(x => x.d === d); push({ d, meal: 'dessert', eat: eat + (f ? f.guests || 0 : 0) }); }
    }
    out.sort((a, b) => a.d - b.d || ORDER[a.meal] - ORDER[b.meal] || a.part - b.part);
    return out;
  }

  // ---- which product to take: the cheapest pay, or one from the middle / upper part of the shelf; a promotion first if asked
  const TIER = { mid: 0.5, premium: 0.85 };
  function pickProduct(products, q, tier, promoFirst) {
    const opt = products.map(p => { const n = p.w ? 0 : Math.max(1, Math.ceil(q / p.s - 1e-9)); return { p, n, pay: p.w ? q * p.p : n * p.p, up: p.p / p.s }; });
    let best;
    if (tier === 'cheap' || !TIER[tier] || opt.length === 1) best = opt.reduce((a, b) => b.pay < a.pay - 1e-9 ? b : a);
    else {
      const ups = opt.map(x => x.up).sort((a, b) => a - b), target = ups[Math.round(TIER[tier] * (ups.length - 1))];
      best = opt.reduce((a, b) => { const da = Math.abs(a.up - target) / target, db = Math.abs(b.up - target) / target;
        return db < da - 0.08 || (Math.abs(db - da) <= 0.08 && b.pay < a.pay) ? b : a; });
    }
    if (promoFirst && !best.p.pr) {          // a promotion at the same shelf level or better, for about the same money
      const pr = opt.filter(x => x.p.pr && x.up >= best.up * (tier === 'cheap' ? 0 : 0.85) && x.pay <= best.pay * 1.10);
      if (pr.length) best = pr.reduce((a, b) => b.pay < a.pay ? b : a);
    }
    return best;
  }

  // ---- buy: total quantities -> packs, in one main store; another store only for a promotion or a clear saving
  function shop(D, cfg, need) {
    const chs = chainsOf(cfg), tier = cfg.tier || 'cheap', pf = !!cfg.promoFirst;
    const items = [];
    for (const id in need) {
      const ing = D.ingredients[id], st = cfg.stock || {};
      let q = need[id], have = 0;
      if ((cfg.pantry || []).includes(id)) have = q;                       // at home, enough of it
      else if (st[id] != null) have = Math.min(q, st[id]);                 // at home, this much
      const base = { id, name: ing.n, unit: ing.u, group: ing.g, qty: q - have, need: q, have };
      if (q - have <= 1e-9) { items.push(Object.assign(base, { qty: q, kind: 'pantry', pay: 0 })); continue; }
      q -= have;
      const cache = cfg._c || (Object.defineProperty(cfg, '_c', { value: new Map(), enumerable: false }), cfg._c);
      const key = id + '|' + q.toFixed(4);
      let hit = cache.get(key);
      if (!hit) {
        const o = offerFor(D, cfg, id); hit = { o };
        if (o.products) { hit.byCh = {}; for (const ch of chs) { const ps = o.products.filter(p => p.ch === ch); if (ps.length) hit.byCh[ch] = pickProduct(ps, q, tier, pf); } }
        cache.set(key, hit);
      }
      const o = hit.o, it = Object.assign(base, { kind: o.kind, swapTo: o.to, o, byCh: hit.byCh });
      items.push(it);
    }
    // main store: where the whole list costs least, items it lacks bought at their best elsewhere
    let main = chs[0];
    if (chs.length > 1) {
      let bestT = Infinity;
      for (const ch of chs) {
        let tot = 0;
        for (const it of items) if (it.byCh) { const v = Object.values(it.byCh); tot += it.byCh[ch] ? it.byCh[ch].pay : Math.min(...v.map(x => x.pay)) + 0.6; }
        if (tot < bestT - 1e-9) { bestT = tot; main = ch; }
      }
    }
    const lines = []; let total = 0, waste = 0;
    for (const it of items) {
      const line = { id: it.id, name: it.name, unit: it.unit, group: it.group, qty: it.qty, need: it.need, have: it.have, kind: it.kind, swapTo: it.swapTo };
      if (it.kind === 'pantry') { line.pay = 0; lines.push(line); continue; }
      if (it.byCh) {
        let ch = it.byCh[main] ? main : null, pick = ch ? it.byCh[main] : null;
        for (const c2 in it.byCh) {
          if (c2 === ch) continue;
          const o2 = it.byCh[c2];
          if (!pick) { if (!ch || o2.pay < pick.pay) { ch = c2; pick = o2; } continue; }
          const save = pick.pay - o2.pay, promoWin = pf && o2.p.pr && !pick.p.pr && o2.pay <= pick.pay * 1.02 && o2.up >= pick.up * (tier === 'cheap' ? 0 : 0.85);
          if (promoWin || save >= Math.max(0.5, pick.pay * 0.15)) { ch = c2; pick = o2; }
        }
        Object.assign(line, { ch, product: pick.p.n, packs: pick.n, size: pick.p.s, pay: pick.pay, promo: pick.p.pr, byWeight: pick.p.w,
          promoSince: pick.p.ps, regular: pick.p.rp ? (pick.p.w ? it.qty * pick.p.rp : pick.n * pick.p.rp) : null });
        if (!pick.p.w) { line.left = pick.n * pick.p.s - (it.unit === 'pc' ? Math.ceil(it.qty - 1e-9) : it.qty); waste += line.left * (pick.p.p / pick.p.s); }
      } else {
        // no pack in the store data: whole typical packs (spices, cans...), or by weight for loose produce and meat
        const pk = D.ingredients[it.kind === 'swap' ? it.swapTo : it.id].pk, u = it.o.unitPrice;
        if (it.unit === 'pc') { const n = Math.ceil(it.qty - 1e-9); Object.assign(line, { pay: n * u, pcs: n, left: 0 }); }
        else if (pk) { const n = Math.max(1, Math.ceil(it.qty / pk - 1e-9)); Object.assign(line, { pay: n * pk * u, packs: n, size: pk, typical: true, left: n * pk - it.qty }); waste += (n * pk - it.qty) * u; }
        else Object.assign(line, { pay: it.qty * u, byWeight: true });
        line.ch = it.o.ch || main;
      }
      total += line.pay; lines.push(line);
    }
    const stores = [...new Set(lines.filter(l => l.ch && l.kind !== 'manual').map(l => l.ch))];
    for (const l of lines) if (l.kind === 'manual') l.ch = main;
    return { lines, total, waste, main, stores };
  }

  // what has to be bought for the dishes cooked on the given days (all days if none given)
  function needOf(D, sl, pick, days) {
    const need = {}, cooks = [], fromBatch = {}, batches = {}, byId = {};
    sl.forEach((s, i) => {
      if (s.from || pick[i] === NONE) return;          // NONE: this meal is skipped (no salad, no second breakfast...)
      const r = D.recipes[pick[i]], sv = r.sv || 4;
      let f;
      if (sv > 4) {                     // a whole tray or cake: later dessert days eat from it while it lasts
        const b = batches[pick[i]];
        if (b && b.left >= s.eat - 1e-9 && s.d - b.d <= r.keeps) { b.left -= s.eat; fromBatch[i] = b.i; return; }
        f = Math.max(1, s.eat / sv); batches[pick[i]] = { d: s.d, left: sv * f - s.eat, i };
      } else f = servings(sl, pick, i) / 4;
      cooks.push(i);
      if (days && !days.includes(s.d)) return;
      for (const id in r.ing) { need[id] = (need[id] || 0) + r.ing[id] * f; (byId[id] ||= new Set()).add(s.d); }
    });
    return { need, cooks, fromBatch, days: byId };
  }
  function billFor(D, cfg, st, days) {
    const n = needOf(D, st.slots, st.pick, days), bill = shop(D, cfg, n.need);
    for (const l of bill.lines) l.days = [...(n.days[l.id] || [])].sort();
    return bill;
  }
  function evaluate(D, cfg, sl, pick) {
    const { need, cooks, fromBatch } = needOf(D, sl, pick);
    const bill = shop(D, cfg, need);
    let pen = 0; const seen = {};
    for (const i of cooks) { const k = pick[i]; seen[k] = (seen[k] || 0) + 1; }
    for (const k in seen) if (seen[k] > 1) pen += (D.recipes[k].m === 'side' ? 0.8 : D.recipes[k].m === 'dessert' ? 2 : 4) * (seen[k] - 1);
    // what is eaten each day (main meals): no same main carb, nor same protein, on neighbouring days
    const eaten = [];
    sl.forEach((s, i) => { if ((s.meal !== 'lunch' && s.meal !== 'dinner') || pick[i] === NONE) return; const r = D.recipes[pick[i]];
      eaten.push({ d: s.d, i, root: s.from ? sl.indexOf(s.from) : i, carb: carbOf(D, r), prot: proteinOf(r) }); });
    const pc = {};
    for (const x of eaten) if (x.root === x.i && x.prot) { pc[x.prot] = (pc[x.prot] || 0) + 1; if (pc[x.prot] > 2) pen += 0.8; }
    for (let a = 0; a < eaten.length; a++) for (let b = a + 1; b < eaten.length; b++) {
      const x = eaten[a], y = eaten[b], gap = Math.abs(y.d - x.d);
      if (gap > 1 || x.root === y.root) continue;           // a leftover is the same dish on purpose
      if (x.carb && x.carb === y.carb) pen += gap === 1 ? 3 : 2;
      if (x.prot && x.prot === y.prot) pen += gap === 1 ? 1.2 : 1;
    }
    let quality = 0;                    // protein per portion of cooked mains: what extra budget buys
    for (const i of cooks) { const r = D.recipes[pick[i]]; if (r.m === 'main') quality += (r._prot ??= recipeFacts(D, r).p); }
    // time limit: weekdays / weekend; soft, so a week can still be made, but over-time dishes come last
    if ((cfg.favDays || []).length) for (const i of cooks) if (cfg.favDays.includes(sl[i].d) && (cfg.favs || []).includes(pick[i])) pen -= 4;
    for (const i of cooks) { const s = sl[i]; if (s.fest) continue; const lim = timeLimit(cfg, s.d), r = D.recipes[pick[i]];
      if (lim && r.t > lim) pen += 6 + (r.t - lim) / 5; }
    const vb = cfg.vibes || [];
    if (vb.length) for (const i of cooks) { if (sl[i].meal !== 'lunch' && sl[i].meal !== 'dinner') continue; const r = D.recipes[pick[i]], v = vibeOf(D, r); let m = 0; for (const x of vb) if (v.has(x)) m++; pen -= 0.7 * Math.min(2, m); }
    if (cfg.target && cfg.target.kcal) {
      const SH = { breakfast: .3, lunch: .35, dinner: .35 }, share = ['breakfast', 'lunch', 'dinner'].reduce((a, k) => a + (cfg.meals[k] ? SH[k] : 0), 0);
      const day = {};
      sl.forEach((s, i) => { if (pick[i] === NONE) return; const f = facts(D, D.recipes[pick[i]]); (day[s.d] ||= { k: 0, p: 0 }); day[s.d].k += f.kcal; day[s.d].p += f.p; });
      for (const d in day) {
        pen += 0.004 * Math.abs(day[d].k - cfg.target.kcal * share);
        if (cfg.target.protein) pen += 0.03 * Math.max(0, cfg.target.protein * share - day[d].p);
      }
    }
    pen += 1.0 * Math.max(0, (bill.stores ? bill.stores.length : 1) - 1);
    const over = Math.max(0, bill.total - cfg.budget);
    const score = (cfg.cheapest ? bill.total * 12 : bill.total * 0.15 - quality * 0.04) + pen + (over > 0 ? 40 + over * 12 : 0) + bill.waste * 0.3;
    return { score, bill, need, pen, fromBatch };
  }
  function proteinOf(r) { let best = null, q = 0; for (const id in r.ing) if (PROTEIN[id] && r.ing[id] * (id === 'eggs' ? 0.06 : 1) > q) { best = PROTEIN[id]; q = r.ing[id] * (id === 'eggs' ? 0.06 : 1); } return best; }

  function plan(D, cfg, opt = {}) {
    let sl = slots(cfg);
    const pool = { breakfast: [], main: [], fest: [], side: [], dessert: [] };
    D.recipes.forEach((r, i) => { if (eligible(D, cfg, r)) pool[r.fest ? 'fest' : r.m].push(i); });
    const poolOf = s => slotPool(pool, cfg, s);
    const dropped = [...new Set(sl.filter(s => (s.meal === 'side' || s.meal === 'dessert') && !poolOf(s).length).map(s => s.meal))];
    if (dropped.length) sl = sl.filter(s => !dropped.includes(s.meal));       // no salad / dessert fits the restrictions: leave them out
    if (sl.some(s => s.fest && !pool.fest.length)) return { error: 'Няма празнични рецепти за тези настройки (уреди, диета, алергии или магазин).', pool };
    if (sl.some(s => !s.from && !poolOf(s).length)) return { error: 'Няма рецепти за тези настройки. Разширете уредите или диетата.', pool };
    const lock = Object.assign({}, opt.lock || {}), ban = opt.ban || {};
    const lk = opt.lockKey || {};       // dishes kept by slot key, if they still fit this slot
    sl.forEach((s, i) => { const k = lk[s.key]; if (k == null || s.from || lock[i] != null) return;
      if (k === NONE || poolOf(s).includes(k)) lock[i] = k; });
    const rand = rng(opt.seed || 7);
    let best = null;
    for (let run = 0; run < (opt.runs || 6); run++) {
      let pick = sl.map((s, i) => lock[i] != null ? lock[i] : (s.from ? -1 : choose(poolOf(s), ban[i], rand)));
      sl.forEach((s, i) => { if (s.from) pick[i] = pick[sl.indexOf(s.from)]; });
      let cur = evaluate(D, cfg, sl, pick), T = 2;
      for (let it = 0; it < (opt.iters || 1500); it++) {
        const i = Math.floor(rand() * sl.length); if (sl[i].from || lock[i] != null) continue;
        const np = pick.slice(); np[i] = choose(poolOf(sl[i]), ban[i], rand);
        sl.forEach((s, j) => { if (s.from) np[j] = np[sl.indexOf(s.from)]; });
        const ne = evaluate(D, cfg, sl, np);
        if (ne.score < cur.score || rand() < Math.exp((cur.score - ne.score) / T)) { pick = np; cur = ne; }
        T *= 0.997;
      }
      if (!best || cur.score < best.ev.score) best = { pick, ev: cur };
    }
    const fb = best.ev.fromBatch || {};
    const meals = sl.map((s, i) => ({ key: s.key, part: s.part, day: DAYS[s.d], d: s.d, meal: s.meal, recipe: best.pick[i], leftover: !!s.from || fb[i] != null, batchOf: fb[i], fest: !!s.fest,
      cookFor: cookFor(D, sl, best.pick, i, fb[i]), eat: eatOf(sl, best.pick, i) }));
    return { meals, bill: best.ev.bill, need: best.ev.need, pick: best.pick, slots: sl, pool, dropped };
  }
  function choose(list, banned, rand) {
    const ok = banned ? list.filter(x => !banned.includes(x)) : list;
    const L = ok.length ? ok : list; return L[Math.floor(rand() * L.length)];
  }

  // ---- "I choose": the N best dishes for each cooked meal, the rest of the week held as it is
  // keep: the dishes already shown for a meal stay in place, in their order; only free places are filled
  function options(D, cfg, st, N, nope, keep) {
    nope = nope || {}; keep = keep || {};
    const out = {}, used = new Set();
    st.slots.forEach((s, i) => { if (!s.from) used.add(st.pick[i]); });
    st.slots.forEach((s, i) => {
      if (s.from) return;
      const cur = evaluate(D, cfg, st.slots, st.pick), pool = s.fest ? st.pool.fest : s.meal === 'breakfast' ? st.pool.breakfast : s.meal === 'side' ? st.pool.side : s.meal === 'dessert' ? st.pool.dessert : st.pool.main;
      const c = [];
      for (const k of pool) {
        if (k !== st.pick[i] && used.has(k) && s.meal !== 'side' && s.meal !== 'dessert') continue;
        if (nope[i] && nope[i].includes(k)) continue;
        const np = st.pick.slice(); np[i] = k;
        st.slots.forEach((t2, j) => { if (t2.from) np[j] = np[st.slots.indexOf(t2.from)]; });
        const e = evaluate(D, cfg, st.slots, np);
        let clash = null; const ck = carbOf(D, D.recipes[k]);
        const mainMeal = x => x.meal === 'lunch' || x.meal === 'dinner';      // desserts, salads and breakfasts do not count
        if (mainMeal(s) && ck) st.slots.forEach((t2, j) => {
          if (j === i || !mainMeal(t2) || Math.abs(t2.d - s.d) > 1 || t2.from === s) return;
          if (np[j] !== NONE && carbOf(D, D.recipes[np[j]]) === ck) clash = ck; });
        const lim = s.fest ? 0 : timeLimit(cfg, s.d);
        c.push({ k, score: e.score, delta: e.bill.total - cur.bill.total, over: e.bill.total > cfg.budget, clash, slow: !!(lim && D.recipes[k].t > lim) });
      }
      c.sort((a, b) => (a.slow - b.slow) || a.score - b.score);   // over the time limit: only after all that fit
      // a dish that can no longer be shown here gives its place to the next best one, the others do not move
      const kk = keep[i] || [], rest = c.filter(x => !kk.includes(x.k)), top = [];
      for (const k of kk) { const x = c.find(y => y.k === k) || rest.shift(); if (x) top.push(x); }
      while (top.length < N && rest.length) top.push(rest.shift());
      top.length = Math.min(top.length, N);
      const cur2 = c.find(x => x.k === st.pick[i]);
      if (cur2 && !top.some(x => x.k === st.pick[i])) top[Math.max(0, top.length - 1)] = cur2;
      out[i] = top.filter(Boolean);
      out[i].left = c.length - out[i].length;     // how many more candidates are still unseen
    });
    return out;
  }
  // every dish that fits each cooked meal, best first, with what it does to the week; dishes used on other days included
  function ranking(D, cfg, st) {
    const out = {}, cur = evaluate(D, cfg, st.slots, st.pick);
    const mainMeal = x => x.meal === 'lunch' || x.meal === 'dinner';
    st.slots.forEach((s, i) => {
      if (s.from) return;
      const pool = slotPool(st.pool, cfg, s);
      const c = [];
      for (const k of pool) {
        const np = st.pick.slice(); np[i] = k;
        st.slots.forEach((t2, j) => { if (t2.from) np[j] = np[st.slots.indexOf(t2.from)]; });
        const e = evaluate(D, cfg, st.slots, np);
        let clash = null; const ck = carbOf(D, D.recipes[k]);
        if (mainMeal(s) && ck) st.slots.forEach((t2, j) => {
          if (j === i || !mainMeal(t2) || Math.abs(t2.d - s.d) > 1 || t2.from === s) return;
          if (np[j] !== NONE && carbOf(D, D.recipes[np[j]]) === ck) clash = ck; });
        const usedAt = s.meal === 'side' || s.meal === 'dessert' ? -1 : st.slots.findIndex((t2, j) => j !== i && !t2.from && st.pick[j] === k);
        const lim = s.fest ? 0 : timeLimit(cfg, s.d);
        c.push({ k, score: e.score, delta: e.bill.total - cur.bill.total, over: e.bill.total > cfg.budget, clash, slow: !!(lim && D.recipes[k].t > lim), usedAt });
      }
      c.sort((a, b) => (a.slow - b.slow) || a.score - b.score);
      out[i] = c;
    });
    return out;
  }
  // what the products for one dish cost when bought just for it: whole packs, at the chosen shops, minus what is at home
  function dishCost(D, cfg, r, n) {
    const key = r.id + '|' + n.toFixed(2), m = cfg._dc || (Object.defineProperty(cfg, '_dc', { value: new Map(), enumerable: false }), cfg._dc);
    if (m.has(key)) return m.get(key);
    const need = {}; for (const id in r.ing) need[id] = r.ing[id] * n / (r.sv || 4);
    const v = shop(D, cfg, need).total; m.set(key, v); return v;
  }
  function rescore(D, cfg, st) {
    const e = evaluate(D, cfg, st.slots, st.pick);
    const fb = e.fromBatch || {};
    const meals = st.slots.map((s, i) => ({ key: s.key, part: s.part, day: DAYS[s.d], d: s.d, meal: s.meal, recipe: st.pick[i], leftover: !!s.from || fb[i] != null, batchOf: fb[i], fest: !!s.fest,
      cookFor: cookFor(D, st.slots, st.pick, i, fb[i]), eat: eatOf(st.slots, st.pick, i) }));
    return Object.assign({}, st, { meals, bill: e.bill, need: e.need });
  }

  // ---- nutrition & cost per serving of one recipe
  function recipeFacts(D, r) {
    let kcal = 0, p = 0, c = 0, f = 0; const fl = new Set();
    for (const id in r.ing) {
      const g = D.ingredients[id], m = g.u === 'pc' ? r.ing[id] : r.ing[id] * 10;
      kcal += m * g.kcal; p += m * g.p; c += m * g.c; f += m * g.f; g.fl.forEach(x => fl.add(x));
    }
    const n = r.sv || 4;
    return { kcal: kcal / n, p: p / n, c: c / n, f: f / n, fl };
  }

  root.Planner = { NONE, plan, ranking, dishCost, billFor, slots, portionCost, timeLimit, offerFor, recipeFacts, eligible, options, rescore, carbOf, proteinOf, usedAppl, vibeOf, DAYS, KID };
  if (typeof module !== 'undefined') module.exports = root.Planner;
})(typeof window !== 'undefined' ? window : globalThis);
