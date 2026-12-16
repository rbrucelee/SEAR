import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = url && key ? createClient(url, key) : null;

export function parseQuantity(raw = '') {
  const s = String(raw).trim().replace(',', '.');

  const mixed = s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) {
    return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  }

  const fraction = s.match(/^(\d+)\/(\d+)$/);
  if (fraction) {
    return Number(fraction[1]) / Number(fraction[2]);
  }

  const match = s.match(/^\d*\.?\d+/);
  return match ? Number(match[0]) : null;
}

const dryWeights = [
  { words: ['plain flour', 'all-purpose flour', 'all purpose flour', 'self-raising flour', 'self raising flour', 'bread flour'], grams: 125 },
  { words: ['caster sugar', 'granulated sugar', 'white sugar', 'brown sugar', 'light brown sugar', 'dark brown sugar', 'sugar'], grams: 200 },
  { words: ['icing sugar', 'powdered sugar'], grams: 120 },
  { words: ['oats', 'rolled oats', 'porridge oats'], grams: 90 },
  { words: ['rice'], grams: 185 },
  { words: ['breadcrumbs', 'bread crumbs'], grams: 110 },
  { words: ['cocoa powder'], grams: 85 },
  { words: ['ground almonds', 'almond flour'], grams: 95 },
  { words: ['grated parmesan', 'parmesan'], grams: 100 },
  { words: ['grated cheddar', 'cheddar', 'grated cheese'], grams: 110 },
  { words: ['butter'], grams: 227 },
  { words: ['chocolate chips', 'chocolate'], grams: 170 },
  { words: ['chopped nuts', 'walnuts', 'almonds', 'pecans'], grams: 120 },
  { words: ['chickpeas'], grams: 164 },
  { words: ['lentils'], grams: 190 },
  { words: ['dried pasta', 'pasta'], grams: 100 },
  { words: ['couscous'], grams: 170 },
  { words: ['quinoa'], grams: 170 },
  { words: ['cornflour', 'cornstarch'], grams: 120 }
];

const spoonIngredients = [
  'salt', 'pepper', 'paprika', 'cumin', 'cinnamon',
  'turmeric', 'chilli powder', 'chili powder',
  'mixed herbs', 'oregano', 'thyme', 'rosemary',
  'basil', 'parsley', 'dried herbs', 'garlic powder',
  'onion powder', 'vanilla extract', 'vanilla essence',
  'baking powder', 'bicarbonate of soda', 'baking soda',
  'yeast', 'mustard powder', 'nutmeg'
];

const liquidIngredients = [
  'water', 'milk', 'cream', 'oil', 'stock', 'broth',
  'juice', 'vinegar', 'wine', 'honey', 'syrup',
  'lemon juice', 'lime juice', 'soy sauce', 'fish sauce',
  'tomato passata', 'passata', 'double cream', 'single cream'
];

function getDryWeight(name) {
  const n = String(name || '').toLowerCase();

  if (spoonIngredients.some(word => n.includes(word))) {
    return null;
  }

  const match = dryWeights.find(entry =>
    entry.words.some(word => n.includes(word))
  );

  return match ? match.grams : null;
}

function isLiquidIngredient(name) {
  const n = String(name || '').toLowerCase();
  return liquidIngredients.some(word => n.includes(word));
}

function roundValue(value, unit) {
  const u = String(unit).toLowerCase();

  if (['g', 'gram', 'grams'].includes(u)) {
    return value >= 10
      ? Math.round(value / 10) * 10
      : Math.round(value);
  }

  if (['ml', 'millilitre', 'millilitres'].includes(u)) {
    return value >= 10
      ? Math.round(value / 5) * 5
      : Math.round(value);
  }

  if (['kg', 'kilogram', 'kilograms', 'l', 'litre', 'litres'].includes(u)) {
    return Math.round(value * 10) / 10;
  }

  return Math.round(value * 10) / 10;
}

function formatValue(value) {
  return Number.isInteger(value)
    ? String(value)
    : String(Number(value.toFixed(1)));
}

export function scaleIngredient(item, servings, baseServings, system) {
  const quantity = parseQuantity(item.quantity);
  const name = String(item.name || '');
  const originalUnit = String(item.unit || '').trim();
  const unit = originalUnit.toLowerCase();

  if (quantity === null) {
    return (String(item.quantity || '') + ' ' + originalUnit + ' ' + name)
      .replace(/\s+/g, ' ')
      .trim();
  }

  const scaled = quantity * Number(servings || 1) /
    Math.max(1, Number(baseServings) || 1);

  const isCup = ['cup', 'cups'].includes(unit);
  const isTbsp = ['tbsp', 'tablespoon', 'tablespoons'].includes(unit);
  const isTsp = ['tsp', 'teaspoon', 'teaspoons'].includes(unit);
  const isMl = ['ml', 'millilitre', 'millilitres'].includes(unit);
  const isLitre = ['l', 'litre', 'litres'].includes(unit);
  const isGram = ['g', 'gram', 'grams'].includes(unit);
  const isKg = ['kg', 'kilogram', 'kilograms'].includes(unit);
  const isOz = ['oz', 'ounce', 'ounces'].includes(unit);
  const isLb = ['lb', 'lbs', 'pound', 'pounds'].includes(unit);

  let value = scaled;
  let outputUnit = originalUnit;
  const dryWeight = getDryWeight(name);
  const liquid = isLiquidIngredient(name);
  const spoon = spoonIngredients.some(word =>
    name.toLowerCase().includes(word)
  );

  // Metric conversions.
  if (system === 'metric') {
    if (isCup && dryWeight !== null) {
      value = scaled * dryWeight;
      outputUnit = 'g';
    } else if ((isTbsp || isTsp) && dryWeight !== null && !spoon) {
      value = scaled * dryWeight / (isTbsp ? 16 : 48);
      outputUnit = 'g';
    } else if ((isCup || isTbsp || isTsp) && liquid) {
      const factor = isCup ? 236.588 : (isTbsp ? 14.7868 : 4.92892);
      value = scaled * factor;
      outputUnit = 'ml';
    } else if (isMl) {
      outputUnit = 'ml';
    } else if (isLitre) {
      outputUnit = 'l';
    } else if (isOz) {
      value = scaled * 28.3495;
      outputUnit = 'g';
    } else if (isLb) {
      value = scaled * 453.592;
      outputUnit = value >= 1000 ? 'kg' : 'g';
      if (outputUnit === 'kg') value /= 1000;
    } else if (isKg) {
      outputUnit = 'kg';
    } else if (isGram) {
      outputUnit = 'g';
    }
  }

  // Imperial conversions.
  else if (system === 'imperial') {
    if (isGram) {
      if (scaled >= 453.592) {
        value = scaled / 453.592;
        outputUnit = 'lb';
      } else {
        value = scaled / 28.3495;
        outputUnit = 'oz';
      }
    } else if (isKg) {
      value = scaled * 2.20462;
      outputUnit = 'lb';
    } else if (isOz) {
      outputUnit = 'oz';
    } else if (isLb) {
      outputUnit = 'lb';
    } else if (isMl) {
      if (scaled >= 236.588) {
        value = scaled / 236.588;
        outputUnit = 'cups';
      } else {
        value = scaled / 4.92892;
        outputUnit = 'tsp';
      }
    } else if (isLitre) {
      value = scaled * 4.22675;
      outputUnit = 'cups';
    } else if (isCup) {
      outputUnit = 'cups';
    } else if (isTbsp) {
      outputUnit = 'tbsp';
    } else if (isTsp) {
      outputUnit = 'tsp';
    }
  }

  value = roundValue(value, outputUnit);

  return (formatValue(value) + ' ' + outputUnit + ' ' + name)
    .replace(/\s+/g, ' ')
    .trim();
}

export const demoRecipes = [
  {
    id: 'demo-1',
    title: 'Creamy garlic chicken pasta',
    description: 'A comforting midweek favourite with a silky garlic cream sauce.',
    image_url: 'https://images.unsplash.com/photo-1473093295043-cdd812d0e601?w=1000',
    total_time: 35,
    servings: 4,
    ingredients: [
      { quantity: '400', unit: 'g', name: 'chicken breast' },
      { quantity: '300', unit: 'g', name: 'pasta' },
      { quantity: '200', unit: 'ml', name: 'double cream' },
      { quantity: '3', unit: '', name: 'garlic cloves' },
      { quantity: '40', unit: 'g', name: 'Parmesan' }
    ],
    instructions: [
      'Bring a large pan of salted water to the boil and cook the pasta until al dente.',
      'Slice the chicken and brown in a large pan until cooked through.',
      'Add the garlic and cook for 30 seconds, then pour in the cream.',
      'Stir through the Parmesan and drained pasta. Season and serve.'
    ],
    source_url: '',
    category: 'Dinner'
  },
  {
    id: 'demo-2',
    title: 'Crispy roast potatoes',
    description: 'Golden, crunchy edges with fluffy centres.',
    image_url: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=1000',
    total_time: 60,
    servings: 4,
    ingredients: [
      { quantity: '1', unit: 'kg', name: 'floury potatoes' },
      { quantity: '3', unit: 'tbsp', name: 'oil or goose fat' },
      { quantity: '1', unit: 'tsp', name: 'sea salt' }
    ],
    instructions: [
      'Heat the oven to 200°C fan.',
      'Peel and chunk the potatoes, then parboil for 8–10 minutes.',
      'Drain, rough up the edges and let them steam dry.',
      'Heat the fat in a roasting tray, add potatoes and turn to coat.',
      'Roast for 45–55 minutes, turning once, until deeply golden.'
    ],
    source_url: '',
    category: 'Sides'
  }
];
