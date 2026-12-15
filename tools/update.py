"""Автоматично обновяване на цените от kolkostruva.bg/opendata.

Какво прави:
 1. Гледа до коя дата са цените в data.json.
 2. За всеки следващ ден до днес проверява дали има архив YYYY-MM-DD.zip и го сваля.
 3. Обновява историята на промоциите за всеки нов ден.
 4. С последния ден изчислява цените, рецептите и data.json.
 5. Проверява всички сметки; ако има грешка, спира и НЕ записва нищо.
 6. Сменя версията в sw.js, за да вземат телефоните новите цени.

Пускане ръчно:  python tools/update.py
С готови архиви: python tools/update.py --zip 2026-12-11.zip [още.zip ...]   (датата се взима от името)
"""
import os, sys, io, json, glob, shutil, zipfile, datetime, subprocess, urllib.request, urllib.error
import pandas as pd

T = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(T)
W = os.path.join(T, 'work'); S = os.path.join(T, 'state')
URL = 'https://kolkostruva.bg/opendata_files/{}.zip'
CITIES = {'68134', '68850'}                                   # София, Стара Загора
SHORT = {'Кауфланд България': 'Кауфланд', 'Лидл България': 'Лидл', 'Билла (Билла България ЕООД)': 'Билла',
         'ФАНТАСТИКО (ФАНТАСТИКО ГРУП ООД)': 'Фантастико', 'T Market (Максима България ЕООД)': 'T Market',
         'Магазини ДАР (Никон НК ЕООД)': 'ДАР', 'КОМЕ СВА (КОМЕ ООД)': 'Коме сва', 'KAM (КAM 2014 ЕООД)': 'КАМ',
         'СИБИЕС МАРКЕТ (СИБИЕС ООД)': 'Сибиес маркет'}        # веригите в приложението

def log(*a): print(*a, flush=True)

def download(day):
    """The day's archive as bytes, or None if it is not published (yet)."""
    req = urllib.request.Request(URL.format(day), headers={'User-Agent': 'sedmica-po-budzhet price updater (github.com/jjbjani)'})
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            b = r.read()
    except urllib.error.HTTPError as e:
        if e.code == 404: return None
        raise
    if not b.startswith(b'PK'): return None                    # an HTML page instead of a ZIP
    return b

def load(zbytes):
    """All price rows of the two cities from one daily archive (same parsing as before)."""
    dfs = []
    with zipfile.ZipFile(io.BytesIO(zbytes)) as z:
        for n in z.namelist():
            if not n.lower().endswith('.csv'): continue
            chain = os.path.basename(n).rsplit('_', 1)[0]
            try: d = pd.read_csv(z.open(n), dtype=str, on_bad_lines='skip', encoding='utf-8')
            except Exception as e: log('  пропуснат файл', chain, e); continue
            if len(d.columns) != 7: log('  непознати колони', chain, list(d.columns)); continue
            d.columns = ['city', 'store', 'name', 'code', 'cat', 'price', 'promo']
            d = d[d.city.isin(CITIES)]
            d['chain'] = chain; dfs.append(d)
    if not dfs: raise SystemExit('Архивът няма CSV файлове с очаквания формат.')
    df = pd.concat(dfs, ignore_index=True)
    for c in ['price', 'promo']: df[c] = pd.to_numeric(df[c].str.replace(',', '.'), errors='coerce')
    df['cat'] = pd.to_numeric(df['cat'], errors='coerce')
    return df

def promo_step(day, df, ps):
    """One more day of promotion history: since when each product is on promotion."""
    p = df[(df.promo > 0) & (df.promo < df.price)]
    on = {'|'.join(k) for k in zip(p.city, p.chain, p.code)}
    seen = set(df.chain)
    on |= {k for k in ps['since'] if k.split('|')[1] not in seen}   # a chain missing today: unknown, not ended
    since = {k: ps['since'].get(k, day) for k in on}
    ps['since'] = since
    if day not in ps['days']: ps['days'].append(day)
    return sum(1 for v in since.values() if v == day)

def run(*cmd):
    r = subprocess.run(cmd, cwd=T, capture_output=True, text=True)
    if r.returncode != 0:
        log(r.stdout[-3000:], r.stderr[-3000:]); raise SystemExit(f'Спря на: {" ".join(cmd)}')
    return r.stdout

def main():
    os.makedirs(W, exist_ok=True); os.makedirs(S, exist_ok=True)
    data = json.load(open(os.path.join(ROOT, 'data.json'), encoding='utf-8'))
    last = datetime.date.fromisoformat(data['date'])
    psf = os.path.join(S, 'promo_since.json')
    ps = json.load(open(psf, encoding='utf-8')) if os.path.exists(psf) else {'days': [], 'since': {}}
    seenf = os.path.join(S, 'chain_seen.json')                # last day each chain was in an archive
    seen = json.load(open(seenf, encoding='utf-8')) if os.path.exists(seenf) else {}

    zips = {}
    if '--zip' in sys.argv:                                  # a downloaded archive given by hand
        import re as _re
        for f in sys.argv[sys.argv.index('--zip') + 1:]:
            m = _re.search(r'\d{4}-\d{2}-\d{2}', os.path.basename(f))
            if not m: raise SystemExit(f'В името на {f} няма дата ГГГГ-ММ-ДД.')
            zips[m.group(0)] = open(f, 'rb').read()
    else:
        today = datetime.date.today(); d = last + datetime.timedelta(days=1)
        while d <= today:
            b = download(d.isoformat())
            log(d.isoformat(), 'няма архив' if b is None else f'свален, {len(b) // 1024 // 1024} MB')
            if b: zips[d.isoformat()] = b
            d += datetime.timedelta(days=1)
    days = sorted(k for k in zips if k > data['date'])
    # recipes, products or pack sizes changed (new files in tools/): rebuild the current day even without new prices
    import hashlib
    code = hashlib.sha1(b''.join(open(os.path.join(T, f), 'rb').read() for f in sorted(os.listdir(T))
                                 if f.endswith('.py') and f != 'update.py')).hexdigest()
    codef = os.path.join(S, 'code_hash.txt')
    changed = (open(codef).read().strip() if os.path.exists(codef) else '') != code
    if not days and changed:
        b = zips.get(data['date']) or download(data['date'])
        if b is None: raise SystemExit(f"Рецептите са променени, но архивът за {data['date']} не може да се свали.")
        zips[data['date']] = b; days = [data['date']]
        log('Рецептите или продуктите са променени – изчислявам наново цените към', data['date'])
    if not days:
        log('Няма нови цени. Нищо не е променено.'); return

    loaded = {}
    for day in days:                                         # a broken archive is skipped, the others still count
        try: loaded[day] = load(zips[day])
        except BaseException as e: log(day, 'архивът не може да се прочете, прескачам го:', e); continue
        if day in ps['days']: log(day, len(loaded[day]), 'реда за двата града (промоциите вече са отчетени)')
        else: log(day, len(loaded[day]), 'реда за двата града, нови промоции:', promo_step(day, loaded[day], ps))
    if not loaded: raise SystemExit('Нито един от новите архиви не може да се прочете.')
    seen0 = dict(seen)
    py = sys.executable
    shutil.copy(os.path.join(ROOT, 'data.json'), os.path.join(W, 'data_before.json'))
    json.dump(ps, open(os.path.join(W, 'promo_since.json'), 'w', encoding='utf-8'), ensure_ascii=False)

    def build(day):
        """data.json with the prices of `day`; False (and data.json untouched) if any check fails."""
        nonlocal seen
        seen = dict(seen0)
        for d, x in loaded.items():
            if d <= day:
                for c in SHORT:
                    if c in set(x.chain): seen[c] = d
        df = loaded[day]
        # a chain missing from this archive keeps its last known prices (and the app shows the date):
        # its rows are taken again from the archive of the last day it was there (kolkostruva keeps old archives)
        have = set(df.chain); asof = {}; old = {}
        for c in SHORT:
            if c in have or c not in seen: continue
            d0 = seen[c]
            if d0 not in old:
                b = loaded.get(d0)
                if b is None:
                    z = zips.get(d0) or download(d0)
                    if z is None: log('  няма архив', d0, 'за', SHORT[c]); continue
                    b = load(z)
                old[d0] = b
            rows = old[d0][old[d0].chain == c]
            if rows.empty: continue
            df = pd.concat([df, rows], ignore_index=True); asof[SHORT[c]] = d0
            log('  няма данни за', SHORT[c], '- остават цените към', d0)
        json.dump(asof, open(os.path.join(W, 'asof.json'), 'w', encoding='utf-8'), ensure_ascii=False)
        df.to_pickle(os.path.join(W, 'all.pkl'))
        open(os.path.join(W, 'day.txt'), 'w').write(day)
        try:
            for city in sorted(CITIES): run(py, 'prices.py', city)
            for city in sorted(CITIES): run(py, 'validate.py', city)
            log(run(py, 'export.py').strip().splitlines()[-1])
            run('node', 'audit_dump.js')
            log(run(py, 'audit.py').strip().splitlines()[0])    # "0 problems", else it stops
            return True
        except SystemExit as e:
            log('  проверката не мина за', day, '-', e)
            shutil.copy(os.path.join(W, 'data_before.json'), os.path.join(ROOT, 'data.json'))
            return False

    # newest day first; if its data fails the checks, the day before it is published instead
    day = next((d for d in sorted(loaded, reverse=True) if build(d)), None)
    if day is None:
        raise SystemExit('Проверката на сметките не мина за нито един нов ден. data.json не е променян.')
    if day != max(loaded): log('ВНИМАНИЕ: денят', max(loaded), 'не мина проверката; публикувани са цените към', day)

    # state for the next run, only when everything passed
    json.dump(ps, open(psf, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(seen, open(seenf, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    open(codef, 'w').write(code)
    swf = os.path.join(ROOT, 'sw.js'); sw = open(swf, encoding='utf-8').read()
    import re
    sw = re.sub(r"const VERSION = '[^']*';", f"const VERSION = 'auto-{day}';", sw)
    open(swf, 'w', encoding='utf-8').write(sw)
    log('Готово: цени към', day)

if __name__ == '__main__':
    main()
