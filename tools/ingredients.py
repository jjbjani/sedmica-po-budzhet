import os as _os
T = _os.path.dirname(_os.path.abspath(__file__)); ROOT = _os.path.dirname(T); W = _os.path.join(T, 'work')
# Ingredient whitelist. Each recipe may use ONLY these ids.
# src: ('db', [kolkostruva categories], include_regex, exclude_regex)  -> price from the daily archive
#      ('manual', price_eur_per_unit)                                  -> no category in kolkostruva; approximate, entered by hand
# unit: 'kg' | 'l' | 'pc'.  Nutrition per 100 g / 100 ml, or per piece for 'pc' (approximate reference values).
# flags: meat, pork, fish, dairy, egg, gluten, nuts, soy, celery (+ allergen labels derived from these)

I = {}
def ing(id, name, src, unit, kcal, p, c, f, *flags):
    I[id] = dict(name=name, src=src, unit=unit, kcal=kcal, p=p, c=c, f=f, flags=set(flags))

# --- bread, dough, grains, pulses
ing('bread', 'Хляб типов', ('db', [4], None, r'ръж|пълнозърн|лимец'), 'kg', 250, 8, 49, 2, 'gluten')
ing('filo', 'Кори за баница', ('db', [5], r'кор', r'баклав|точени'), 'kg', 300, 9, 62, 2, 'gluten')
ing('flour', 'Брашно тип 500', ('db', [40, 41], None, None), 'kg', 350, 10, 73, 1, 'gluten')
ing('rice', 'Ориз', ('db', [35], None, r'жасмин|басмати|кафяв|див'), 'kg', 355, 7, 79, 1)
ing('pasta', 'Макарони', ('db', [36], None, r'сос|сирене|готов|пълнозър|без глутен'), 'kg', 355, 12, 72, 1.5, 'gluten')
ing('spaghetti', 'Спагети', ('db', [37], r'спагет', r'сос|сирене|готов|пълнозър|без глутен'), 'kg', 355, 12, 72, 1.5, 'gluten')
ing('beans', 'Боб зрял', ('db', [33], None, None), 'kg', 330, 22, 60, 1.5)
ing('lentils', 'Леща', ('db', [34], None, r'червена|розова'), 'kg', 350, 25, 60, 1)
ing('couscous', 'Кускус', ('db', [36], r'кускус|кус-кус', r'пюре|бебе'), 'kg', 360, 13, 72, 1.5, 'gluten')
ing('green_beans', 'Зелен фасул консерва', ('db', [46], r'зелен фасул', None), 'kg', 25, 1.5, 4, 0.2)
ing('beans_can', 'Боб консерва', ('db', [46], None, None), 'kg', 95, 6, 15, 0.5)
ing('peas_can', 'Грах консерва', ('db', [47], r'грах', None), 'kg', 70, 5, 11, 0.4)
ing('tom_can', 'Домати консерва', ('db', [48], r'домат', r'пюре|сок|кетчуп|паст'), 'kg', 22, 1, 4, 0.2)
ing('tom_paste', 'Доматено пюре', ('db', [48], r'пюре|паст', r'кетчуп'), 'kg', 80, 4, 15, 0.5)
ing('lyutenitsa', 'Лютеница', ('db', [49], None, None), 'kg', 100, 2, 14, 4)
ing('sugar', 'Захар', ('db', [38], None, r'кафява|пудра|ванил'), 'kg', 400, 0, 100, 0)
ing('salt', 'Сол', ('db', [39], None, None), 'kg', 0, 0, 0, 0)
ing('oil', 'Олио', ('db', [42], None, None), 'l', 884, 0, 0, 100)
ing('olive_oil', 'Зехтин', ('db', [43], None, r'помас'), 'l', 884, 0, 0, 100)
ing('vinegar', 'Оцет', ('db', [44, 45], None, None), 'l', 20, 0, 1, 0)
ing('olives', 'Маслини', ('db', [62], None, None), 'kg', 150, 1, 4, 15)

# --- dairy & eggs
ing('milk', 'Прясно мляко', ('db', [6], None, r'без лакт|козе|протеин|био|шоколад|какао'), 'l', 62, 3.2, 4.7, 3.2, 'dairy')
ing('yogurt', 'Кисело мляко', ('db', [7], None, r'козе|овче|биво|гръцк|протеин|био'), 'kg', 62, 3.5, 4.5, 3, 'dairy')
ing('cheese', 'Сирене краве', ('db', [8, 9], r'сирен', r'козе|овче|биво|крема|свежо'), 'kg', 260, 17, 1, 21, 'dairy')
ing('kashkaval', 'Кашкавал', ('db', [10, 11], r'кашкав', r'овче|биво'), 'kg', 360, 25, 1, 28, 'dairy')
ing('butter', 'Краве масло', ('db', [12], None, None), 'kg', 740, 0.7, 0.6, 82, 'dairy')
ing('cottage', 'Извара', ('db', [13, 14], None, None), 'kg', 100, 15, 4, 2, 'dairy')
ing('eggs', 'Яйца', ('db', [31, 32], None, None), 'pc', 85, 7, 0.5, 6, 'egg')

# --- meat & fish (sold by weight)
ing('chicken', 'Пиле цяло', ('db', [15], None, r'филе|бут|грил'), 'kg', 105, 13, 0, 6, 'meat')  # per 100 g as bought (with bones)
ing('chicken_fillet', 'Пилешко филе', ('db', [16], r'филе', r'мариновано|панир'), 'kg', 110, 23, 0, 1.5, 'meat')
ing('chicken_legs', 'Пилешки бутчета', ('db', [17], None, r'мариновано|панир'), 'kg', 130, 13, 0, 9, 'meat')  # as bought (with bones)
ing('pork_shoulder', 'Свинска плешка', ('db', [18], None, None), 'kg', 210, 18, 0, 15, 'meat', 'pork')
ing('pork_neck', 'Свински врат', ('db', [21], None, r'маринов'), 'kg', 250, 17, 0, 20, 'meat', 'pork')
ing('pork_stew', 'Свинско за готвене', ('db', [22], None, None), 'kg', 220, 18, 0, 16, 'meat', 'pork')
ing('mince', 'Кайма смес', ('db', [25], None, None), 'kg', 250, 17, 0, 20, 'meat', 'pork')
ing('frankfurter', 'Кренвирши', ('db', [26], None, None), 'kg', 270, 11, 3, 24, 'meat', 'pork')
ing('ham', 'Шунка', ('db', [27], r'шунка', r'пуешк|пилешк'), 'kg', 160, 17, 2, 9, 'meat', 'pork')
ing('bacon', 'Бекон', ('db', [27, 28], r'бекон', None), 'kg', 400, 14, 1, 38, 'meat', 'pork')
ing('mackerel', 'Скумрия замразена', ('db', [29], r'скумри', None), 'kg', 110, 10, 0, 8, 'fish')  # whole fish as bought
ing('sea_bream', 'Ципура или лаврак', ('db', [30], r'ципур|лаврак', r'филе|див|пушен'), 'kg', 95, 13, 0, 4.5, 'fish')  # whole fish as bought
ing('trout', 'Пъстърва', ('db', [29, 30], r'пъстърв', r'филе|пушен|сьомгова'), 'kg', 95, 13, 0, 4, 'fish')  # whole fish as bought
ing('veal', 'Телешко за готвене', ('db', [23, 24], r'телешк', None), 'kg', 160, 20, 0, 9, 'meat')
ing('pork_tenderloin', 'Свинско бонфиле', ('db', [20], None, None), 'kg', 145, 21, 0, 6.5, 'meat', 'pork')
ing('hake', 'Хек филе', ('db', [29], r'хек', None), 'kg', 80, 17, 0, 1, 'fish')

# --- fruit & veg (sold by weight)
ing('tomato', 'Домати', ('db', [54], None, r'чери|розов|био'), 'kg', 18, 0.9, 3.9, 0.2)
ing('cucumber', 'Краставици', ('db', [58], None, r'корнишон|био'), 'kg', 15, 0.7, 3.6, 0.1)
ing('onion', 'Лук', ('db', [55], None, r'зелен|пресен|шалот'), 'kg', 40, 1.1, 9, 0.1)
ing('carrot', 'Моркови', ('db', [56], None, r'бейби|био'), 'kg', 41, 0.9, 10, 0.2)
ing('potato', 'Картофи', ('db', [61], None, r'сладк|бейби|био'), 'kg', 77, 2, 17, 0.1)
ing('cabbage', 'Зеле', ('db', [57], None, r'червен|кисел|китайск'), 'kg', 25, 1.3, 6, 0.1)
ing('garlic', 'Чесън', ('db', [59], None, r'пресен|зелен'), 'kg', 150, 6, 33, 0.5)
ing('mushrooms', 'Гъби печурки', ('db', [60], None, None), 'kg', 22, 3, 3, 0.3)
ing('lemon', 'Лимони', ('db', [50], None, None), 'kg', 29, 1, 9, 0.3)
ing('apple', 'Ябълки', ('db', [53], None, r'био'), 'kg', 52, 0.3, 14, 0.2)
ing('orange', 'Портокали', ('db', [51], None, r'сок|био'), 'kg', 47, 0.9, 12, 0.1)
ing('banana', 'Банани', ('db', [52], None, r'био'), 'kg', 89, 1.1, 23, 0.3)

# --- NOT in kolkostruva: manual approximate prices (EUR per unit) — to be replaced by a second source
ing('eggplant', 'Патладжан', ('manual', 1.90), 'kg', 25, 1, 6, 0.2)
ing('cauliflower', 'Карфиол', ('manual', 2.30), 'kg', 25, 2, 5, 0.3)
ing('pumpkin', 'Тиква', ('manual', 0.92), 'kg', 26, 1, 6.5, 0.1)
ing('leek', 'Праз', ('manual', 3.40), 'kg', 61, 1.5, 14, 0.3)
ing('frozen_veg', 'Замразени зеленчуци (микс)', ('manual', 3.20), 'kg', 50, 3, 9, 0.5)
ing('chickpeas_can', 'Нахут консерва', ('manual', 3.25), 'kg', 120, 7, 17, 2.5)
ing('tuna_can', 'Риба тон консерва', ('manual', 7.03), 'kg', 130, 26, 0, 3, 'fish')
ing('bulgur', 'Булгур', ('manual', 3.00), 'kg', 340, 12, 70, 1.3, 'gluten')
ing('pepper', 'Чушки', ('manual', 2.60), 'kg', 27, 1, 6, 0.3)
ing('zucchini', 'Тиквички', ('manual', 3.69), 'kg', 17, 1.2, 3, 0.3)
ing('spinach_frozen', 'Спанак замразен', ('manual', 3.00), 'kg', 25, 3, 2, 0.4)
ing('broccoli_frozen', 'Броколи замразени', ('manual', 4.00), 'kg', 30, 3, 4, 0.4)
ing('corn_can', 'Царевица консерва', ('manual', 5.75), 'kg', 80, 3, 16, 1)
ing('parsley', 'Магданоз', ('manual', 12.00), 'kg', 36, 3, 6, 0.8)
ing('dill', 'Копър', ('manual', 12.00), 'kg', 43, 3.5, 7, 1)
ing('walnuts', 'Орехи', ('manual', 12.45), 'kg', 654, 15, 14, 65, 'nuts')
ing('cream', 'Сметана за готвене', ('manual', 10.75), 'l', 200, 2.5, 4, 20, 'dairy')
ing('tortilla', 'Тортили пшенични', ('manual', 6.00), 'kg', 300, 8, 50, 7, 'gluten')
ing('oats', 'Овесени ядки', ('manual', 2.20), 'kg', 380, 13, 60, 7, 'gluten')
ing('soy_sauce', 'Соев сос', ('manual', 6.00), 'l', 60, 8, 6, 0, 'soy', 'gluten')
ing('breadcrumbs', 'Галета', ('manual', 3.50), 'kg', 390, 12, 75, 5, 'gluten')
ing('honey', 'Мед', ('manual', 9.00), 'kg', 304, 0, 82, 0)
ing('lamb', 'Агнешко (плешка/бут)', ('manual', 14.00), 'kg', 230, 17, 0, 18, 'meat')
ing('white_wine', 'Бяло вино', ('db', [75], None, r'пенлив|шампан|розе|сладко'), 'l', 82, 0, 2.6, 0, 'sulphites')
ing('red_wine', 'Червено вино', ('db', [76], None, r'пенлив|сладко'), 'l', 85, 0, 2.6, 0, 'sulphites')
ing('rosemary', 'Розмарин', ('manual', 30.00), 'kg', 0, 0, 0, 0)
ing('paprika', 'Червен пипер', ('manual', 12.00), 'kg', 0, 0, 0, 0)
ing('black_pepper', 'Черен пипер', ('manual', 54.00), 'kg', 0, 0, 0, 0)
ing('savory', 'Чубрица', ('manual', 35.50), 'kg', 0, 0, 0, 0)
ing('mint', 'Джоджен сух', ('manual', 30.00), 'kg', 0, 0, 0, 0)
ing('curry', 'Къри на прах', ('manual', 30.00), 'kg', 0, 0, 0, 0)
ing('cumin', 'Кимион', ('manual', 10.64), 'kg', 0, 0, 0, 0)
ing('bay', 'Дафинов лист', ('manual', 40.00), 'kg', 0, 0, 0, 0)
ing('baking_soda', 'Сода бикарбонат', ('manual', 4.00), 'kg', 0, 0, 0, 0)
ing('baking_powder', 'Бакпулвер', ('manual', 15.00), 'kg', 0, 0, 0, 0)

# ---- v0.3: desserts, dough, sauces, more produce (manual prices from Bulgarian online stores, 12.2026; see REF)
ing('fide', 'Фиде', ('db', [36], r'фиде', None), 'kg', 355, 12, 72, 1.5, 'gluten')
ing('coffee', 'Кафе мляно', ('db', [70], r'мляно', r'капсул|разтворим|3в1|3 в 1'), 'kg', 2, 0.1, 0, 0)
ing('lukanka', 'Луканка', ('manual', 22.00), 'kg', 450, 25, 2, 38, 'meat', 'pork')
ing('sausage', 'Наденица', ('db', [27, 28], r'наденица', r'пилешк|пуешк'), 'kg', 300, 13, 2, 27, 'meat', 'pork')
ing('chocolate', 'Шоколад', ('db', [69], r'черен|млечен|bitter|натурален', r'пълн|крем|бонбон|вафл|бисквит|лешник|бадем|ядки|кокос|ягод|карамел|мента|портокал'), 'kg', 540, 6, 55, 32, 'dairy')
ing('biscuits', 'Бисквити обикновени', ('db', [66], r'обикн|чаени|петит|класик', r'пълнен|крем|шоколад|какао'), 'kg', 430, 7, 74, 12, 'gluten')
ing('blue_cheese', 'Синьо сирене', ('manual', 11.50), 'kg', 350, 21, 1, 29, 'dairy')
ing('lime', 'Лайм', ('manual', 7.30), 'kg', 30, 0.7, 10, 0.2)
ing('pear', 'Круши', ('manual', 2.55), 'kg', 57, 0.4, 15, 0.1)
ing('grapes', 'Грозде', ('manual', 4.98), 'kg', 69, 0.7, 18, 0.2)
ing('avocado', 'Авокадо', ('manual', 3.55), 'kg', 160, 2, 9, 15)
ing('beetroot', 'Червено цвекло', ('manual', 1.27), 'kg', 43, 1.6, 10, 0.2)
ing('lettuce', 'Зелена салата (маруля)', ('manual', 3.30), 'kg', 15, 1.4, 3, 0.2)
ing('green_onion', 'Пресен лук', ('manual', 6.10), 'kg', 32, 1.8, 7, 0.2)
ing('chili_pepper', 'Люта чушка', ('manual', 9.70), 'kg', 40, 2, 9, 0.4)
ing('turkey', 'Пуешко филе', ('manual', 12.00), 'kg', 110, 24, 0, 1.5, 'meat')
ing('chicken_liver', 'Пилешки дробчета', ('manual', 3.06), 'kg', 120, 17, 1, 5, 'meat')
ing('mozzarella', 'Моцарела', ('manual', 10.64), 'kg', 250, 18, 2, 19, 'dairy')
ing('cream_cheese', 'Крема сирене', ('manual', 14.23), 'kg', 250, 6, 4, 24, 'dairy')
ing('whipping_cream', 'Сладкарска сметана', ('manual', 9.45), 'l', 340, 2, 3, 35, 'dairy')
ing('puff_pastry', 'Бутер тесто', ('manual', 2.94), 'kg', 400, 6, 40, 24, 'gluten')
ing('yeast', 'Суха мая', ('manual', 40.00), 'kg', 0, 0, 0, 0)
ing('semolina', 'Грис', ('manual', 1.78), 'kg', 360, 11, 73, 1, 'gluten')
ing('starch', 'Нишесте', ('manual', 4.00), 'kg', 350, 0, 88, 0)
ing('gelatin', 'Желатин', ('manual', 30.00), 'kg', 0, 0, 0, 0)
ing('vanilla', 'Ванилия (ванилена захар)', ('manual', 16.25), 'kg', 0, 0, 0, 0)
ing('powdered_sugar', 'Пудра захар', ('manual', 2.24), 'kg', 400, 0, 100, 0)
ing('cocoa', 'Какао', ('manual', 22.20), 'kg', 230, 20, 10, 14)
ing('jam', 'Конфитюр', ('manual', 5.00), 'kg', 250, 0.4, 60, 0.1)
ing('rum_essence', 'Ром есенция', ('manual', 31.00), 'kg', 0, 0, 0, 0)
ing('thyme', 'Мащерка', ('manual', 100.00), 'kg', 0, 0, 0, 0)
ing('chili_powder', 'Чили на прах', ('manual', 30.00), 'kg', 0, 0, 0, 0)
ing('dried_parsley', 'Магданоз сушен', ('manual', 40.00), 'kg', 0, 0, 0, 0)
ing('bouillon', 'Бульон на кубчета', ('manual', 11.75), 'kg', 0, 0, 0, 0, 'celery')
ing('mayonnaise', 'Майонеза', ('manual', 6.00), 'kg', 670, 1, 3, 73, 'egg', 'mustard')
ing('ketchup', 'Кетчуп', ('manual', 4.50), 'kg', 110, 1.5, 25, 0.2)
ing('mustard', 'Горчица', ('manual', 5.00), 'kg', 90, 5, 6, 5, 'mustard')
ing('pickles', 'Кисели краставички', ('manual', 3.65), 'kg', 15, 0.5, 2, 0.2)
ing('raisins', 'Стафиди', ('manual', 9.00), 'kg', 300, 3, 79, 0.5)
ing('cinnamon', 'Канела', ('manual', 30.00), 'kg', 0, 0, 0, 0)
ing('corn_flour', 'Царевично брашно', ('manual', 1.30), 'kg', 350, 5, 75, 2)

# where a hand-entered price comes from (checked 12.2026)
REF = {
  'pepper': 'T Market online (бели) / Kaufland в Glovo (червени), 2,30–2,95 €/кг', 'zucchini': 'T Market online, 3,69 €/кг',
  'corn_can': 'T Market online, Campese 160 г — 0,92 €', 'walnuts': 'K-Classic 200 г — 2,49 € (Savly)', 'cream': 'Meggle 200 мл — 2,15 € (zasiti.bg, randi.bg)',
  'savory': 'eBag, Harmony Foods ронена 20 г — 0,71 €', 'paprika': 'eBag, Picantina сладък 200 г — 2,40 €', 'cumin': '250 г — 2,66 € (fastachenomaslo.com)', 'black_pepper': 'eBag, Harmony Foods смлян 50 г — 2,70 €',
  'baking_powder': 'Dr. Oetker 10 г — 0,15 € (eBag)', 'eggplant': 'T Market online 1,68 €/кг; Нова борса 1,70–2,10 €/кг', 'cauliflower': 'T Market online, 2,30 €/кг',
  'pumpkin': 'Parkmart, 0,92 €/кг', 'leek': 'T Market online, 1,02 €/връзка', 'chickpeas_can': 'T Market online, Campese 400 г — 1,30 €', 'tuna_can': 'T Market online, 185 г — 1,30 €',
  'lukanka': 'архив „Колко струва“, вериги извън основните: 13,89–30,67 €/кг', 'blue_cheese': 'архив „Колко струва“: Президент 100 г — 1,15 €',
  'lime': 'T Market online, 0,51 €/бр.', 'pear': 'T Market online, 2,55 €/кг', 'grapes': 'T Market online, 500 г — 2,49 €', 'avocado': 'T Market online, 0,71 €/бр.',
  'beetroot': 'T Market online, 1,27 €/кг', 'lettuce': 'T Market online, 0,99 €/бр.', 'green_onion': 'T Market online, 0,61 €/връзка', 'chili_pepper': 'T Market online, 200 г — 1,94 €',
  'turkey': 'приблизително между пуешка кайма 8,9 €/кг (T Market) и пуешки гърди 17,9 €/кг (Kaufland в Glovo)', 'chicken_liver': 'T Market online, замразени 500 г — 1,53 €',
  'mozzarella': 'T Market online, Formagia 125 г — 1,33 € (без промоция)', 'cream_cheese': 'Kaufland в Glovo, Philadelphia 175 г — 2,49 €',
  'whipping_cream': 'eBag, Olympus 35% 200 мл — 1,89 €', 'puff_pastry': 'Kaufland в Glovo, Тракия 800 г — 2,35 € (без промоция)', 'yeast': 'T Market online, Dr. Oetker 7 г — 0,28 €',
  'semolina': 'T Market online, София Мел 500 г — 0,89 €', 'starch': 'taraba.bg, 60 г — 0,24 €', 'vanilla': 'zasiti.bg, Dr. Oetker 8 г — 0,13 €', 'powdered_sugar': 'T Market online, 500 г — 1,12 €',
  'cocoa': 'eBag, Dr. Oetker 100 г — 2,22 €', 'rum_essence': 'Gladen.bg, Dr. Oetker 4 ампули (8 г) — 0,99 €', 'thyme': 'Мон Марше, Сигалу 15 г — 1,59 €',
  'bouillon': 'T Market online, Maggi 120 г — 1,41 €', 'mayonnaise': 'Олинеза 250 г — 2,09 € до Hellmann\'s 405 мл — 5,47 €', 'ketchup': 'Олинеза 500 г — 1,89 € до Heinz 342 г — 2,30 €',
  'raisins': 'приблизителна оценка, ~1,80 € за 200 г (не е в данните на веригите)', 'cinnamon': 'приблизителна оценка, ~0,60 € за 20 г',
  'corn_flour': 'приблизителна оценка, ~1,30 € за 1 кг (София мел, Мелко)',
  'mustard': 'Hellmann\'s 250–500 г — от 1,98 € (Skroutz)', 'pickles': 'T Market online, Renk 370 мл — 1,35 €',
}
ALLERGEN = {'gluten': 'глутен', 'dairy': 'мляко', 'egg': 'яйца', 'fish': 'риба', 'nuts': 'ядки', 'soy': 'соя'}
