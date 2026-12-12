import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine, BookOpen, Check, ChefHat, Clock3, Flame,
  Globe2, Heart, Link2, ListChecks, LoaderCircle, LogIn,
  Plus, Search, ShoppingBasket, Users, X, Pencil, Trash2, Save
} from 'lucide-react';
import { supabase, scaleIngredient } from './lib';

const categories = [
  'All recipes', 'Dinner', 'Weeknight', 'Family favourites',
  'Baking', 'Sides', 'Breakfast', 'Lunch', 'Dessert', 'Other'
];

const blankRecipe = {
  title: '', description: '', image_url: '', source_url: '',
  total_time: '', servings: 4, category: 'Dinner',
  ingredientsText: '', instructionsText: '', notes: ''
};

export default function App() {
  const [user, setUser] = useState(null);
  const [cookbook, setCookbook] = useState(null);
  const [recipes, setRecipes] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All recipes');
  const [servings, setServings] = useState(4);
  const [system, setSystem] = useState('metric');
  const [checked, setChecked] = useState([]);
  const [message, setMessage] = useState('');
  const [showAccount, setShowAccount] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankRecipe);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [url, setUrl] = useState('');
  const [shopping, setShopping] = useState([]);
  const [showShopping, setShowShopping] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [shareEmail, setShareEmail] = useState('');
  const [shareRole, setShareRole] = useState('editor');
  const [members, setMembers] = useState([]);
  const [cookingMode, setCookingMode] = useState(false);

  const loadCookbook = useCallback(async (activeUser) => {
    if (!supabase || !activeUser) return;

    setLoading(true);
    setMessage('');

    try {
      const { data: memberships, error: memberError } = await supabase
        .from('cookbook_members')
        .select('cookbook_id, role, cookbooks(id,name,created_by,created_at)')
        .eq('user_id', activeUser.id)
        .order('joined_at', { ascending: true });

      if (memberError) throw memberError;

      let book = memberships
        ?.map(m => ({ ...m.cookbooks, role: m.role }))
        .find(m => m?.id);

      if (!book) {
        const { data: created, error: createError } = await supabase
          .from('cookbooks')
          .insert({
            name: 'Our Cookbook',
            created_by: activeUser.id
          })
          .select('id,name,created_by,created_at')
          .single();

        if (createError) throw createError;

        const { error: joinError } = await supabase
          .from('cookbook_members')
          .insert({
            cookbook_id: created.id,
            user_id: activeUser.id,
            role: 'owner'
          });

        if (joinError) throw joinError;

        book = { ...created, role: 'owner' };
      }

      setCookbook(book);

      const { data: memberRows } = await supabase
        .from('cookbook_members')
        .select('user_id, role, joined_at')
        .eq('cookbook_id', book.id);

      setMembers(memberRows || []);

      const { data, error } = await supabase
        .from('recipes')
        .select('*')
        .eq('cookbook_id', book.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setRecipes(data || []);

      setSelected(current =>
        current
          ? (data || []).find(r => r.id === current.id) || (data || [])[0] || null
          : (data || [])[0] || null
      );

    } catch (err) {
      setMessage(`Couldn't load your cookbook: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      setMessage('Supabase is not configured. Check your GitHub repository variables.');
      return;
    }

    let alive = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setMessage(error.message);

      const active = data?.session?.user || null;

      if (alive) {
        setUser(active);
        if (active) loadCookbook(active);
        else setLoading(false);
      }
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const active = session?.user || null;

      setUser(active);
      setCookbook(null);
      setRecipes([]);
      setSelected(null);

      if (active) {
        loadCookbook(active);
      } else {
        setLoading(false);
        setShowAccount(true);
      }
    });

    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, [loadCookbook]);

  useEffect(() => {
    try {
      setShopping(JSON.parse(localStorage.getItem('sear-shopping') || '[]'));
    } catch {
      setShopping([]);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('sear-shopping', JSON.stringify(shopping));
  }, [shopping]);

  const filtered = useMemo(() => recipes.filter(r =>
    (r.title || '').toLowerCase().includes(query.toLowerCase()) &&
    (category === 'All recipes' || (r.category || 'Other') === category)
  ), [recipes, query, category]);

  async function signIn(e) {
    e.preventDefault();
    setBusy(true);
    setMessage('');

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: authEmail.trim(),
        password: authPassword
      });

      if (error) throw error;

      setShowAccount(false);
      setAuthPassword('');

    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage(error.message);
    } else {
      setUser(null);
      setCookbook(null);
      setRecipes([]);
      setSelected(null);
    }
  }

  function openNewRecipe() {
    setEditing(null);
    setForm(blankRecipe);
    setShowEditor(true);
  }

  function openEditRecipe(recipe) {
    setEditing(recipe);

    setForm({
      title: recipe.title || '',
      description: recipe.description || '',
      image_url: recipe.image_url || '',
      source_url: recipe.source_url || '',
      total_time: recipe.total_time ?? '',
      servings: recipe.servings || 4,
      category: recipe.category || 'Dinner',
      ingredientsText: (recipe.ingredients || [])
        .map(i => [i.quantity, i.unit, i.name].filter(Boolean).join(' '))
        .join('\n'),
      instructionsText: (recipe.instructions || []).join('\n'),
      notes: recipe.notes || ''
    });

    setShowEditor(true);
  }

  function parseIngredients(text) {
    return text.split('\n')
      .map(line => line.trim())
      .filter(Boolean)
      .map(line => {
        const m = line.match(
          /^([\d./⁄¼½¾⅓⅔⅛⅜⅝⅞]+(?:\s+[\d./⁄¼½¾⅓⅔⅛⅜⅝⅞]+)?)\s*(kg|g|mg|ml|l|oz|ounces?|lb|lbs|pounds?|cups?|tbsp|tablespoons?|tsp|teaspoons?)?\s*(.*)$/i
        );

        return m
          ? { quantity: m[1], unit: m[2] || '', name: m[3] || line }
          : { quantity: '', unit: '', name: line };
      });
  }

  async function saveRecipe(e) {
    e.preventDefault();

    if (!cookbook || !user) return;

    if (!form.title.trim()) {
      setMessage('Please enter a recipe title.');
      return;
    }

    setBusy(true);
    setMessage('');

    const payload = {
      cookbook_id: cookbook.id,
      created_by: editing?.created_by || user.id,
      title: form.title.trim(),
      description: form.description.trim(),
      image_url: form.image_url.trim() || null,
      source_url: form.source_url.trim() || null,
      total_time: form.total_time === '' ? null : Number(form.total_time),
      servings: Number(form.servings) || 4,
      category: form.category,
      ingredients: parseIngredients(form.ingredientsText),
      instructions: form.instructionsText.split('\n')
        .map(s => s.trim())
        .filter(Boolean),
      notes: form.notes.trim()
    };

    try {
      let result;

      if (editing) {
        result = await supabase
          .from('recipes')
          .update({ ...payload, updated_at: new Date().toISOString() })
          .eq('id', editing.id)
          .select()
          .single();
      } else {
        result = await supabase
          .from('recipes')
          .insert(payload)
          .select()
          .single();
      }

      if (result.error) throw result.error;

      const saved = result.data;

      setRecipes(prev =>
        editing
          ? prev.map(r => r.id === saved.id ? saved : r)
          : [saved, ...prev]
      );

      setSelected(saved);
      setServings(Number(saved.servings) || 4);
      setChecked([]);
      setShowEditor(false);

    } catch (err) {
      setMessage(`Couldn't save recipe: ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function deleteRecipe(recipe) {
    if (!window.confirm(`Delete “${recipe.title}” from your cookbook?`)) return;

    const { error } = await supabase
      .from('recipes')
      .delete()
      .eq('id', recipe.id);

    if (error) {
      setMessage(`Couldn't delete recipe: ${error.message}`);
      return;
    }

    const next = recipes.filter(r => r.id !== recipe.id);
    setRecipes(next);
    setSelected(next[0] || null);
  }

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

      if (error) {
        let detail = error.message || 'The import request failed.';

        try {
          if (error.context && typeof error.context.json === 'function') {
            const responseBody = await error.context.json();
            if (responseBody?.error) detail = responseBody.error;
            else if (responseBody?.message) detail = responseBody.message;
          }
        } catch {
          // Retain the original error message.
        }

        throw new Error(detail);
      }

      if (!data?.recipe?.title) {
        throw new Error(data?.error || 'The website did not provide readable recipe data.');
      }

      const r = data.recipe;

      const payload = {
        cookbook_id: cookbook.id,
        created_by: user.id,
        title: r.title,
        description: r.description || '',
        image_url: r.image_url || null,
        source_url: r.source_url || url.trim(),
        total_time: r.total_time || null,
        servings: Number(r.servings) || 4,
        category: 'Weeknight',
        ingredients: Array.isArray(r.ingredients) ? r.ingredients : [],
        instructions: Array.isArray(r.instructions) ? r.instructions : [],
        notes: ''
      };

      const { data: saved, error: saveError } = await supabase
        .from('recipes')
        .insert(payload)
        .select()
        .single();

      if (saveError) throw saveError;

      setRecipes(prev => [saved, ...prev]);
      setSelected(saved);
      setServings(Number(saved.servings) || 4);
      setChecked([]);
      setShowImport(false);
      setUrl('');
      setMessage('Recipe imported successfully.');

    } catch (err) {
      setMessage(`Import failed: ${err.message || 'Unknown error.'}`);
    } finally {
      setBusy(false);
    }
  }

  function addToShoppingList() {
    if (!selected) return;

    const items = (selected.ingredients || []).map((item, i) => ({
      id: `${selected.id}-${i}-${Date.now()}`,
      text: scaleIngredient(item, servings, selected.servings || 4, system),
      done: false
    }));

    setShopping(prev => [...prev, ...items]);
    setShowShopping(true);
  }

  async function shareCookbook(e) {
    e.preventDefault();

    if (!cookbook || !shareEmail.trim()) return;

    setBusy(true);
    setMessage('');

    try {
      const { error } = await supabase.rpc(
        'add_cookbook_member_by_email',
        {
          p_cookbook_id: cookbook.id,
          p_email: shareEmail.trim(),
          p_role: shareRole
        }
      );

      if (error) throw error;

      const { data } = await supabase
        .from('cookbook_members')
        .select('user_id, role, joined_at')
        .eq('cookbook_id', cookbook.id);

      setMembers(data || []);
      setShareEmail('');
      setMessage('Member added. They can now sign in and open this cookbook.');

    } catch (err) {
      setMessage(`Couldn't share cookbook: ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  const updateForm = (key, value) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const signedIn = !!user;
  const ingredientRows = selected?.ingredients || [];

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#">
          <span className="brand-mark"><Flame size={20}/></span>
          <span>SEAR<span className="period">.</span></span>
        </a>

        <div className="top-actions">
          <button className="icon-button" aria-label="Account" onClick={() => setShowAccount(true)}>
            <Users size={19}/>
          </button>
          <button className="avatar" onClick={() => setShowAccount(true)}>
            {user?.email?.[0]?.toUpperCase() || 'S'}
          </button>
        </div>
      </header>

      <main>
        <section className="hero">
          <div>
            <p className="eyebrow">YOUR RECIPES. YOUR COOKBOOK.</p>
            <h1>Good food.<br/><em>No fluff.</em></h1>
            <p className="hero-copy">Every recipe worth keeping, in one beautifully simple place.</p>
            <button className="primary-button" onClick={() => signedIn ? setShowImport(true) : setShowAccount(true)}>
              <Plus size={18}/> Import a recipe
            </button>
          </div>
          <div className="hero-art">
            <div className="hero-stamp">
              <ChefHat size={30}/>
              <span>COOK<br/>SOMETHING<br/>GOOD</span>
            </div>
            <div className="hero-orbit orbit-one"/>
            <div className="hero-orbit orbit-two"/>
          </div>
        </section>

        {!signedIn ? (
          <section className="login-prompt">
            <BookOpen size={28}/>
            <h2>Your cookbook is waiting</h2>
            <p>Sign in to open your private cookbook and save recipes across your devices.</p>
            <button className="primary-button" onClick={() => setShowAccount(true)}>
              <LogIn size={17}/> Sign in
            </button>
          </section>
        ) : (
          <section className="content-grid">
            <aside className="sidebar">
              <div className="side-heading">YOUR COOKBOOK</div>

              {categories.map((c, i) => (
                <button
                  key={c}
                  className={`nav-item ${category === c ? 'active' : ''}`}
                  onClick={() => setCategory(c)}
                >
                  {i === 0 ? <BookOpen size={17}/> :
                    i === 1 ? <Clock3 size={17}/> :
                    i === 2 ? <Heart size={17}/> :
                    i === 3 ? <ChefHat size={17}/> :
                    <ShoppingBasket size={17}/>}
                  <span>{c}</span>
                  {i === 0 && <small>{recipes.length}</small>}
                </button>
              ))}

              <div className="shared-card">
                <div className="shared-icon"><Users size={17}/></div>
                <strong>{cookbook?.name || 'Our Cookbook'}</strong>
                <p>Signed in as {user.email}</p>
                <button onClick={() => setShowShare(true)}>
                  Share cookbook <Users size={14}/>
                </button>
              </div>
            </aside>

            <section className="recipe-area">
              <div className="section-head">
                <div>
                  <p className="eyebrow">THE GOOD STUFF</p>
                  <h2>{category === 'All recipes' ? 'Your recipes' : category}</h2>
                </div>
                <div className="search-wrap">
                  <Search size={17}/>
                  <input
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Find a recipe"
                  />
                </div>
              </div>

              <div className="recipe-grid">
                {loading ? (
                  <div className="empty-state">
                    <LoaderCircle className="spin" size={28}/>
                    <p>Opening your cookbook…</p>
                  </div>
                ) : (
                  filtered.map(recipe => (
                    <button
                      key={recipe.id}
                      className={`recipe-card ${selected?.id === recipe.id ? 'chosen' : ''}`}
                      onClick={() => {
                        setSelected(recipe);
                        setServings(Number(recipe.servings) || 4);
                        setChecked([]);
                      }}
                    >
                      <div
                        className="recipe-image"
                        style={{ backgroundImage: recipe.image_url ? `url(${recipe.image_url})` : undefined }}
                      >
                        <span className="recipe-tag">{recipe.category || 'Recipe'}</span>
                        <span className="heart-dot"><Heart size={15}/></span>
                      </div>
                      <div className="recipe-card-body">
                        <h3>{recipe.title}</h3>
                        <p>{recipe.description || 'A recipe to keep coming back to.'}</p>
                        <div className="recipe-meta">
                          <span><Clock3 size={14}/>{recipe.total_time ? `${recipe.total_time} min` : 'Time varies'}</span>
                          <span><Users size={14}/>{recipe.servings || 4} servings</span>
                        </div>
                      </div>
                    </button>
                  ))
                )}

                {!loading && filtered.length === 0 && (
                  <div className="empty-state">
                    <BookOpen size={30}/>
                    <h3>{recipes.length ? 'No recipes found' : 'Your cookbook is empty'}</h3>
                    <p>{recipes.length ? 'Try another search or category.' : 'Import a recipe from a website or add one yourself.'}</p>
                    <div className="empty-actions">
                      <button className="primary-button" onClick={() => setShowImport(true)}>
                        <Link2 size={16}/> Import a recipe
                      </button>
                      <button className="outline-button" onClick={openNewRecipe}>
                        <Plus size={16}/> Add manually
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="import-strip">
                <div className="strip-icon"><Link2 size={20}/></div>
                <div>
                  <strong>Found a recipe online?</strong>
                  <p>Paste the link. Keep the good bits.</p>
                </div>
                <button className="text-button" onClick={() => setShowImport(true)}>
                  Import recipe <Plus size={16}/>
                </button>
              </div>
            </section>
          </section>
        )}

        {selected && signedIn && (
          <section className="detail-panel">
            <div
              className="detail-cover"
              style={{
                backgroundImage: `linear-gradient(90deg,rgba(20,29,23,.82),rgba(20,29,23,.15))${selected.image_url ? `,url(${selected.image_url})` : ''}`
              }}
            >
              <div className="cover-copy">
                <p className="eyebrow light">READY WHEN YOU ARE</p>
                <h2>{selected.title}</h2>
                <p>{selected.description}</p>
                <div className="cover-meta">
                  <span><Clock3 size={15}/>{selected.total_time ? `${selected.total_time} minutes` : 'Time varies'}</span>
                  <span><Users size={15}/>{selected.servings || 4} servings</span>
                </div>
              </div>
            </div>

            <div className="detail-toolbar">
              <button className="outline-button" onClick={() => setCookingMode(v => !v)}>
                <ChefHat size={15}/> {cookingMode ? 'Exit cooking mode' : 'Cooking mode'}
              </button>
              <button className="outline-button" onClick={() => openEditRecipe(selected)}>
                <Pencil size={15}/> Edit recipe
              </button>
              <button className="outline-button danger-button" onClick={() => deleteRecipe(selected)}>
                <Trash2 size={15}/> Delete
              </button>
            </div>

            <div className="detail-content">
              <div className="ingredients-column">
                <div className="detail-heading">
                  <div>
                    <p className="eyebrow">WHAT YOU'LL NEED</p>
                    <h3>Ingredients</h3>
                  </div>
                  <span className="subtle-button"><ListChecks size={16}/> Tick as you go</span>
                </div>

                <div className="serving-controls">
                  <span>Adjust servings</span>
                  <div className="stepper">
                    <button onClick={() => setServings(Math.max(1, servings - 1))}>−</button>
                    <strong>{servings}</strong>
                    <button onClick={() => setServings(Math.min(30, servings + 1))}>+</button>
                  </div>
                  <div className="unit-toggle">
                    <button className={system === 'metric' ? 'selected' : ''} onClick={() => setSystem('metric')}>Metric</button>
                    <button className={system === 'imperial' ? 'selected' : ''} onClick={() => setSystem('imperial')}>Imperial</button>
                  </div>
                </div>

                <div className="ingredient-list">
                  {ingredientRows.map((item, i) => (
                    <label className={`ingredient ${checked.includes(i) ? 'done' : ''}`} key={i}>
                      <input
                        type="checkbox"
                        checked={checked.includes(i)}
                        onChange={() => setChecked(prev =>
                          prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i]
                        )}
                      />
                      <span className="checkmark"><Check size={13}/></span>
                      <span>{scaleIngredient(item, servings, selected.servings || 4, system)}</span>
                    </label>
                  ))}
                </div>

                <button className="outline-button full" onClick={addToShoppingList}>
                  <ShoppingBasket size={16}/> Add ingredients to shopping list
                </button>

                {selected.notes && (
                  <div className="recipe-notes">
                    <strong>Notes</strong>
                    <p>{selected.notes}</p>
                  </div>
                )}
              </div>

              <div className={`method-column ${cookingMode ? 'cooking-mode' : ''}`}>
                <p className="eyebrow">LET'S GET COOKING</p>
                <h3>The method</h3>
                <ol className="method-list">
                  {(selected.instructions || []).map((step, i) => (
                    <li key={i}>
                      <span className="step-number">{String(i + 1).padStart(2, '0')}</span>
                      <p>{step}</p>
                    </li>
                  ))}
                </ol>
                <div className="source-note">
                  <Globe2 size={15}/>
                  {selected.source_url
                    ? <a href={selected.source_url} target="_blank" rel="noreferrer">View original recipe</a>
                    : 'Added to SEAR'}
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer>
        <span className="footer-brand">SEAR.</span>
        <span>Good food. No fluff.</span>
        <span className="demo-label">{signedIn ? 'YOUR SUPABASE COOKBOOK' : 'SIGN IN TO BEGIN'}</span>
      </footer>

      {message && (
        <div className="toast-message" role="status">
          {message}
          <button onClick={() => setMessage('')} aria-label="Dismiss"><X size={15}/></button>
        </div>
      )}

      {showAccount && (
        <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setShowAccount(false)}>
          <div className="modal">
            <button className="close-button" onClick={() => setShowAccount(false)}><X size={19}/></button>
            <div className="modal-icon"><Users size={22}/></div>
            <p className="eyebrow">YOUR SEAR ACCOUNT</p>
            <h2>{user ? 'You’re signed in' : 'Welcome back'}</h2>

            {user ? (
              <>
                <p className="modal-copy">{user.email}<br/>{cookbook?.name || 'Your cookbook'}</p>
                <button className="outline-button full" onClick={() => {
                  setShowAccount(false);
                  setShowShare(true);
                }}>Manage sharing</button>
                <button className="outline-button full" onClick={signOut}>Sign out</button>
                <p className="fine-print">Your recipes are saved in your shared Supabase cookbook.</p>
              </>
            ) : (
              <>
                <p className="modal-copy">Sign in with the email and password you created in Supabase.</p>
                <form onSubmit={signIn}>
                  <label className="field-label" htmlFor="auth-email">Email address</label>
                  <input id="auth-email" className="url-input" type="email" required value={authEmail} onChange={e => setAuthEmail(e.target.value)}/>
                  <label className="field-label spaced-label" htmlFor="auth-password">Password</label>
                  <input id="auth-password" className="url-input" type="password" required value={authPassword} onChange={e => setAuthPassword(e.target.value)}/>
                  <button className="primary-button modal-submit" disabled={busy}>
                    {busy ? <LoaderCircle className="spin" size={18}/> : <LogIn size={18}/>} Sign in
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {showShare && (
        <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setShowShare(false)}>
          <div className="modal">
            <button className="close-button" onClick={() => setShowShare(false)}><X size={19}/></button>
            <div className="modal-icon"><Users size={22}/></div>
            <p className="eyebrow">COOK TOGETHER</p>
            <h2>Share {cookbook?.name || 'your cookbook'}</h2>
            <p className="modal-copy">The other person must already have a SEAR account. Add the same email address they use to sign in.</p>

            <form onSubmit={shareCookbook}>
              <label className="field-label">Their account email</label>
              <input className="url-input" type="email" required value={shareEmail} onChange={e => setShareEmail(e.target.value)} placeholder="name@example.com"/>
              <label className="field-label spaced-label">Permission</label>
              <select className="url-input" value={shareRole} onChange={e => setShareRole(e.target.value)}>
                <option value="editor">Editor — add and edit recipes</option>
                <option value="viewer">Viewer — view recipes only</option>
              </select>
              <button className="primary-button modal-submit" disabled={busy}>
                {busy ? 'Adding…' : 'Add member'}
              </button>
            </form>

            <p className="fine-print">Current members: {members.length}. The owner is included.</p>
          </div>
        </div>
      )}

      {showImport && (
        <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setShowImport(false)}>
          <div className="modal">
            <button className="close-button" onClick={() => setShowImport(false)}><X size={19}/></button>
            <div className="modal-icon"><Link2 size={22}/></div>
            <p className="eyebrow">SAVE SOMETHING GOOD</p>
            <h2>Import a recipe</h2>
            <p className="modal-copy">Paste the web address of a recipe. SEAR will extract its ingredients and method when the site provides recipe data.</p>

            <form onSubmit={importRecipe}>
              <label className="field-label" htmlFor="recipe-url">Recipe URL</label>
              <input
                id="recipe-url"
                className="url-input"
                type="url"
                required
                placeholder="https://example.com/recipe"
                value={url}
                onChange={e => setUrl(e.target.value)}
              />
              <button className="primary-button modal-submit" disabled={busy}>
                {busy ? <LoaderCircle className="spin" size={18}/> : <ArrowDownToLine size={18}/>}
                {busy ? 'Importing…' : 'Import and save'}
              </button>
            </form>
          </div>
        </div>
      )}

      {showEditor && (
        <div className="modal-backdrop editor-backdrop" onMouseDown={e => e.target === e.currentTarget && setShowEditor(false)}>
          <div className="modal editor-modal">
            <button className="close-button" onClick={() => setShowEditor(false)}><X size={19}/></button>
            <div className="modal-icon"><ChefHat size={22}/></div>
            <p className="eyebrow">YOUR COOKBOOK</p>
            <h2>{editing ? 'Edit recipe' : 'Add a recipe'}</h2>

            <form onSubmit={saveRecipe} className="recipe-form">
              <label className="field-label">Recipe title *</label>
              <input className="url-input" required value={form.title} onChange={e => updateForm('title', e.target.value)}/>

              <label className="field-label">Description</label>
              <input className="url-input" value={form.description} onChange={e => updateForm('description', e.target.value)}/>

              <div className="form-row">
                <div>
                  <label className="field-label">Category</label>
                  <select className="url-input" value={form.category} onChange={e => updateForm('category', e.target.value)}>
                    {categories.filter(c => c !== 'All recipes').map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="field-label">Time (minutes)</label>
                  <input className="url-input" type="number" min="0" value={form.total_time} onChange={e => updateForm('total_time', e.target.value)}/>
                </div>
                <div>
                  <label className="field-label">Servings</label>
                  <input className="url-input" type="number" min="1" value={form.servings} onChange={e => updateForm('servings', e.target.value)}/>
                </div>
              </div>

              <label className="field-label">Ingredients — one per line</label>
              <textarea className="url-input form-textarea" placeholder={'200 g chicken breast\n1 tbsp olive oil\n2 garlic cloves'} value={form.ingredientsText} onChange={e => updateForm('ingredientsText', e.target.value)}/>

              <label className="field-label">Method — one step per line</label>
              <textarea className="url-input form-textarea" placeholder={'Preheat the oven…\nMix the ingredients…'} value={form.instructionsText} onChange={e => updateForm('instructionsText', e.target.value)}/>

              <label className="field-label">Notes</label>
              <textarea className="url-input form-textarea short-textarea" value={form.notes} onChange={e => updateForm('notes', e.target.value)}/>

              <label className="field-label">Image URL (optional)</label>
              <input className="url-input" type="url" value={form.image_url} onChange={e => updateForm('image_url', e.target.value)}/>

              <label className="field-label">Original recipe URL (optional)</label>
              <input className="url-input" type="url" value={form.source_url} onChange={e => updateForm('source_url', e.target.value)}/>

              <button className="primary-button modal-submit" disabled={busy}>
                {busy ? <LoaderCircle className="spin" size={18}/> : <Save size={18}/>}
                {editing ? 'Save changes' : 'Add to cookbook'}
              </button>
            </form>
          </div>
        </div>
      )}

      {showShopping && (
        <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setShowShopping(false)}>
          <div className="modal">
            <button className="close-button" onClick={() => setShowShopping(false)}><X size={19}/></button>
            <div className="modal-icon"><ShoppingBasket size={22}/></div>
            <p className="eyebrow">YOUR SHOPPING LIST</p>
            <h2>Ingredients</h2>

            <div className="shopping-list">
              {shopping.map(item => (
                <label key={item.id} className={item.done ? 'shopping-done' : ''}>
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={() => setShopping(prev =>
                      prev.map(x => x.id === item.id ? { ...x, done: !x.done } : x)
                    )}
                  />
                  {item.text}
                </label>
              ))}
            </div>

            <button className="outline-button full" onClick={() => setShopping([])}>
              Clear shopping list
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
