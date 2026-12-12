async function importRecipe(e) {
  e.preventDefault();
  if (!cookbook || !url.trim()) return;

  setBusy(true);
  setMessage('');

  try {
    const { data, error } = await supabase.functions.invoke(
      'import-recipe',
      { body: { url: url.trim() } }
    );

    if (error) throw error;

    if (!data?.recipe?.title) {
      throw new Error(
        data?.error || 'The page did not contain a readable recipe.'
      );
    }

    const r = data.recipe;

    const { data: saved, error: saveError } = await supabase
      .from('recipes')
      .insert({
        ...r,
        cookbook_id: cookbook.id,
        created_by: user.id,
        category: 'Weeknight',
        servings: Number(r.servings) || 4,
        ingredients: r.ingredients || [],
        instructions: r.instructions || []
      })
      .select()
      .single();

    if (saveError) throw saveError;

    setRecipes(prev => [saved, ...prev]);
    setSelected(saved);
    setServings(Number(saved.servings) || 4);
    setChecked([]);
    setShowImport(false);
    setUrl('');

  } catch (err) {
    let detail = err.message || 'Unknown import error.';

    if (err?.context && typeof err.context.json === 'function') {
      try {
        const body = await err.context.json();
        if (body?.error) detail = body.error;
      } catch {
        // Keep original error message
      }
    }

    setMessage(`Import failed: ${detail}`);
  } finally {
    setBusy(false);
  }
}
