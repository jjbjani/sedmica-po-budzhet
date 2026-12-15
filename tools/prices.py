"""Price every whitelisted ingredient from the kolkostruva archive (Sofia).
price_eur = median over chains of each chain's cheapest unit price (robust to one odd row)."""
import os as _os
T = _os.path.dirname(_os.path.abspath(__file__)); ROOT = _os.path.dirname(T); W = _os.path.join(T, 'work')

import re, json, statistics, sys
CITY = sys.argv[1] if len(sys.argv) > 1 else '68134'
import pandas as pd
from ingredients import I

CHAINS = {'Кауфланд България': 'Кауфланд', 'Лидл България': 'Лидл', 'Билла (Билла България ЕООД)': 'Билла',
          'ФАНТАСТИКО (ФАНТАСТИКО ГРУП ООД)': 'Фантастико', 'T Market (Максима България ЕООД)': 'T Market',
          'Магазини ДАР (Никон НК ЕООД)': 'ДАР', 'КОМЕ СВА (КОМЕ ООД)': 'Коме сва', 'KAM (КAM 2014 ЕООД)': 'КАМ',
          'Бурлекс (ЦБА ЕАД)': 'ЦБА',
          'СИБИЕС МАРКЕТ (СИБИЕС ООД)': 'Сибиес маркет', 'Б 2006 ЕООД': 'Б 2006'}

df = pd.read_pickle(_os.path.join(W, 'all.pkl'))
s = df[(df.city == CITY) & (df.price > 0) & df.chain.isin(CHAINS)].copy()
s['eff'] = s.price.where(~((s.promo > 0) & (s.promo < s.price)), s.promo)
s['low'] = s.name.str.lower().str.replace(',', '.', regex=False)

num = r'(\d+(?:\.\d+)?)'
def size(low, unit):
    if unit == 'pc':
        m = re.search(r'(\d+)\s*бр', low) or re.search(r'\b[sml]\s?(\d{1,2})\b', low)
        return float(m.group(1)) if m else None
    m = re.search(num + r'\s*[xх*]\s*' + num + r'\s*(кг|kg|гр?|g|мл|ml|л|l)\b', low)
    if m:
        k, q, u = float(m.group(1)), float(m.group(2)), m.group(3)
    else:
        m = re.search(num + r'\s*(кг|kg|гр|г|gr|g|мл|ml|л|l)(?![a-zа-я])', low)
        if not m:
            return 1.0 if re.search(r'(на|/|\b)\s*кг|\bkg\b|кг\.?\*|кг$', low) else None
        k, q, u = 1, float(m.group(1)), m.group(2)
    if u in ('гр', 'г', 'gr', 'g', 'мл', 'ml'):
        q /= 1000
    return k * q

def loose_size(l, unit):
    if re.search(r'[~≈]|ок\.|\d+[.]?\d*\s*-\s*\d', l): return 1.0
    z = size(l, unit)
    return z if (z is not None and z < 0.95) else 1.0

out = {}
for iid, d in I.items():
    src = d['src']
    if src[0] == 'manual':
        out[iid] = dict(price=src[1], source='ръчна', chains=0, cheapest=None); continue
    _, cats, inc, exc = src
    x = s[s.cat.isin(cats)]
    if inc: x = x[x.low.str.contains(inc, regex=True)]
    if exc: x = x[~x.low.str.contains(exc, regex=True)]
    x = x.copy()
    loose = all((15 <= c <= 30) or (50 <= c <= 61) for c in cats)
    if loose:
        x['size'] = [loose_size(l, d['unit']) for l in x.low]
        if all(15 <= c <= 30 for c in cats) and 29 not in cats:
            x = x[x.low.str.contains(r'кг|kg|[~≈]|ок\.|насип|щанд|тарелка', regex=True)]
    else:
        x['size'] = [size(l, d['unit']) for l in x.low]
    x = x[x['size'].notna() & (x['size'] > 0)]
    if x.empty:
        out[iid] = dict(price=None, source='няма данни', chains=0, cheapest=None); continue
    x['up'] = x.eff / x['size']
    med = x.up.median()
    x = x[(x.up > med / (2.2 if loose else 4)) & (x.up < med * 4)]
    per_chain = x.groupby('chain').up.min()
    best = x.loc[x.up.idxmin()]
    out[iid] = dict(price=round(float(statistics.median(per_chain)), 2), source='архив', chains=int(len(per_chain)),
                    cheapest=dict(chain=CHAINS[best.chain], name=best['name'], unit_price=round(float(best.up), 2)),
                    per_chain={CHAINS[k]: round(float(v), 2) for k, v in per_chain.items()})

json.dump(out, open(_os.path.join(W, f'ingredient_prices_{CITY}.json'), 'w'), ensure_ascii=False, indent=1)
for k, v in out.items():
    print(f"{I[k]['name']:<22} {I[k]['unit']:<3} {str(v['price']):>6}  {v['source']:<10} вериги={v['chains']}  "
          f"{(v['cheapest'] or {}).get('chain','')}: {(v['cheapest'] or {}).get('name','')[:40]} {(v['cheapest'] or {}).get('unit_price','')}")
