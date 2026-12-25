// Пази приложението в телефона, за да се отваря и без интернет.
// При всяко качване на нови файлове смени VERSION, за да се изтеглят наново.
const VERSION = 'auto-2026-12-24';
const CORE = ['./', 'index.html', 'app.js', 'planner.js', 'data.json', 'manifest.json'];
const IMGS = ['img/appl.jpg', 'img/appl2.jpg', 'img/diet_head.jpg', 'img/dis_cabbage.jpg', 'img/dis_fish.jpg', 'img/dis_lentils.jpg', 'img/dis_mince.jpg', 'img/dis_mushrooms.jpg', 'img/dis_pepper.jpg', 'img/dis_pork.jpg', 'img/dis_zucchini.jpg', 'img/home_head.jpg', 'img/kcal_head.jpg', 'img/logo.svg', 'img/mode_auto.png', 'img/mode_choose.png', 'img/prod_head.jpg', 'img/set_adult.png', 'img/set_head.jpg', 'img/set_kid.png', 'img/shop_head.jpg', 'img/table.jpg', 'img/th_appl.jpg', 'img/th_diet.jpg', 'img/th_home.jpg', 'img/th_kcal.jpg', 'img/th_prod.jpg', 'img/th_shop.jpg', 'img/w1.jpg', 'img/w2.jpg', 'img/w3.jpg', 'img/w5.jpg', 'img/w6.jpg', 'img/x_dessert.png', 'img/x_prep.png', 'img/x_salad.png', 'img/icons/apple-touch-icon.png', 'img/icons/favicon-32.png', 'img/icons/favicon.svg', 'img/icons/icon-192.png', 'img/icons/icon-512.png', 'img/icons/maskable-192.png', 'img/icons/maskable-512.png'];

self.addEventListener('install', e => {
  // първо кодът и цените; снимките се теглят после, без да спират инсталирането
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => { caches.open(VERSION).then(c => c.addAll(IMGS)).catch(() => {}); }));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.includes('/img/')) {          // снимки: от паметта, иначе от мрежата
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
      const cp = res.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); return res; })));
    return;
  }
  // код и цени: първо от мрежата (най-новото); ако мрежата мълчи над 4 секунди или я няма – от паметта
  const net = fetch(e.request).then(res => {
    if (res.ok) { const cp = res.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); }
    return res;
  });
  const cached = () => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : undefined));
  const slow = new Promise(ok => setTimeout(ok, 4000)).then(cached);
  e.respondWith(Promise.race([net.catch(cached), slow.then(r => r || net)]).then(r => r || net).catch(() => net));
});
