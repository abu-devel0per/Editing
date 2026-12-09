/* Menu catalogue. Prices and "sold out" can be changed live from the
   owner dashboard; those changes are stored as overrides on top of this. */
window.MENU = {
  categories: [
    { id: 'starters', name: 'Starters' },
    { id: 'burgers',  name: 'Burgers' },
    { id: 'pizza',    name: 'Pizza & Pasta' },
    { id: 'grill',    name: 'From the Grill' },
    { id: 'bowls',    name: 'Bowls & Salads' },
    { id: 'desserts', name: 'Desserts' },
    { id: 'drinks',   name: 'Drinks' }
  ],

  /* Reusable option groups */
  _opts: {
    burgerCook: { id: 'cook', name: 'How should we cook it?', type: 'one', required: true,
      choices: [{ id: 'mr', name: 'Medium rare' }, { id: 'm', name: 'Medium' }, { id: 'wd', name: 'Well done' }] },
    burgerExtras: { id: 'extras', name: 'Add extras', type: 'many', max: 4,
      choices: [{ id: 'bacon', name: 'Smoked bacon', price: 2 }, { id: 'cheese', name: 'Extra cheddar', price: 1.5 },
        { id: 'egg', name: 'Fried egg', price: 1.5 }, { id: 'jal', name: 'Pickled jalapeños', price: 1 }, { id: 'avo', name: 'Avocado', price: 2 }] },
    side: { id: 'side', name: 'Choose a side', type: 'one', required: true,
      choices: [{ id: 'fries', name: 'Skin-on fries' }, { id: 'sweet', name: 'Sweet potato fries', price: 1.5 }, { id: 'salad', name: 'Side salad' }] },
    pizzaSize: { id: 'size', name: 'Size', type: 'one', required: true,
      choices: [{ id: 's', name: '10" — for one' }, { id: 'l', name: '14" — to share', price: 6 }] },
    pizzaExtras: { id: 'top', name: 'Extra toppings', type: 'many', max: 5,
      choices: [{ id: 'burrata', name: 'Burrata', price: 3.5 }, { id: 'nduja', name: 'Nduja', price: 2.5 },
        { id: 'mush', name: 'Roast mushrooms', price: 1.5 }, { id: 'chilli', name: 'Chilli honey', price: 1 }] },
    steakCook: { id: 'cook', name: 'How should we cook it?', type: 'one', required: true,
      choices: [{ id: 'r', name: 'Rare' }, { id: 'mr', name: 'Medium rare' }, { id: 'm', name: 'Medium' }, { id: 'wd', name: 'Well done' }] },
    protein: { id: 'protein', name: 'Add protein', type: 'one',
      choices: [{ id: 'none', name: 'No thanks' }, { id: 'chicken', name: 'Grilled chicken', price: 4 },
        { id: 'salmon', name: 'Seared salmon', price: 6 }, { id: 'tofu', name: 'Crispy tofu', price: 3 }] },
    milk: { id: 'milk', name: 'Milk', type: 'one', required: true,
      choices: [{ id: 'whole', name: 'Whole' }, { id: 'oat', name: 'Oat', price: 0.6 }, { id: 'almond', name: 'Almond', price: 0.6 }] },
    shot: { id: 'shot', name: 'Extras', type: 'many',
      choices: [{ id: 'extra', name: 'Extra shot', price: 0.9 }, { id: 'vanilla', name: 'Vanilla syrup', price: 0.6 }, { id: 'caramel', name: 'Caramel syrup', price: 0.6 }] },
    scoop: { id: 'scoop', name: 'Add a scoop', type: 'one',
      choices: [{ id: 'none', name: 'No thanks' }, { id: 'vanilla', name: 'Vanilla bean ice cream', price: 2 }, { id: 'cream', name: 'Clotted cream', price: 1.5 }] }
  },

  items: [
    /* Starters */
    { id: 'tenders', cat: 'starters', name: 'Buttermilk Chicken Tenders', price: 9.5, prep: 8, img: 'img/tenders.jpg', tags: ['popular'],
      desc: 'Crunchy, juicy tenders brined overnight, with a dip of your choice.',
      opts: [{ id: 'dip', name: 'Pick a dip', type: 'one', required: true,
        choices: [{ id: 'ranch', name: 'Herb ranch' }, { id: 'hot', name: 'Hot honey' }, { id: 'bbq', name: 'Smoky BBQ' }] }] },
    { id: 'fries', cat: 'starters', name: 'Parmesan Truffle Fries', price: 6.5, prep: 6, img: 'img/fries.jpg', tags: ['veg'],
      desc: 'Skin-on fries tossed in truffle oil, parmesan and parsley.', opts: [] },
    { id: 'avotoast', cat: 'starters', name: 'Smashed Avocado Toast', price: 8, prep: 6, img: 'img/avotoast.jpg', tags: ['veg'],
      desc: 'Seeded sourdough, lime-smashed avocado and a jammy soft egg.',
      opts: [{ id: 'egg', name: 'Egg', type: 'one', required: true, choices: [{ id: 'soft', name: 'Soft boiled' }, { id: 'poached', name: 'Poached' }, { id: 'none', name: 'No egg (vegan)' }] }] },

    /* Burgers */
    { id: 'smash', cat: 'burgers', name: 'Double Smash Burger', price: 15, prep: 12, img: 'img/smash.jpg', tags: ['popular', 'chef'],
      desc: 'Two crispy-edged beef patties, American cheese, house sauce, pickles, brioche bun.',
      opts: ['burgerCook', 'side', 'burgerExtras'] },
    { id: 'cheeseburger', cat: 'burgers', name: 'Classic Cheeseburger', price: 13, prep: 12, img: 'img/cheeseburger.jpg', tags: [],
      desc: 'Single beef patty, aged cheddar, lettuce, tomato and red onion.',
      opts: ['burgerCook', 'side', 'burgerExtras'] },
    { id: 'figburger', cat: 'burgers', name: 'Hearth Burger & Fries', price: 16.5, prep: 13, img: 'img/fig-burger.jpg', tags: ['new'],
      desc: 'Our signature: fig jam, caramelised onions, blue cheese and rocket.',
      opts: ['burgerCook', 'burgerExtras'] },

    /* Pizza & pasta */
    { id: 'garden', cat: 'pizza', name: 'Garden Pizza', price: 14, prep: 14, img: 'img/garden-pizza.jpg', tags: ['veg'],
      desc: 'San Marzano tomato, mozzarella, olives, peppers, basil — 48-hour dough.',
      opts: ['pizzaSize', 'pizzaExtras'] },
    { id: 'ember', cat: 'pizza', name: 'Ember Pepperoni', price: 15.5, prep: 14, img: 'img/ember-pizza.jpg', tags: ['spicy', 'popular'],
      desc: 'Cup-and-char pepperoni, chilli flakes and a drizzle of hot honey.',
      opts: ['pizzaSize', 'pizzaExtras'] },
    { id: 'penne', cat: 'pizza', name: 'Penne all’Arrabbiata', price: 12.5, prep: 10, img: 'img/penne.jpg', tags: ['veg', 'spicy'],
      desc: 'Fiery tomato and garlic sauce, parsley and pecorino.',
      opts: [{ id: 'heat', name: 'Spice level', type: 'one', required: true, choices: [{ id: 'mild', name: 'Mild' }, { id: 'hot', name: 'Hot' }, { id: 'xhot', name: 'Extra hot' }] }, 'protein'] },

    /* Grill */
    { id: 'salmon', cat: 'grill', name: 'Seared Salmon', price: 21, prep: 15, img: 'img/salmon.jpg', tags: ['chef'],
      desc: 'Crispy-skin salmon, warm vegetable salsa and a soy-butter glaze.', opts: ['side'] },
    { id: 'ribs', cat: 'grill', name: 'Smoked BBQ Ribs', price: 22, prep: 16, img: 'img/ribs.jpg', tags: ['popular'],
      desc: 'Half rack slow-smoked for 6 hours, with fries and grilled tomato.',
      opts: [{ id: 'glaze', name: 'Glaze', type: 'one', required: true, choices: [{ id: 'bbq', name: 'Classic BBQ' }, { id: 'hot', name: 'Hot & sticky' }] }] },
    { id: 'steak', cat: 'grill', name: 'Flat Iron Steak', price: 24, prep: 16, img: 'img/steak.jpg', tags: [],
      desc: '250g grass-fed flat iron, garlic butter and chimichurri.', opts: ['steakCook', 'side'] },

    /* Bowls */
    { id: 'harvest', cat: 'bowls', name: 'Harvest Bowl', price: 12, prep: 7, img: 'img/harvest.jpg', tags: ['veg', 'gf'],
      desc: 'Roast sweet potato, chickpeas, avocado, tomatoes and tahini dressing.', opts: ['protein'] },
    { id: 'poke', cat: 'bowls', name: 'Teriyaki Chicken Bowl', price: 14, prep: 9, img: 'img/poke.jpg', tags: ['popular'],
      desc: 'Glazed chicken, corn, egg, red cabbage and greens on sushi rice.', opts: [] },
    { id: 'pesto', cat: 'bowls', name: 'Pesto Farfalle Salad', price: 11, prep: 6, img: 'img/pesto.jpg', tags: ['veg'],
      desc: 'Basil pesto, cherry tomatoes and rocket — served cool.', opts: ['protein'] },
    { id: 'greens', cat: 'bowls', name: 'Crunchy Greens', price: 10, prep: 5, img: 'img/greens.jpg', tags: ['veg', 'gf'],
      desc: 'Kale, toasted seeds, feta, pickled onion and lemon dressing.', opts: ['protein'] },

    /* Desserts */
    { id: 'cake', cat: 'desserts', name: 'Raspberry Sponge', price: 7, prep: 3, img: 'img/cake.jpg', tags: ['veg'],
      desc: 'Light vanilla sponge layered with raspberry jam and cream.', opts: ['scoop'] },
    { id: 'brownie', cat: 'desserts', name: 'Warm Fudge Brownie', price: 7.5, prep: 5, img: 'img/brownie.jpg', tags: ['popular', 'veg'],
      desc: 'Dark chocolate, gooey in the middle, served warm.', opts: ['scoop'] },
    { id: 'sundae', cat: 'desserts', name: 'Cookies & Cream Sundae', price: 8, prep: 4, img: 'img/sundae.jpg', tags: ['veg'],
      desc: 'Chocolate ice cream, crushed cookies, fudge sauce and whipped cream.', opts: [] },
    { id: 'donuts', cat: 'desserts', name: 'Sprinkle Donuts (2)', price: 6, prep: 2, img: 'img/donuts.jpg', tags: ['veg'],
      desc: 'Fresh glazed donuts with chocolate and rainbow sprinkles.', opts: [] },
    { id: 'pannacotta', cat: 'desserts', name: 'Strawberry Panna Cotta', price: 7, prep: 2, img: 'img/pannacotta.jpg', tags: ['gf'],
      desc: 'Silky vanilla panna cotta with macerated strawberries.', opts: [] },

    /* Drinks */
    { id: 'flatwhite', cat: 'drinks', name: 'Flat White', price: 3.8, prep: 3, img: 'img/flatwhite.jpg', tags: [],
      desc: 'Double ristretto with silky steamed milk.', opts: ['milk', 'shot'] },
    { id: 'icedlatte', cat: 'drinks', name: 'Iced Latte', price: 4.5, prep: 3, img: 'img/icedlatte.jpg', tags: ['popular'],
      desc: 'Espresso poured over cold milk and ice.', opts: ['milk', 'shot'] },
    { id: 'oj', cat: 'drinks', name: 'Fresh Orange Juice', price: 4.5, prep: 2, img: 'img/oj.jpg', tags: ['gf'],
      desc: 'Squeezed to order. Nothing added.',
      opts: [{ id: 'size', name: 'Size', type: 'one', required: true, choices: [{ id: 'r', name: 'Regular' }, { id: 'l', name: 'Large', price: 1.5 }] }] },
    { id: 'mocktails', cat: 'drinks', name: 'House Mocktail', price: 6.5, prep: 4, img: 'img/mocktails.jpg', tags: ['new'],
      desc: 'Alcohol-free and made fresh at the bar.',
      opts: [{ id: 'flavour', name: 'Flavour', type: 'one', required: true,
        choices: [{ id: 'mojito', name: 'Virgin mojito' }, { id: 'berry', name: 'Berry smash' }, { id: 'passion', name: 'Passion fruit spritz' }] }] }
  ]
};

/* Expand option-group references into full option objects */
(function () {
  const m = window.MENU;
  m.items.forEach(it => { it.opts = it.opts.map(o => typeof o === 'string' ? m._opts[o] : o); });
})();

window.TAGS = {
  popular: { label: 'Popular', cls: 'pop' },
  chef:    { label: 'Chef’s pick', cls: 'chef' },
  new:     { label: 'New', cls: 'new' },
  veg:     { label: 'Vegetarian', short: 'V', cls: 'veg' },
  gf:      { label: 'Gluten-free', short: 'GF', cls: 'gf' },
  spicy:   { label: 'Spicy', short: '🌶', cls: 'spicy' }
};
