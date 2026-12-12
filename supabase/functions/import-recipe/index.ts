import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json'
};

function findRecipe(value: any): any {
  if (!value) return null;
  if (Array.isArray(value)) {
    for (const item of value) { const found = findRecipe(item); if (found) return found; }
  }
  if (typeof value === 'object') {
    const type = value['@type'];
    if (type === 'Recipe' || (Array.isArray(type) && type.includes('Recipe'))) return value;
    if (value['@graph']) return findRecipe(value['@graph']);
  }
  return null;
}

function textOf(value: any): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(textOf).filter(Boolean).join(' ');
  if (value && typeof value === 'object' && value.name) return String(value.name);
  return '';
}

function parseIngredient(line: string) {
  const cleaned = line.replace(/\s+/g, ' ').trim();
  const match = cleaned.match(/^([\d./⁄¼½¾⅓⅔⅛⅜⅝⅞]+(?:\s+[\d./⁄¼½¾⅓⅔⅛⅜⅝⅞]+)?)\s*(kg|g|mg|ml|l|oz|ounces?|lb|lbs|pounds?|cups?|tbsp|tablespoons?|tsp|teaspoons?)?\s*(.*)$/i);
  if (!match) return { quantity: '', unit: '', name: cleaned };
  return { quantity: match[1], unit: match[2] || '', name: match[3] || cleaned };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const { url } = await req.json();
    if (!url || typeof url !== 'string') throw new Error('Please provide a recipe URL.');
    const parsed = new URL(url);
    if (!['http:','https:'].includes(parsed.protocol)) throw new Error('Only HTTP and HTTPS recipe links are supported.');
    const response = await fetch(parsed.toString(), { headers: { 'User-Agent': 'SEAR Recipe Importer/1.0 (+recipe extraction)' }, redirect: 'follow' });
    if (!response.ok) throw new Error(`The website returned ${response.status}. Try another recipe link.`);
    const html = await response.text();
    const scripts = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
    let recipe: any = null;
    for (const match of scripts) {
      try { recipe = findRecipe(JSON.parse(match[1])); if (recipe) break; } catch { /* ignore malformed JSON-LD */ }
    }
    if (!recipe) throw new Error('This page does not expose a recognised recipe card. Try a different website or add the recipe manually.');
    const image = Array.isArray(recipe.image) ? recipe.image[0] : (typeof recipe.image === 'object' ? recipe.image?.url : recipe.image);
    const time = recipe.totalTime || recipe.cookTime || recipe.prepTime || '';
    const timeMatch = String(time).match(/PT(?:(\d+)H)?(?:(\d+)M)?/i);
    const totalTime = timeMatch ? Number(timeMatch[1] || 0) * 60 + Number(timeMatch[2] || 0) : null;
    const instructions = Array.isArray(recipe.recipeInstructions)
      ? recipe.recipeInstructions.flatMap((step: any) => step.itemListElement ? step.itemListElement.map((s: any) => textOf(s.text || s.name)) : [textOf(step.text || step.name)]).filter(Boolean)
      : [textOf(recipe.recipeInstructions)].filter(Boolean);
    const result = {
      title: textOf(recipe.name) || 'Imported recipe',
      description: textOf(recipe.description),
      image_url: typeof image === 'string' ? image : null,
      source_url: parsed.toString(),
      total_time: totalTime,
      servings: Number(String(recipe.recipeYield || 4).match(/\d+(?:\.\d+)?/)?.[0] || 4),
      ingredients: (recipe.recipeIngredient || []).map((line: string) => parseIngredient(line)),
      instructions
    };
    return new Response(JSON.stringify({ recipe: result }), { headers: cors });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message || 'Recipe import failed.' }), { status: 400, headers: cors });
  }
});
