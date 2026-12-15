const D = require(__dirname + '/../data.json'), P = require(__dirname + '/../planner.js');
const base = { city: '68134', chain: 'Кауфланд', adults: 2, kids: 2, meals: { breakfast: true, lunch: true, dinner: true },
  days: [1,1,1,1,1,1,1], prep: true, appl: ['stove','oven','airfryer'], diet: 'none', dislikes: [], budget: 120, strict: false, tier: 'cheap', promoFirst: true };
const cases = [
  {}, { tier: 'mid' }, { tier: 'premium', budget: 200 }, { salad: true, desserts: 3, dessertAny: true },
  { chains: ['Кауфланд', 'Лидл', 'Билла'] }, { city: '68850', chain: 'Сибиес маркет' }, { city: '68850', chains: ['Билла', 'Лидл'], desserts: 2 },
  { adults: 1, kids: 0, prep: false, meals: { breakfast: false, lunch: false, dinner: true } }, { festive: [{ d: 5, guests: 4 }], desserts: 1 },
  { diet: 'vegetarian', pantry: ['salt', 'oil', 'black_pepper', 'paprika', 'savory'] },
];
const out = [];
cases.forEach((c, n) => { for (const seed of [3, 11]) {
  const cfg = Object.assign({}, base, c); if (cfg.chains) cfg.chain = cfg.chains[0];
  const r = P.plan(D, cfg, { seed });
  if (r.error) { out.push({ n, error: r.error }); continue; }
  const facts = {}; r.meals.forEach(m => { facts[m.recipe] = P.recipeFacts(D, D.recipes[m.recipe]); });
  const opts = P.options(D, cfg, r, 3);
  out.push({ n, seed, cfg, meals: r.meals, need: r.need, bill: r.bill, facts, opts });
} });
const allFacts = D.recipes.map(rc => P.recipeFacts(D, rc));
require('fs').writeFileSync(__dirname + '/work/audit.json', JSON.stringify({ out, allFacts }));
console.log(out.length, 'plans');
