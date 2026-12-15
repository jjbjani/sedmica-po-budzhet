"""Per-chain availability and price of every whitelisted ingredient, then which recipes each chain can supply.
available  = the chain's file for that city has at least one product that matches the ingredient (category + name filter)
price      = cheapest parseable unit price in that chain; if the chain sells it but no size can be read -> city median, flagged
substitute = when the chain lacks an ingredient, an allowed swap that it does have"""
import os as _os
T = _os.path.dirname(_os.path.abspath(__file__)); ROOT = _os.path.dirname(T); W = _os.path.join(T, 'work')

import json, re, sys, statistics
import pandas as pd
sys.path.insert(0, T)
from ingredients import I
from recipes import R

df = pd.read_pickle(_os.path.join(W, 'all.pkl'))
df['eff'] = df.price.where(~((df.promo > 0) & (df.promo < df.price)), df.promo)
df['low'] = df.name.str.lower().str.replace(',', '.', regex=False)

CITIES = {'68134': ('София', {'Кауфланд България': 'Кауфланд', 'Лидл България': 'Лидл', 'Билла (Билла България ЕООД)': 'Билла',
                               'ФАНТАСТИКО (ФАНТАСТИКО ГРУП ООД)': 'Фантастико', 'T Market (Максима България ЕООД)': 'T Market',
                               'Магазини ДАР (Никон НК ЕООД)': 'ДАР', 'КОМЕ СВА (КОМЕ ООД)': 'Коме сва', 'KAM (КAM 2014 ЕООД)': 'КАМ'}),
          '68850': ('Стара Загора', {'СИБИЕС МАРКЕТ (СИБИЕС ООД)': 'Сибиес маркет', 'Билла (Билла България ЕООД)': 'Билла',
                                     'Кауфланд България': 'Кауфланд', 'Лидл България': 'Лидл'})}
# allowed swaps when a chain lacks an ingredient (same role in the dish)
SUBS = {'spaghetti': ['pasta'], 'pasta': ['spaghetti'], 'kashkaval': ['cheese'], 'cottage': ['cheese'],
        'olive_oil': ['oil'], 'pork_neck': ['pork_shoulder', 'pork_stew'], 'pork_stew': ['pork_shoulder', 'pork_neck'],
        'pork_shoulder': ['pork_stew', 'pork_neck'], 'chicken_legs': ['chicken'], 'chicken': ['chicken_legs'],
        'chicken_fillet': ['chicken'], 'beans': ['beans_can'], 'beans_can': ['beans'], 'tom_paste': ['tom_can'],
        'tom_can': ['tom_paste', 'tomato'], 'filo': [], 'mince': [], 'hake': ['mackerel']}

num = r'(\d+(?:\.\d+)?)'
def size(low, unit):
    if unit == 'pc':
        m = re.search(r'(\d+)\s*бр', low) or re.search(r'\b[sml]\s?(\d{1,2})\b', low)
        return float(m.group(1)) if m else None
    m = re.search(num + r'\s*[xх*]\s*' + num + r'\s*(кг|kg|гр?|g|мл|ml|л|l)\b', low)
    if m: k, q, u = float(m.group(1)), float(m.group(2)), m.group(3)
    else:
        m = re.search(num + r'\s*(кг|kg|гр|г|gr|g|мл|ml|л|l)(?![a-zа-я])', low)
        if not m: return 1.0 if re.search(r'(на|/|\b)\s*кг|\bkg\b|кг\.?\*|кг$', low) else None
        k, q, u = 1, float(m.group(1)), m.group(2)
    if u in ('гр', 'г', 'gr', 'g', 'мл', 'ml'): q /= 1000
    return k * q
def loose_size(l, unit):
    if re.search(r'[~≈]|ок\.|\d+[.]?\d*\s*-\s*\d', l): return 1.0
    z = size(l, unit); return z if (z is not None and z < 0.95) else 1.0

result = {}
for city, (cname, chains) in CITIES.items():
    s = df[(df.city == city) & (df.price > 0) & df.chain.isin(chains)]
    cityP = json.load(open(_os.path.join(W, f'ingredient_prices_{city}.json')))
    avail = {}   # (chain, ing) -> dict(price, how)
    for iid, d in I.items():
        if d['src'][0] == 'manual': continue
        _, cats, inc, exc = d['src']
        x = s[s.cat.isin(cats)]
        if inc: x = x[x.low.str.contains(inc, regex=True)]
        if exc: x = x[~x.low.str.contains(exc, regex=True)]
        loose = all((15 <= c <= 30) or (50 <= c <= 61) for c in cats)
        for ch, short in chains.items():
            y = x[x.chain == ch].copy()
            if y.empty: continue
            y['size'] = [loose_size(l, d['unit']) if loose else size(l, d['unit']) for l in y.low]
            if loose and all(15 <= c <= 30 for c in cats) and 29 not in cats:
                y = y[y.low.str.contains(r'кг|kg|[~≈]|ок\.|насип|щанд|тарелка', regex=True)]
            y = y[y['size'].notna() & (y['size'] > 0)]
            if not y.empty:
                up = (y.eff / y['size']); med = cityP[iid]['price'] or up.median()
                up = up[(up > med / (2.2 if loose else 4)) & (up < med * 4)]
            if y.empty or up.empty:
                avail[(short, iid)] = dict(price=cityP[iid]['price'], how='продава се, грамажът е неизвестен')
            else:
                avail[(short, iid)] = dict(price=round(float(up.min()), 2), how='цена от веригата')
    per_chain = {}
    for short in chains.values():
        recs = []
        for rc in R:
            cost, missing, swaps, approx = 0, [], [], []
            for iid, q in rc['ing'].items():
                d = I[iid]
                if d['src'][0] == 'manual':
                    cost += q * d['src'][1]; continue
                a = avail.get((short, iid))
                if a is None:
                    alt = next((s2 for s2 in SUBS.get(iid, []) if (short, s2) in avail), None)
                    if alt is None: missing.append(d['name']); continue
                    swaps.append(f"{d['name']} → {I[alt]['name']}"); a = avail[(short, alt)]
                if a['how'] != 'цена от веригата': approx.append(d['name'])
                cost += q * a['price']
            status = 'няма съставка' if missing else ('със замяна' if swaps else 'пълна')
            recs.append(dict(id=rc['id'], name=rc['name'], meal=rc['meal'], status=status, cost=round(cost, 2) if not missing else None,
                             missing=missing, swaps=swaps, approx=approx))
        per_chain[short] = recs
    stock = {short: sorted(I[i]['name'] for i in I if I[i]['src'][0] == 'db' and (short, i) not in avail) for short in chains.values()}
    result[city] = dict(city=cname, chains=per_chain, not_sold=stock)

json.dump(result, open(_os.path.join(W, 'chains_out.json'), 'w'), ensure_ascii=False, indent=1)
for city, v in result.items():
    print('==', v['city'])
    for ch, recs in v['chains'].items():
        full = [r for r in recs if r['status'] == 'пълна']; sw = [r for r in recs if r['status'] == 'със замяна']; no = [r for r in recs if r['status'] == 'няма съставка']
        ok = full + sw; mains = [r for r in ok if r['meal'] == 'main']
        avg = round(sum(r['cost'] for r in mains) / len(mains) / 4, 2) if mains else None
        apx = sum(1 for r in ok if r['approx'])
        print(f"{ch:<14} пълни {len(full):>2}  със замяна {len(sw):>2}  невъзможни {len(no):>2}  ср.порция основно {avg}  с приблиз. цена {apx}  не продава: {', '.join(v['not_sold'][ch])}")
