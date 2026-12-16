```javascript
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = url && key
  ? createClient(url, key)
  : null;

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

  const n = s.match(/^\d*\.?\d+/);
  return n ? Number(n[0]) : null;
}

// Approximate grams per US cup for common dry ingredients.
// These are practical kitchen conversions, not laboratory measurements.
const dryIngredientWeights = [
  { words: ['plain flour', 'all-purpose flour', 'all purpose flour'], grams: 125 },
  { words: ['self-raising flour', 'self raising flour'], grams: 125 },
  { words: ['bread flour'], grams: 130 },
  { words: ['wholemeal flour', 'whole wheat flour'], grams: 130 },
  { words: ['caster sugar', 'superfine sugar'], grams: 200 },
  { words: ['granulated sugar', 'white sugar'], grams: 200 },
  { words: ['brown sugar'], grams: 220 },
  { words: ['icing sugar', 'powdered sugar'], grams: 120 },
  { words: ['butter', 'margarine'], grams: 227 },
  { words: ['rolled oats', 'porridge oats', 'oats'], grams: 90 },
  { words: ['basmati rice', 'long grain rice', 'white rice', 'rice'], grams: 185 },
  { words: ['cocoa powder'], grams: 85 },
  { words: ['cornflour', 'cornstarch'], grams: 128 },
  { words: ['ground almonds', 'almond flour'], grams: 96 },
  { words: ['breadcrumbs'], grams: 110 },
  { words: ['grated parmesan', 'parmesan'], grams: 100 },
  { words: ['grated cheddar', 'cheddar'], grams: 100 },
  { words: ['grated cheese', 'shredded cheese'], grams: 100 },
  { words: ['peanut butter'], grams: 258 },
  { words: ['chopped nuts', 'walnuts', 'almonds'], grams: 120 },
  { words: ['semolina'], grams: 167 }
];

// Ingredients that should retain spoon measurements.
const spoonMeasuredIngredients = [
  'salt', 'pepper', 'paprika', 'cumin', 'cinnamon',
  'turmeric', 'chilli powder', 'chili powder',
  'mixed herbs', 'oregano', 'thyme', 'rosemary',
  'basil', 'parsley', 'dried herbs', 'garlic powder',
  'onion powder', 'vanilla extract', 'vanilla essence',
  'baking powder', 'bicarbonate of soda', 'baking soda',
  'yeast', 'mustard powder', 'nutmeg'
];

function getDryIngredientWeight(name) {
  const n = String(name || '').toLowerCase();

  if (spoonMeasuredIngredients.some(word => n.includes(word))) {
    return null;
  }

  // More specific matches should be checked before generic ones.
  const match = dryIngredientWeights.find(item =>
    item.words.some(word => n.includes(word))
  );

  return match?.grams ?? null;
}

function roundQuantity(value, unit) {
  const u = String(unit || '').toLowerCase();

  if (['g', 'gram', 'grams', 'kg', 'kilogram'].includes(u)) {
    if (value >= 10) return Math.round(value / 10) * 10;
    return Math.round(value);
  }

  if (['ml', 'millilitre', 'millilitres', 'l', 'litre'].includes(u)) {
    if (value >= 10) return Math.round(value / 5) * 5;
    return Math.round(value);
  }

  return Math.round(value * 10) / 10;
}

function formatQuantity(value) {
  return Number.isInteger(value)
    ? String(value)
    : String(Number(value.toFixed(1)));
}

export function scaleIngredient(item, servings, baseServings, system) {
  const qty = parseQuantity(item.quantity);

  if (qty === null) {
    return `${item.quantity || ''} ${item.unit || ''} ${item.name}`.trim();
  }

  const scaled = qty * servings / Math.max(1, baseServings || 1);

  const name = String(item.name || '');
  const unit = String(item.unit || '').toLowerCase().trim();

  const mass = [
    'g', 'gram', 'grams', 'kg', 'kilogram', 'kilograms',
    'oz', 'ounce', 'ounces', 'lb', 'lbs', 'pound', 'pounds'
  ];

  const volume
