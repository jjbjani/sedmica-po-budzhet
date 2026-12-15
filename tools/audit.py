import os as _os
T = _os.path.dirname(_os.path.abspath(__file__)); ROOT = _os.path.dirname(T); W = _os.path.join(T, 'work')
import json, math, sys
sys.path.insert(0, T)
D = json.load(open(_os.path.join(ROOT, 'data.json'))); A = json.load(open(_os.path.join(W, 'audit.json')))
I = D['ingredients']; R = D['recipes']
from ingredients import I as SRC
bad = []
def chk(cond, msg):
    if not cond: bad.append(msg)
# 1. recipe nutrition: recompute from the Python source of truth, compare with page (JS) and with the sheet (validate output)
vout = {r['id']: r for r in json.load(open(_os.path.join(W, 'recipes_out_68134.json')))['recipes']}
pr = json.load(open(_os.path.join(W, 'ingredient_prices_68134.json')))
for rc, f in zip(R, A['allFacts']):
    kcal = sum((q if SRC[i]['unit'] == 'pc' else q * 10) * SRC[i]['kcal'] for i, q in rc['ing'].items()) / rc['sv']
    chk(abs(kcal - f['kcal']) < 0.5, f"kcal page {rc['id']} {f['kcal']:.0f} vs {kcal:.0f}")
    chk(abs(kcal - vout[rc['id']]['kcal']) < 1, f"kcal sheet {rc['id']} {vout[rc['id']]['kcal']} vs {kcal:.0f}")
    cost = sum(q * pr[i]['price'] for i, q in rc['ing'].items())
    chk(abs(cost - vout[rc['id']]['cost']) < 0.011, f"cost sheet {rc['id']} {vout[rc['id']]['cost']} vs {cost:.2f}")
    chk(abs(vout[rc['id']]['cost_portion'] - cost / rc['sv']) < 0.011, f"cost/portion {rc['id']}")
    for i, q in rc['ing'].items(): chk(q > 0, f"qty {rc['id']} {i}")
# 2. plans: quantities, packs, prices, totals, leftovers
offers = {}
for cid, c in D['cities'].items():
    for ch, cv in c['chains'].items():
        for k, ps in cv['offers'].items():
            for p in ps or []: offers[(cid, ch, k, p['n'])] = p
for pl in A['out']:
    if 'error' in pl: bad.append(f"plan {pl['n']} error {pl['error']}"); continue
    cfg, tag = pl['cfg'], f"plan {pl['n']}/{pl['seed']}"
    need = {}
    for m in pl['meals']:
        rc = R[m['recipe']]
        if m['leftover']: chk(m['cookFor'] == 0, f"{tag} leftover cooks"); continue
        f = m['cookFor'] / rc['sv']
        chk(m['cookFor'] >= m['eat'] - 1e-9, f"{tag} cooks less than eaten {rc['id']}")
        for i, q in rc['ing'].items(): need[i] = need.get(i, 0) + q * f
    for i in set(need) | set(pl['need']): chk(abs(need.get(i, 0) - pl['need'].get(i, 0)) < 1e-6, f"{tag} need {i} {need.get(i)} vs {pl['need'].get(i)}")
    b = pl['bill']; tot = 0; waste = 0
    for l in b['lines']:
        chk(abs(l['qty'] - need[l['id']]) < 1e-6, f"{tag} line qty {l['id']}")
        if l['kind'] == 'pantry': chk(l['pay'] == 0, f"{tag} pantry paid"); continue
        ing = I[l['id']]
        if l.get('product') is not None:
            key = l['swapTo'] if l['kind'] == 'swap' else l['id']
            p = offers.get((cfg['city'], l['ch'], key, l['product']))
            chk(p is not None, f"{tag} product not in chain {l['ch']} {l['product']}")
            if p:
                if p['w']: chk(abs(l['pay'] - l['qty'] * p['p']) < 1e-6, f"{tag} weight pay {l['id']}")
                else:
                    n = l['packs']; used = math.ceil(l['qty'] - 1e-9) if l['unit'] == 'pc' else l['qty']
                    chk(n * p['s'] >= used - 1e-6 and (n - 1) * p['s'] < used - 1e-9, f"{tag} pack count {l['id']} {n}×{p['s']} for {used}")
                    chk(abs(l['pay'] - n * p['p']) < 1e-6, f"{tag} pack pay {l['id']}")
                    chk(abs(l['left'] - (n * p['s'] - used)) < 1e-6, f"{tag} left {l['id']}")
                    waste += l['left'] * p['p'] / p['s']
        else:
            src = I[l['swapTo']] if l['kind'] == 'swap' else ing
            u = src['manual'] if src['manual'] is not None else D['cities'][cfg['city']]['median'][l['swapTo'] if l['kind'] == 'swap' else l['id']]
            if l['unit'] == 'pc': chk(abs(l['pay'] - math.ceil(l['qty'] - 1e-9) * u) < 1e-6, f"{tag} pc pay {l['id']}")
            elif src.get('pk'):
                n = math.ceil(l['qty'] / src['pk'] - 1e-9)
                chk(l['packs'] == max(1, n) and abs(l['pay'] - l['packs'] * src['pk'] * u) < 1e-6, f"{tag} typical pack {l['id']}")
                waste += l['left'] * u
            else: chk(abs(l['pay'] - l['qty'] * u) < 1e-6, f"{tag} loose pay {l['id']}")
        chk(l['pay'] > 0, f"{tag} zero pay {l['id']}")
        tot += l['pay']
    chk(abs(tot - b['total']) < 1e-6, f"{tag} total {b['total']} vs {tot}")
    chk(abs(waste - b['waste']) < 1e-6, f"{tag} waste {b['waste']} vs {waste}")
    # options: the chosen one costs 0 more, the others' differences are real week totals
    for i, os in pl['opts'].items():
        cur = [o for o in os if o['k'] == pl['meals'][int(i)]['recipe']]
        chk(len(cur) == 1 and abs(cur[0]['delta']) < 1e-9, f"{tag} option current delta")
print(len(bad), 'problems'); print('\n'.join(bad[:40]))
if bad: sys.exit(1)
# spot: cheapest week, typical costs
for pl in A['out'][:6]:
    if 'bill' in pl: print(pl['n'], pl['seed'], round(pl['bill']['total'], 2), 'остава', round(pl['bill']['waste'], 2))
