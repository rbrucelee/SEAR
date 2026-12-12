import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine, BookOpen, Check, ChefHat, Clock3, Flame,
  Globe2, Heart, Link2, ListChecks, LoaderCircle, LogIn,
  Plus, Search, Share2, ShoppingBasket, Users, X
} from 'lucide-react';

import { supabase, demoRecipes, scaleIngredient } from './lib';

const collections = [
  'All recipes',
  'Weeknight',
  'Family favourites',
  'Baking',
  'Sides'
];

export default function App() {
  const [recipes, setRecipes] = useState(demoRecipes);
  const [selected, setSelected] = useState(demoRecipes[0]);
  const [query, setQuery] = useState('');
  const [url, setUrl] = useState('');
  const [servings, setServings] = useState(4);
  const [system, setSystem] = useState('metric');
  const [collection, setCollection] = useState('All recipes');

  const [showImport, setShowImport] = useState(false);
  const [showAccount, setShowAccount] = useState(false);

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [checked, setChecked] = useState([]);

  const [user, setUser] = useState(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [cookbook, setCookbook] = useState('My cookbook');

  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user || null);
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const filtered = useMemo(
    () =>
      recipes.filter(
        r =>
          r.title.toLowerCase().includes(query.toLowerCase()) &&
          (collection === 'All recipes' || r.category === collection)
      ),
    [recipes, query, collection]
  );

  async function signIn(e) {
    e.preventDefault();
    setMessage('');

    if (!supabase) {
      setMessage('Supabase is not connected.');
      return;
    }

    setBusy(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: authEmail.trim(),
        password: authPassword
      });

      if (error) throw error;

      setMessage('Successfully signed in!');
      setAuthPassword('');
    } catch (error) {
      setMessage(error.message || 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (!supabase) return;

    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage(error.message);
    } else {
      setMessage('Successfully signed out.');
      setShowAccount(false);
    }
  }

  async function importRecipe(e) {
    e.preventDefault();

    if (!url.trim()) return;

    setBusy(true);
    setMessage('');

    try {
      if (!supabase) {
        throw new Error('Connect Supabase to enable recipe importing.');
      }

      const { data, error } = await supabase.functions.invoke(
        'import-recipe',
        {
          body: { url: url.trim() }
        }
      );

      if (error) throw error;

      const recipe = {
        ...data.recipe,
        id: crypto.randomUUID(),
        category: 'Weeknight'
      };

      setRecipes(prev => [recipe, ...prev]);
      setSelected(recipe);
      setServings(recipe.servings || 4);
      setShowImport(false);
      setUrl('');
      setMessage('Recipe imported successfully.');
    } catch (err) {
      setMessage(err.message || 'Could not import this recipe.');
    } finally {
      setBusy(false);
    }
  }

  const ingredientRows = selected?.ingredients || [];

  return (
    <div className="app-shell">

      <header className="topbar">
        <a className="brand" href="#">
          <span className="brand-mark">
            <Flame size={20} />
          </span>
          <span>SEAR<span className="period">.</span></span>
        </a>

        <div className="top-actions">
          <button
            className="icon-button"
            aria-label="Account"
            onClick={() => {
              setMessage('');
              setShowAccount(true);
            }}
          >
            <Users size={19} />
          </button>

          <button
            className="avatar"
            onClick={() => setShowAccount(true)}
          >
            {user?.email?.[0]?.toUpperCase() || 'S'}
          </button>
        </div>
      </header>

      <main>

        <section className="hero">
          <div>
            <p className="eyebrow">YOUR RECIPES. YOUR COOKBOOK.</p>
            <h1>Good food.<br /><em>No fluff.</em></h1>
            <p className="hero-copy">
              Every recipe worth keeping, in one beautifully simple place.
            </p>

            <button
              className="primary-button"
              onClick={() => setShowImport(true)}
            >
              <Plus size={18} /> Import a recipe
            </button>
          </div>

          <div className="hero-art">
            <div className="hero-stamp">
              <ChefHat size={30} />
              <span>COOK<br />SOMETHING<br />GOOD</span>
            </div>
            <div className="hero-orbit orbit-one" />
            <div className="hero-orbit orbit-two" />
          </div>
        </section>

        <section className="content-grid">

          <aside className="sidebar">
            <div className="side-heading">YOUR COOKBOOK</div>

            {collections.map((c, i) => (
              <button
                key={c}
                className={`nav-item ${collection === c ? 'active' : ''}`}
                onClick={() => setCollection(c)}
              >
                {i === 0 ? <BookOpen size={17} /> :
                  i === 1 ? <Clock3 size={17} /> :
                  i === 2 ? <Heart size={17} /> :
                  i === 3 ? <ChefHat size={17} /> :
                  <ShoppingBasket size={17} />}

                <span>{c}</span>

                {i === 0 && <small>{recipes.length}</small>}
              </button>
            ))}

            <div className="shared-card">
              <div className="shared-icon">
                <Users size={17} />
              </div>

              <strong>Cook together</strong>
              <p>Share your cookbook with the people you cook for.</p>

              <button onClick={() => setShowAccount(true)}>
                Set up sharing <ArrowDownToLine size={14} />
              </button>
            </div>
          </aside>

          <section className="recipe-area">

            <div className="section-head">
              <div>
                <p className="eyebrow">THE GOOD STUFF</p>
                <h2>
                  {collection === 'All recipes' ? 'Your recipes' : collection}
                </h2>
              </div>

              <div className="search-wrap">
                <Search size={17} />
                <input
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Find a recipe"
                />
              </div>
            </div>

            <div className="recipe-grid">
              {filtered.map(recipe => (
                <button
                  key={recipe.id}
                  className={`recipe-card ${selected?.id === recipe.id ? 'chosen' : ''}`}
                  onClick={() => {
                    setSelected(recipe);
                    setServings(recipe.servings || 4);
                    setChecked([]);
                  }}
                >
                  <div
                    className="recipe-image"
                    style={{
                      backgroundImage: `url(${recipe.image_url || ''})`
                    }}
                  >
                    <span className="recipe-tag">
                      {recipe.category || 'Recipe'}
                    </span>
                    <span className="heart-dot">
                      <Heart size={15} />
                    </span>
                  </div>

                  <div className="recipe-card-body">
                    <h3>{recipe.title}</h3>
                    <p>
                      {recipe.description || 'A recipe to keep coming back to.'}
                    </p>

                    <div className="recipe-meta">
                      <span>
                        <Clock3 size={14} />
                        {recipe.total_time ? `${recipe.total_time} min` : 'Time varies'}
                      </span>

                      <span>
                        <Users size={14} />
                        {recipe.servings || 4} servings
                      </span>
                    </div>
                  </div>
                </button>
              ))}

              {filtered.length === 0 && (
                <div className="empty-state">
                  <BookOpen size={30} />
                  <h3>No recipes found</h3>
                  <p>Try another search or import something delicious.</p>
                </div>
              )}
            </div>

            <div className="import-strip">
              <div className="strip-icon">
                <Link2 size={20} />
              </div>

              <div>
                <strong>Found a recipe online?</strong>
                <p>Paste the link. Keep the good bits.</p>
              </div>

              <button
                className="text-button"
                onClick={() => setShowImport(true)}
              >
                Import recipe <Plus size={16} />
              </button>
            </div>

          </section>
        </section>

        {selected && (
          <section className="detail-panel">

            <div
              className="detail-cover"
              style={{
                backgroundImage: `linear-gradient(90deg,rgba(20,29,23,.78),rgba(20,29,23,.1)),url(${selected.image_url || ''})`
              }}
            >
              <div className="cover-copy">
                <p className="eyebrow light">READY WHEN YOU ARE</p>
                <h2>{selected.title}</h2>
                <p>{selected.description}</p>

                <div className="cover-meta">
                  <span>
                    <Clock3 size={15} />
                    {selected.total_time ? `${selected.total_time} minutes` : 'Time varies'}
                  </span>

                  <span>
                    <Users size={15} />
                    {selected.servings || 4} servings
                  </span>
                </div>
              </div>
            </div>

            <div className="detail-content">

              <div className="ingredients-column">
                <div className="detail-heading">
                  <div>
                    <p className="eyebrow">WHAT YOU'LL NEED</p>
                    <h3>Ingredients</h3>
                  </div>

                  <button className="subtle-button">
                    <ListChecks size={16} /> Tick as you go
                  </button>
                </div>

                <div className="serving-controls">
                  <span>Adjust servings</span>

                  <div className="stepper">
                    <button onClick={() => setServings(Math.max(1, servings - 1))}>
                      −
                    </button>

                    <strong>{servings}</strong>

                    <button onClick={() => setServings(Math.min(30, servings + 1))}>
                      +
                    </button>
                  </div>

                  <div className="unit-toggle">
                    <button
                      className={system === 'metric' ? 'selected' : ''}
                      onClick={() => setSystem('metric')}
                    >
                      Metric
                    </button>

                    <button
                      className={system === 'imperial' ? 'selected' : ''}
                      onClick={() => setSystem('imperial')}
                    >
                      Imperial
                    </button>
                  </div>
                </div>

                <div className="ingredient-list">
                  {ingredientRows.map((item, i) => (
                    <label
                      className={`ingredient ${checked.includes(i) ? 'done' : ''}`}
                      key={i}
                    >
                      <input
                        type="checkbox"
                        checked={checked.includes(i)}
                        onChange={() =>
                          setChecked(prev =>
                            prev.includes(i)
                              ? prev.filter(x => x !== i)
                              : [...prev, i]
                          )
                        }
                      />

                      <span className="checkmark">
                        <Check size={13} />
                      </span>

                      <span>
                        {scaleIngredient(
                          item,
                          servings,
                          selected.servings || 4,
                          system
                        )}
                      </span>
                    </label>
                  ))}
                </div>

                <button className="outline-button full">
                  <ShoppingBasket size={16} />
                  Add ingredients to shopping list
                </button>
              </div>

              <div className="method-column">
                <p className="eyebrow">LET'S GET COOKING</p>
                <h3>The method</h3>

                <ol className="method-list">
                  {(selected.instructions || []).map((step, i) => (
                    <li key={i}>
                      <span className="step-number">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <p>{step}</p>
                    </li>
                  ))}
                </ol>

                <div className="source-note">
                  <Globe2 size={15} />

                  {selected.source_url ? (
                    <a
                      href={selected.source_url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View original recipe
                    </a>
                  ) : (
                    'SEAR demo recipe'
                  )}
                </div>
              </div>

            </div>
          </section>
        )}

      </main>

      <footer>
        <span className="footer-brand">SEAR.</span>
        <span>Good food. No fluff.</span>
        <span className="demo-label">
          {supabase ? 'CONNECTED TO SUPABASE' : 'PREVIEW MODE'}
        </span>
      </footer>

      {showImport && (
        <div
          className="modal-backdrop"
          onMouseDown={e =>
            e.target === e.currentTarget && setShowImport(false)
          }
        >
          <div className="modal">
            <button
              className="close-button"
              onClick={() => setShowImport(false)}
            >
              <X size={19} />
            </button>

            <div className="modal-icon">
              <Link2 size={22} />
            </div>

            <p className="eyebrow">SAVE SOMETHING GOOD</p>
            <h2>Import a recipe</h2>

            <p className="modal-copy">
              Paste the web address of a recipe.
              We'll pull out the ingredients and method and leave the rest behind.
            </p>

            <form onSubmit={importRecipe}>
              <label className="field-label" htmlFor="recipe-url">
                Recipe URL
              </label>

              <input
                id="recipe-url"
                className="url-input"
                type="url"
                required
                placeholder="https://example.com/recipe"
                value={url}
                onChange={e => setUrl(e.target.value)}
              />

              <button
                className="primary-button modal-submit"
                disabled={busy}
              >
                {busy
                  ? <LoaderCircle className="spin" size={18} />
                  : <ArrowDownToLine size={18} />}

                {busy ? 'Importing…' : 'Extract recipe'}
              </button>
            </form>

            {message && <p className="message">{message}</p>}

            <p className="fine-print">
              Some websites may restrict automated extraction.
              You can always add or edit a recipe manually.
            </p>
          </div>
        </div>
      )}

      {showAccount && (
        <div
          className="modal-backdrop"
          onMouseDown={e =>
            e.target === e.currentTarget && setShowAccount(false)
          }
        >
          <div className="modal">
            <button
              className="close-button"
              onClick={() => setShowAccount(false)}
            >
              <X size={19} />
            </button>

            <div className="modal-icon">
              <Users size={22} />
            </div>

            <p className="eyebrow">YOUR PEOPLE, YOUR RECIPES</p>

            <h2>{user ? 'Your account' : 'Shared cookbook'}</h2>

            <p className="modal-copy">
              {user
                ? `Signed in as ${user.email}. Household sharing will be managed from your cookbook settings.`
                : 'Sign in to access your shared cookbook.'}
            </p>

            {!user && (
              <form onSubmit={signIn}>
                <label className="field-label" htmlFor="email">
                  Email address
                </label>

                <input
                  id="email"
                  className="url-input"
                  type="email"
                  required
                  placeholder="you@example.com"
                  autoComplete="username"
                  value={authEmail}
                  onChange={e => setAuthEmail(e.target.value)}
                />

                <label className="field-label" htmlFor="password">
                  Password
                </label>

                <input
                  id="password"
                  className="url-input"
                  type="password"
                  required
                  placeholder="Your password"
                  autoComplete="current-password"
                  value={authPassword}
                  onChange={e => setAuthPassword(e.target.value)}
                />

                <button
                  className="primary-button modal-submit"
                  disabled={busy}
                >
                  {busy
                    ? <LoaderCircle className="spin" size={18} />
                    : <LogIn size={18} />}

                  {busy ? 'Signing in…' : 'Sign in'}
                </button>
              </form>
            )}

            {user && (
              <button
                className="outline-button full"
                onClick={signOut}
              >
                Sign out
              </button>
            )}

            {message && <p className="message">{message}</p>}

            {!supabase && (
              <p className="fine-print">
                Account features activate once Supabase is connected.
              </p>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
