import { useEffect, useMemo, useState } from 'react';
import { loadNews } from './news';
import type { Article } from './news';

const cities = ['Одеса', 'Київ', 'Львів', 'Харків', 'Дніпро', 'Запоріжжя', 'Чернівці', 'Івано-Франківськ'];
const tabs = ['Для вас', 'Місто', 'Україна', 'Світ'] as const;
type Tab = (typeof tabs)[number];

function Icon({ name, size = 18 }: { name: 'search' | 'bookmark' | 'arrow' | 'pin' | 'refresh' | 'menu'; size?: number }) {
  const shared = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const };
  if (name === 'search') return <svg {...shared}><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></svg>;
  if (name === 'bookmark') return <svg {...shared}><path d="M6.5 4.5h11v16l-5.5-3.7-5.5 3.7z"/></svg>;
  if (name === 'arrow') return <svg {...shared}><path d="M5 12h13M13 6l6 6-6 6"/></svg>;
  if (name === 'pin') return <svg {...shared}><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>;
  if (name === 'refresh') return <svg {...shared}><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.7 9A7 7 0 0 1 18 6l2 2M4 16l2 2a7 7 0 0 0 12.3-3"/></svg>;
  return <svg {...shared}><path d="M4 7h16M4 12h16M4 17h16"/></svg>;
}

function timeAgo(date: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 60000));
  if (minutes < 60) return `${minutes || 1} хв тому`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} год тому`;
  return new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'short' }).format(new Date(date));
}

function ArticleImage({ article, className = '' }: { article: Article; className?: string }) {
  return (
    <div className={`article-image ${className}`}>
      {article.image ? <img src={article.image} alt="" loading="lazy" /> : <div className="image-art"><span className="art-sun"/><span className="art-horizon"/><span className="art-wave wave-one"/><span className="art-wave wave-two"/></div>}
      <span className="image-kicker">{article.category === 'Місто' ? 'ОДЕСА' : article.category.toLocaleUpperCase('uk')}</span>
    </div>
  );
}

function App() {
  const [city, setCity] = useState(() => localStorage.getItem('ranok-city') || 'Одеса');
  const [tab, setTab] = useState<Tab>('Для вас');
  const [search, setSearch] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState<string[]>(() => JSON.parse(localStorage.getItem('ranok-saved') || '[]') as string[]);

  const refresh = async () => {
    setLoading(true);
    setError('');
    try { setArticles(await loadNews(city)); }
    catch (err) { setError(err instanceof Error ? err.message : 'Сталася помилка під час завантаження.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { localStorage.setItem('ranok-city', city); void refresh(); }, [city]);
  useEffect(() => { localStorage.setItem('ranok-saved', JSON.stringify(saved)); }, [saved]);

  const filtered = useMemo(() => {
    let result = showSaved ? articles.filter((article) => saved.includes(article.id)) : articles;
    if (tab === 'Місто') result = result.filter((article) => article.category === 'Місто');
    if (tab === 'Україна') result = result.filter((article) => article.category === 'Україна');
    if (tab === 'Світ') result = result.filter((article) => article.category === 'Світ');
    if (search.trim()) result = result.filter((article) => `${article.title} ${article.summary} ${article.source}`.toLocaleLowerCase('uk').includes(search.toLocaleLowerCase('uk')));
    return result;
  }, [articles, tab, search, showSaved, saved]);
  const featured = filtered[0];
  const rest = filtered.slice(1);
  const toggleSaved = (id: string) => setSaved((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  const dateLabel = new Intl.DateTimeFormat('uk-UA', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#top" aria-label="Ранок, на головну"><span className="brand-mark">р</span><span>ранок<span className="brand-dot">.</span></span></a>
        <div className="side-label">ВАША СТРІЧКА</div>
        <nav className="side-nav" aria-label="Розділи новин">
          <button className={`side-link ${tab === 'Для вас' && !showSaved ? 'active' : ''}`} onClick={() => { setTab('Для вас'); setShowSaved(false); }}><span className="nav-glyph">✳</span> Для вас</button>
          <button className={`side-link ${tab === 'Місто' && !showSaved ? 'active' : ''}`} onClick={() => { setTab('Місто'); setShowSaved(false); }}><Icon name="pin" size={17}/> Моє місто</button>
          <button className={`side-link ${tab === 'Україна' && !showSaved ? 'active' : ''}`} onClick={() => { setTab('Україна'); setShowSaved(false); }}><span className="nav-glyph">◈</span> Україна</button>
          <button className={`side-link ${tab === 'Світ' && !showSaved ? 'active' : ''}`} onClick={() => { setTab('Світ'); setShowSaved(false); }}><span className="nav-glyph">◎</span> Світ</button>
          <button className={`side-link ${showSaved ? 'active' : ''}`} onClick={() => { setShowSaved(true); setTab('Для вас'); }}><Icon name="bookmark" size={17}/> Збережене <span className="saved-count">{saved.length || ''}</span></button>
        </nav>
        <div className="side-rule" />
        <div className="side-label">ВАШЕ МІСТО</div>
        <label className="city-select-wrap"><Icon name="pin" size={16}/><select value={city} onChange={(event) => setCity(event.target.value)} aria-label="Оберіть місто">{cities.map((item) => <option key={item}>{item}</option>)}</select><span className="select-chevron">⌄</span></label>
        <p className="city-note">Новини поруч із вами<br/>та важливе з усього світу.</p>
          <div className="sidebar-bottom"><div className="weather-dot"/><span>Доброго ранку,<br/><strong>{city}.</strong></span><span className="sun-mark">☼</span></div>
      </aside>

      <main className="main-content" id="top">
        <header className="topbar">
          <div className="today-label"><span className="live-dot"/> СЬОГОДНІ <span className="today-date">{dateLabel}</span></div>
          <div className="top-actions">
            {showSearch && <input className="search-input" autoFocus placeholder="Пошук у новинах" value={search} onChange={(event) => setSearch(event.target.value)} />}
            <button className={`icon-button ${showSearch ? 'selected' : ''}`} aria-label="Пошук" onClick={() => { setShowSearch((open) => !open); setSearch(''); }}><Icon name="search"/></button>
            <button className="icon-button refresh-button" aria-label="Оновити новини" onClick={() => void refresh()}><Icon name="refresh"/></button>
          <button className={`mobile-menu ${showMobileMenu ? 'selected' : ''}`} aria-label="Відкрити навігацію" aria-expanded={showMobileMenu} onClick={() => setShowMobileMenu((open) => !open)}><Icon name="menu"/></button>
          </div>
        </header>

      {showMobileMenu && <nav className="mobile-nav" aria-label="Мобільна навігація"><div className="mobile-tabs">{tabs.map((item) => <button className={tab === item && !showSaved ? 'active' : ''} key={item} onClick={() => { setTab(item); setShowSaved(false); setShowMobileMenu(false); }}>{item === 'Місто' ? city : item}</button>)}</div><label className="city-select-wrap"><Icon name="pin" size={16}/><select value={city} onChange={(event) => { setCity(event.target.value); setShowMobileMenu(false); }} aria-label="Оберіть місто">{cities.map((item) => <option key={item}>{item}</option>)}</select><span className="select-chevron">⌄</span></label><button className="mobile-saved" onClick={() => { setShowSaved(true); setShowMobileMenu(false); }}>Збережене · {saved.length}</button></nav>}

        <section className="intro-row">
          <div><p className="eyebrow">НОВИНИ БЛИЖЧЕ</p><h1>{showSaved ? <>Ваші збережені<br/><span>історії.</span></> : <>Доброго ранку,<br/><span>{city}.</span></>}</h1><p className="intro-copy">Найважливіше для вашого дня —<br className="desktop-break"/> з міста, країни та цілого світу.</p></div>
          <div className="intro-decoration" aria-hidden="true"><span className="decor-sun"/><span className="decor-ring ring-a"/><span className="decor-ring ring-b"/><span className="decor-wave"/></div>
        </section>

        <div className="feed-heading"><div className="tabs" role="tablist" aria-label="Фільтр новин">{tabs.map((item) => <button role="tab" aria-selected={tab === item && !showSaved} className={tab === item && !showSaved ? 'tab active' : 'tab'} key={item} onClick={() => { setTab(item); setShowSaved(false); }}>{item === 'Місто' ? city : item}</button>)}</div><span className="updated-label">{loading ? 'Оновлюємо стрічку' : 'ЩО ВІДБУВАЄТЬСЯ'}</span></div>

        {error && <div className="status-panel"><span className="status-icon">!</span><div><strong>Новини не завантажилися</strong><p>{error} Перевірте з’єднання та спробуйте ще раз.</p></div><button onClick={() => void refresh()}>Повторити</button></div>}
        {loading && !articles.length && <div className="loading-grid"><div className="skeleton-feature"/><div className="skeleton-list"><i/><i/><i/></div></div>}
        {!loading && !error && !filtered.length && <div className="empty-state"><span>☼</span><h2>{showSaved ? 'Ще нічого не збережено' : 'Тут поки тихо'}</h2><p>{showSaved ? 'Зберігайте новини кнопкою-закладкою, щоб повернутися до них пізніше.' : 'Спробуйте інше місто або розділ новин.'}</p><button onClick={() => { setSearch(''); setTab('Для вас'); setShowSaved(false); }}>Показати всі новини</button></div>}

        {featured && <section className="news-layout">
          <a className="featured-card" href={featured.url} target="_blank" rel="noreferrer"><ArticleImage article={featured} className="featured-image"/><div className="featured-copy"><div className="article-meta"><span className="meta-category">{featured.category === 'Місто' ? city : featured.category}</span><span className="meta-separator">·</span><span>{timeAgo(featured.publishedAt)}</span></div><h2>{featured.title}</h2><p>{featured.summary}</p><div className="featured-footer"><span>{featured.source}</span><span className="read-link">Читати <Icon name="arrow" size={16}/></span></div></div></a>
          <div className="news-list">{rest.slice(0, 5).map((article) => <article className="news-item" key={article.id}><div className="news-item-main"><div className="article-meta"><span className="meta-category">{article.category === 'Місто' ? city : article.category}</span><span className="meta-separator">·</span><span>{timeAgo(article.publishedAt)}</span></div><a href={article.url} target="_blank" rel="noreferrer" className="news-title">{article.title}</a><span className="news-source">{article.source}</span></div><button className={`save-button ${saved.includes(article.id) ? 'saved' : ''}`} aria-label={saved.includes(article.id) ? 'Видалити зі збереженого' : 'Зберегти новину'} onClick={() => toggleSaved(article.id)}><Icon name="bookmark" size={17}/></button></article>)}</div>
        </section>}

        {rest.length > 5 && <section className="more-section"><div className="section-title"><div><p className="eyebrow">НЕ ПРОПУСТІТЬ</p><h2>Ще важливого</h2></div><span>{rest.length - 5} новин</span></div><div className="more-grid">{rest.slice(5, 8).map((article) => <a className="more-card" href={article.url} target="_blank" rel="noreferrer" key={article.id}><ArticleImage article={article}/><div className="more-card-copy"><div className="article-meta"><span className="meta-category">{article.category === 'Місто' ? city : article.category}</span><span className="meta-separator">·</span>{timeAgo(article.publishedAt)}</div><h3>{article.title}</h3><span className="news-source">{article.source}</span></div></a>)}</div></section>}
        <footer className="footer"><span className="footer-brand">ранок<span className="brand-dot">.</span></span><span>Зібрали важливе, щоб ваш день почався добре.</span><span className="footer-source">Джерела: Українська правда · BBC News Україна · Думська</span></footer>
      </main>
    </div>
  );
}

export default App;

