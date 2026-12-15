"""Export everything the prototype needs into one JSON: ingredients, recipes, and per city/chain product offers."""
import os as _os
T = _os.path.dirname(_os.path.abspath(__file__)); ROOT = _os.path.dirname(T); W = _os.path.join(T, 'work')

import json, re, sys
import pandas as pd
sys.path.insert(0, T)
from ingredients import I, ALLERGEN
from recipes import R
from chains import CITIES, SUBS, size, loose_size, df   # reuses parsing + loaded archive

GROUP = {}
for k in I:
    src = I[k]['src']
    cats = src[1] if src[0] == 'db' else []
    if k in ('pepper', 'zucchini', 'parsley', 'dill', 'eggplant', 'cauliflower', 'pumpkin', 'leek', 'lime', 'pear', 'grapes', 'avocado', 'beetroot', 'lettuce', 'green_onion', 'chili_pepper') or any(50 <= c <= 61 for c in cats): g = 'Плодове и зеленчуци'
    elif any(15 <= c <= 30 for c in cats) or k in ('turkey', 'chicken_liver', 'tuna_can'): g = 'Месо и риба'
    elif any(c in (6, 7, 8, 9, 10, 11, 12, 13, 14, 31, 32) for c in cats) or k in ('cream', 'mozzarella', 'cream_cheese', 'whipping_cream'): g = 'Млечни и яйца'
    elif any(c in (1, 2, 3, 4, 5) for c in cats) or k in ('tortilla', 'puff_pastry'): g = 'Хляб и тесто'
    elif k in ('paprika', 'black_pepper', 'savory', 'mint', 'curry', 'cumin', 'bay', 'baking_soda', 'baking_powder', 'salt', 'thyme', 'chili_powder', 'dried_parsley', 'bouillon', 'rosemary', 'yeast', 'vanilla', 'rum_essence', 'gelatin'): g = 'Подправки'
    elif k in ('spinach_frozen', 'broccoli_frozen', 'frozen_veg'): g = 'Замразени'
    else: g = 'Бакалия'
    GROUP[k] = g

PS = json.load(open(_os.path.join(W, 'promo_since.json')))
_DAY = open(_os.path.join(W, 'day.txt')).read().strip() if _os.path.exists(_os.path.join(W, 'day.txt')) else PS['days'][-1]   # the day being published
out = dict(date=_DAY, days=[d for d in PS['days'] if d <= _DAY], ingredients={}, recipes=[], cities={}, subs=SUBS, allergen=ALLERGEN)
for k, d in I.items():
    from ingredients import REF
    out['ingredients'][k] = dict(ref=REF.get(k), n=d['name'], u=d['unit'], g=GROUP[k], manual=d['src'][1] if d['src'][0] == 'manual' else None,
                                 kcal=d['kcal'], p=d['p'], c=d['c'], f=d['f'], fl=sorted(d['flags']))
    if d['src'][0] == 'manual':
        from packs import PACK
        assert k in PACK, k
        out['ingredients'][k]['pk'] = PACK[k]
# other appliances that can do a recipe's stove part (hand-picked: stews, soups, beans, rice; sandwiches; melting and porridge)
PRESS = set('bean_soup lentil_stew chicken_soup potato_stew chicken_curry frank_peas meatball_soup veg_soup chili chickpea_stew lenten_sarmi bean_stew lentil_soup pumpkin_soup green_beans chicken_peas kavarma meat_sarmi fish_soup veal_peas pork_leek sausage_beans bolognese fest_veal chicken_mush rice_pudding beet_salad russian_salad'.split())
MULTI = PRESS | set('oats risotto veg_rice mushroom_rice spinach_rice couscous_veg bulgur_chicken mishmash popara'.split())
TOAST = {'toast_sandwich', 'avocado_toast'}
MICRO = {'oats', 'chocolate_mousse', 'scrambled'}
def alts(rc):
    a = {k: [v] for k, v in (rc['alt'] or {}).items()}
    if rc['appl'] == ['stove'] or (rc['id'] in MULTI | TOAST | MICRO and 'stove' in rc['appl']):
        s = a.setdefault('stove', [])
        if rc['id'] in PRESS: s.append('pressure')
        if rc['id'] in MULTI: s.append('multicooker')
        if rc['id'] in TOAST: s.append('toaster')
        if rc['id'] in MICRO: s.append('microwave')
        if not s: del a['stove']
    return a
for rc in R:
    out['recipes'].append(dict(id=rc['id'], n=rc['name'], m=rc['meal'], cu=rc['cuisine'], t=rc['time'], ap=rc['appl'],
                               kid=rc['kid'], keeps=rc['keeps'], ing=rc['ing'], st=rc['steps'], alt=alts(rc), fest=rc['fest'], sv=rc['serves']))

for city, (cname, chains) in CITIES.items():
    s = df[(df.city == city) & (df.price > 0) & df.chain.isin(chains)]
    cp = json.load(open(_os.path.join(W, f'ingredient_prices_{city}.json')))
    cobj = dict(name=cname, median={k: v['price'] for k, v in cp.items() if v['source'] == 'архив'}, chains={})
    for ch, short in chains.items():
        offers = {}
        for k, d in I.items():
            if d['src'][0] != 'db': continue
            _, cats, inc, exc = d['src']
            x = s[(s.chain == ch) & s.cat.isin(cats)]
            if inc: x = x[x.low.str.contains(inc, regex=True)]
            if exc: x = x[~x.low.str.contains(exc, regex=True)]
            if x.empty: continue
            loose = all((15 <= c <= 30) or (50 <= c <= 61) for c in cats)
            x = x.groupby(['code', 'name', 'low']).agg(eff=('eff', 'median'), price=('price', 'median')).reset_index()
            x['size'] = [loose_size(l, d['unit']) if loose else size(l, d['unit']) for l in x.low]
            if loose and all(15 <= c <= 30 for c in cats) and 29 not in cats:
                x = x[x.low.str.contains(r'кг|kg|[~≈]|ок\.|насип|щанд|тарелка', regex=True)]
            x = x[x['size'].notna() & (x['size'] > 0)].copy()
            med = cp[k]['price']
            if not x.empty and med:
                x['up'] = x.eff / x['size']
                bulk = (x['size'] >= 2) & (x.up < med * 0.5)          # "кофа 8 кг" priced per kg: sold by weight
                x.loc[bulk, 'size'] = 1.0; x.loc[bulk, 'up'] = x.loc[bulk, 'eff']; x['bulk'] = bulk
                x = x[(x.up > med / (2.2 if loose else 4)) & (x.up < med * 4)]
            if x.empty:
                offers[k] = []          # sold (in the data) but no usable size -> app uses city median, flagged
                continue
            x = x.sort_values('up').reset_index(drop=True)
            n = len(x); qi = sorted({min(n - 1, int(round(q * (n - 1)))) for q in (0, .08, .2, .35, .5, .65, .8, .92)})
            pick = pd.concat([x.head(3), x.iloc[qi], x.drop_duplicates('size').head(3)]).drop_duplicates('code').head(12)
            offers[k] = []
            for _, r in pick.iterrows():
                o = dict(n=r['name'].strip()[:60], s=round(float(r['size']), 3), p=round(float(r['eff']), 2),
                         pr=bool(r['eff'] < r['price'] - 0.005), w=bool((loose and r['size'] == 1.0) or r.get('bulk', False)))
                if o['pr']:
                    o['rp'] = round(float(r['price']) * (1.0 if not r.get('bulk', False) else 1.0), 2)   # regular price
                    o['ps'] = PS['since'].get(f"{city}|{ch}|{r['code']}")                                    # on promotion since
                offers[k].append(o)
        cobj['chains'][short] = dict(stores=int(s[s.chain == ch].store.nunique()), offers=offers)
    out['cities'][city] = cobj

# same product listed by several stores of a chain at different prices: keep the lowest
for v in out['cities'].values():
    for cv in v['chains'].values():
        for k, ps in cv['offers'].items():
            if not ps: continue
            best = {}
            for p in ps:
                key = (p['n'], p['s'], p['w'])
                if key not in best or p['p'] < best[key]['p'] or (p['p'] == best[key]['p'] and p['pr']): best[key] = p
            cv['offers'][k] = list(best.values())
# typical pack of archive items, for chains that list them without a size
import statistics
for k, ing in out['ingredients'].items():
    if ing['manual'] is not None: continue
    ss = [p['s'] for v in out['cities'].values() for cv in v['chains'].values() for p in cv['offers'].get(k) or [] if not p['w']]
    loose = [1 for v in out['cities'].values() for cv in v['chains'].values() for p in cv['offers'].get(k) or [] if p['w']]
    ing['pk'] = None if (not ss or len(loose) > len(ss)) else statistics.median(ss)
# chains missing from the newest archive keep their last known prices
out['asof'] = json.load(open(_os.path.join(W, 'asof.json'))) if _os.path.exists(_os.path.join(W, 'asof.json')) else {}
js = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
open(_os.path.join(ROOT, 'data.json'), 'w').write(js)
print(len(js) // 1024, 'KB')
for c, v in out['cities'].items():
    print(v['name'], {ch: (cv['stores'], len(cv['offers'])) for ch, cv in v['chains'].items()})
