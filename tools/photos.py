"""Снимки на ястията: свързва снимките в img/dishes/ с рецептите и ги смалява.

Името на файла може да е:
  - id на рецептата, както е в таблицата с промптовете (chirpan_meatballs.jpg), или
  - името на ястието на български (Кюфтета по чирпански.jpg) – малки/главни букви и тирета не са важни.
Всяка разпозната снимка става img/dishes/<id>.jpg, най-много 900 px широка, около 60–100 KB.
Списъкът img/dishes/list.json казва на приложението кои ястия имат снимка.
Неразпознатите файлове остават, както са, и се изписват в лога.
"""
import os, re, sys, json, hashlib, unicodedata

T = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(T)
DIR = os.path.join(ROOT, 'img', 'dishes')
sys.path.insert(0, T)
from recipes import R

def norm(s):
    s = unicodedata.normalize('NFC', s).lower()
    s = re.sub(r'\.(jpe?g|png|webp)$', '', s)
    s = re.sub(r'[\s_\-–—,.()„“"\']+', ' ', s).strip()
    return s

def main():
    from PIL import Image, ImageOps
    os.makedirs(DIR, exist_ok=True)
    by = {}
    for r in R:
        by[norm(r['id'])] = r['id']; by[norm(r['name'])] = r['id']
    unknown, done = [], []
    for f in sorted(os.listdir(DIR)):
        p = os.path.join(DIR, f)
        if not os.path.isfile(p) or not re.search(r'\.(jpe?g|png|webp)$', f, re.I): continue
        rid = by.get(norm(f))
        if not rid: unknown.append(f); continue
        out = os.path.join(DIR, rid + '.jpg')
        small = f == rid + '.jpg' and os.path.getsize(p) <= 160_000
        if not small:
            im = ImageOps.exif_transpose(Image.open(p)).convert('RGB')
            if im.width > 900: im = im.resize((900, round(im.height * 900 / im.width)), Image.LANCZOS)
            im.save(out + '.tmp', 'JPEG', quality=80, optimize=True, progressive=True)
            if p != out: os.remove(p)
            os.replace(out + '.tmp', out)
            done.append(f'{f} → {rid}.jpg')
    lst = {}
    for f in sorted(os.listdir(DIR)):
        m = re.fullmatch(r'(.+)\.jpg', f)
        if m and m.group(1) in {r['id'] for r in R}:
            h = hashlib.sha1(open(os.path.join(DIR, f), 'rb').read()).hexdigest()[:8]
            lst[m.group(1)] = f'img/dishes/{f}?v={h}'
    old = open(os.path.join(DIR, 'list.json'), encoding='utf-8').read() if os.path.exists(os.path.join(DIR, 'list.json')) else ''
    new = json.dumps(lst, ensure_ascii=False, indent=0)
    if new != old: open(os.path.join(DIR, 'list.json'), 'w', encoding='utf-8').write(new)
    for x in done: print('  обработена:', x)
    for x in unknown: print('  НЕ Е РАЗПОЗНАТА (преименувай я с id или името на ястието):', x)
    print(f'Снимки на ястия: {len(lst)} от {len(R)} рецепти.')

if __name__ == '__main__':
    main()
