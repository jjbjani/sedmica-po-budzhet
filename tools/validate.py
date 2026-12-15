import os as _os
T = _os.path.dirname(_os.path.abspath(__file__)); ROOT = _os.path.dirname(T); W = _os.path.join(T, 'work')
import json, sys, re
sys.path.insert(0, T)
from ingredients import I, ALLERGEN
from recipes import R

CITY = sys.argv[1] if len(sys.argv) > 1 else '68134'
P = json.load(open(_os.path.join(W, f'ingredient_prices_{CITY}.json')))
SOF = json.load(open(_os.path.join(W, 'ingredient_prices_68134.json')))
for k, v in P.items():   # no data in this city -> Sofia price, marked
    if v['price'] is None and SOF[k]['price'] is not None:
        P[k] = dict(SOF[k], source='от София (няма данни за града)')
PORTIONS = 4
KCAL = {'breakfast': (250, 800), 'main': (350, 1100), 'side': (40, 450), 'dessert': (120, 750)}
APPL_HINT = {'oven': r'(?<!из)печете|фурна|°C', 'stove': r'запърж|сварете|варете|задуш|пърж|тиган|затоплете|разтопено|запечат|бланширайте|карамелизир|разтоп|вряща|сироп'}

problems, rows = [], []
for rc in R:
    p = []
    cost = cost_low = kcal = prot = carb = fat = 0
    flags, manual = set(), []
    for iid, q in rc['ing'].items():
        if iid not in I: p.append(f'непозната съставка {iid}'); continue
        d, pr = I[iid], P[iid]
        if pr['price'] is None: p.append(f'няма цена: {d["name"]}'); continue
        cost += q * pr['price']
        cost_low += q * min((pr.get('per_chain') or {'x': pr['price']}).values())
        if pr['source'] != 'архив' and pr['price'] * q >= 0.05: manual.append(d['name'])
        mult = q if d['unit'] == 'pc' else q * 10      # kg/l -> per-100 g units
        kcal += mult * d['kcal']; prot += mult * d['p']; carb += mult * d['c']; fat += mult * d['f']
        flags |= d['flags']
        if 'meat' in d['flags'] or 'fish' in d['flags']:
            if q / rc.get('serves', PORTIONS) > 0.4: p.append(f'много месо/риба на порция: {d["name"]} {q/PORTIONS*1000:.0f} г')
    per = kcal / rc.get('serves', PORTIONS)
    lo, hi = KCAL[rc['meal']]
    if not lo <= per <= hi: p.append(f'калории на порция извън {lo}–{hi}: {per:.0f}')
    text = ' '.join(rc['steps']).lower()
    for a, rx in APPL_HINT.items():
        if re.search(rx, text) and a not in rc['appl'] and not (a == 'oven' and 'airfryer' in rc['appl'] and 'фурна' not in text.replace('фрайъра','')):
            p.append(f'стъпките изискват {a}, а не е в уредите')
    for a in rc['appl']:
        if a in APPL_HINT and not re.search(APPL_HINT[a], text): p.append(f'уред {a} е посочен, но не личи от стъпките')
    vegetarian = not ({'meat', 'fish'} & flags)
    vegan = vegetarian and not ({'dairy', 'egg'} & flags) and 'honey' not in rc['ing']
    tags = (['веган'] if vegan else ['вегетарианско'] if vegetarian else []) \
        + (['без свинско'] if 'pork' not in flags else []) + (['без глутен'] if 'gluten' not in flags else []) \
        + (['за деца'] if rc['kid'] else []) + ([f'meal prep {rc["keeps"]} дни'] if rc['keeps'] >= 2 else []) \
        + (['до 30 мин.'] if rc['time'] <= 30 else [])
    allergens = [ALLERGEN[f] for f in ALLERGEN if f in flags]
    if p: problems.append((rc['name'], p))
    rows.append(dict(id=rc['id'], name=rc['name'], meal=rc['meal'], cuisine=rc['cuisine'], time=rc['time'],
                     appl=rc['appl'], tags=tags, allergens=allergens, kcal=round(per), protein=round(prot / rc.get('serves', PORTIONS)),
                     carbs=round(carb / rc.get('serves', PORTIONS)), fat=round(fat / rc.get('serves', PORTIONS)), cost=round(cost, 2),
                     cost_portion=round(cost / rc.get('serves', PORTIONS), 2), serves=rc.get('serves', PORTIONS), cost_cheapest=round(cost_low, 2), manual=manual,
                     ingredients=[dict(id=i, name=I[i]['name'], qty=q, unit=I[i]['unit'], price_unit=P[i]['price'],
                                       price_source=P[i]['source']) for i, q in rc['ing'].items()],
                     steps=rc['steps'], keeps_days=rc['keeps'], kid_friendly=rc['kid']))

print(len(R), 'recipes;', len(problems), 'with problems')
for n, p in problems: print(' -', n, '|', '; '.join(p))
json.dump(dict(portions=PORTIONS, recipes=rows), open(_os.path.join(W, f'recipes_out_{CITY}.json'), 'w'), ensure_ascii=False, indent=1)
for x in sorted(rows, key=lambda x: x['cost_portion']):
    print(f"{x['name']:<42} {x['meal']:<9} {x['cost']:>6.2f} € {x['cost_portion']:>5.2f}/порц  {x['kcal']:>4} kcal  {x['protein']:>3}g P  {','.join(x['tags'])}  ръчни:{','.join(x['manual'])}")
