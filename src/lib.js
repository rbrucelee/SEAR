import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase = url && key ? createClient(url, key) : null;

export function parseQuantity(raw = '') {
  const s = String(raw).trim().replace(',', '.');
  const mixed = s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const fraction = s.match(/^(\d+)\/(\d+)$/);
  if (fraction) return Number(fraction[1]) / Number(fraction[2]);
  const n = s.match(/^\d*\.?\d+/);
  return n ? Number(n[0]) : null;
}

export function scaleIngredient(item, servings, baseServings, system) {
  const qty = parseQuantity(item.quantity);
  if (qty === null) return `${item.quantity || ''} ${item.unit || ''} ${item.name}`.trim();
  const scaled = qty * servings / Math.max(1, baseServings || 1);
  const unit = (item.unit || '').toLowerCase();
  const mass = ['g','gram','grams','kg','kilogram','kilograms','oz','ounce','ounces','lb','lbs','pound','pounds'];
  const volume = ['ml','millilitre','millilitres','l','litre','litres','tsp','teaspoon','teaspoons','tbsp','tablespoon','tablespoons','cup','cups'];
  let value = scaled, outUnit = item.unit || '';
  if (system === 'imperial' && mass.includes(unit)) {
    if (unit === 'kg' || unit === 'kilogram' || unit === 'kilograms') { value *= 2.20462; outUnit = 'lb'; }
    else if (unit === 'g' || unit === 'gram' || unit === 'grams') {
      if (scaled >= 453.592) { value = scaled / 453.592; outUnit = 'lb'; }
      else { value = scaled / 28.3495; outUnit = 'oz'; }
    } else if (unit === 'oz' || unit === 'ounce' || unit === 'ounces') outUnit = 'oz';
    else if (unit === 'lb' || unit === 'lbs' || unit.startsWith('pound')) outUnit = 'lb';
  } else if (system === 'metric' && mass.includes(unit)) {
    if (unit === 'lb' || unit === 'lbs' || unit.startsWith('pound')) { value *= 453.592; outUnit = value >= 1000 ? 'kg' : 'g'; if (outUnit === 'kg') value /= 1000; }
    else if (unit === 'oz' || unit.startsWith('ounce')) { value *= 28.3495; outUnit = 'g'; }
  }
  if (system === 'imperial' && volume.includes(unit)) {
    if (unit === 'ml' || unit.startsWith('millilitre')) {
      if (scaled >= 240) { value = scaled / 236.588; outUnit = 'cup'; }
      else { value = scaled / 4.92892; outUnit = 'tsp'; }
    } else if (unit === 'l' || unit.startsWith('litre')) { value = scaled * 4.22675; outUnit = 'cups'; }
    else if (unit === 'tbsp' || unit.startsWith('tablespoon')) outUnit = 'tbsp';
    else if (unit === 'tsp' || unit.startsWith('teaspoon')) outUnit = 'tsp';
  } else if (system === 'metric' && volume.includes(unit)) {
    if (unit === 'cup' || unit === 'cups') { value *= 236.588; outUnit = 'ml'; }
    else if (unit === 'tbsp' || unit.startsWith('tablespoon')) { value *= 14.7868; outUnit = 'ml'; }
    else if (unit === 'tsp' || unit.startsWith('teaspoon')) { value *= 4.92892; outUnit = 'ml'; }
  }
  const rounded = Math.round(value * 10) / 10;
  return `${rounded} ${outUnit} ${item.name}`.replace(/\s+/g, ' ').trim();
}

export const demoRecipes = [
  { id:'demo-1', title:'Creamy garlic chicken pasta', description:'A comforting midweek favourite with a silky garlic cream sauce.', image_url:'https://images.unsplash.com/photo-1473093295043-cdd812d0e601?w=1000', total_time:35, servings:4, ingredients:[{quantity:'400',unit:'g',name:'chicken breast'},{quantity:'300',unit:'g',name:'pasta'},{quantity:'200',unit:'ml',name:'double cream'},{quantity:'3',unit:'',name:'garlic cloves'},{quantity:'40',unit:'g',name:'Parmesan'}], instructions:['Bring a large pan of salted water to the boil and cook the pasta until al dente.','Slice the chicken and brown in a large pan until cooked through.','Add the garlic and cook for 30 seconds, then pour in the cream.','Stir through the Parmesan and drained pasta. Season and serve.'], source_url:'', category:'Dinner' },
  { id:'demo-2', title:'Crispy roast potatoes', description:'Golden, crunchy edges with fluffy centres.', image_url:'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=1000', total_time:60, servings:4, ingredients:[{quantity:'1',unit:'kg',name:'floury potatoes'},{quantity:'3',unit:'tbsp',name:'oil or goose fat'},{quantity:'1',unit:'tsp',name:'sea salt'}], instructions:['Heat the oven to 200°C fan.','Peel and chunk the potatoes, then parboil for 8–10 minutes.','Drain, rough up the edges and let them steam dry.','Heat the fat in a roasting tray, add potatoes and turn to coat.','Roast for 45–55 minutes, turning once, until deeply golden.'], source_url:'', category:'Sides' }
];
