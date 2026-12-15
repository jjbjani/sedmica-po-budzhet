import os as _os
T = _os.path.dirname(_os.path.abspath(__file__)); ROOT = _os.path.dirname(T); W = _os.path.join(T, 'work')
# Typical pack size of ingredients without a pack in the archive (in the ingredient's unit). None = bought loose, by weight.
PACK = dict(raisins=0.2, cinnamon=0.02, corn_flour=1.0, eggplant=None, cauliflower=None, pumpkin=None, leek=None, frozen_veg=0.4, chickpeas_can=0.4, tuna_can=0.16, bulgur=0.5,
  pepper=None, zucchini=None, spinach_frozen=0.45, broccoli_frozen=0.4, corn_can=0.34, parsley=0.05, dill=0.05, walnuts=0.2, cream=0.2,
  tortilla=0.37, oats=0.5, soy_sauce=0.15, breadcrumbs=0.2, honey=0.4, lamb=None, rosemary=0.01, paprika=0.2, black_pepper=0.05,
  savory=0.02, mint=0.01, curry=0.02, cumin=0.02, bay=0.005, baking_soda=0.05, baking_powder=0.01, lukanka=0.2, blue_cheese=0.1,
  lime=None, pear=None, grapes=None, avocado=None, beetroot=None, lettuce=0.3, green_onion=0.1, chili_pepper=None, turkey=None,
  chicken_liver=0.5, mozzarella=0.125, cream_cheese=0.2, whipping_cream=0.2, puff_pastry=0.8, yeast=0.007, semolina=0.5, starch=0.2,
  gelatin=0.01, vanilla=0.01, powdered_sugar=0.2, cocoa=0.1, jam=0.4, rum_essence=0.007, thyme=0.01, chili_powder=0.02,
  dried_parsley=0.01, bouillon=0.12, mayonnaise=0.28, ketchup=0.5, mustard=0.3, pickles=0.68)
