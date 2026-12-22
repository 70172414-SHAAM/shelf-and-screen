import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, Film, Loader2, Plus, Search, Sparkles, X } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import MediaCard from '../components/MediaCard';
import AddCustomMediaModal from '../components/AddCustomMediaModal';
import { posterPalette } from '../lib/format';

function ExternalResultRow({ item, importing, onImport, onOpen }) {
  const [imgError, setImgError] = useState(false);
  const showImage = Boolean(item.poster_url) && !imgError;

  return (
    <div className="flex gap-3.5 rounded-xl border border-white/8 bg-[#12151a] p-3 transition-colors hover:border-white/15">
      <div className="h-24 w-16 shrink-0 overflow-hidden rounded-md bg-[#0b0d10]">
        {showImage ? (
          <img
            src={item.poster_url}
            alt={item.title}
            loading="lazy"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div
            className={`flex h-full w-full items-center justify-center bg-gradient-to-br text-[#bdb7ac] ${posterPalette(
              item.title,
              item.media_type
            )}`}
          >
            {item.media_type === 'book' ? <BookOpen size={18} /> : <Film size={18} />}
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-white/8 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-[#cfc8bc]">
              {item.media_type === 'book' ? 'Book' : 'Movie'}
            </span>
            <span className="text-[11px] text-[#7e7971]">
              {item.external_source === 'openlibrary' ? 'Open Library' : 'TMDB'}
            </span>
          </div>
          <h4 className="mt-1 truncate font-serif text-lg leading-tight text-[#f2eee7]">
            {item.title}
          </h4>
          <p className="truncate text-xs text-[#9c968c]">
            {item.creator}
            {item.release_year ? ` · ${item.release_year}` : ''}
          </p>
        </div>

        <div className="mt-2 flex items-center gap-2">
          {item.local_media_id ? (
            <button
              type="button"
              onClick={() => onOpen(item.local_media_id)}
              className="rounded-md border border-amber-400/35 bg-amber-400/12 px-2.5 py-1 text-xs font-medium text-amber-200 hover:bg-amber-400/20 transition-colors"
            >
              Open in Catalog
            </button>
          ) : (
            <button
              type="button"
              disabled={importing}
              onClick={() => onImport(item)}
              className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-2.5 py-1 text-xs font-semibold text-[#111214] hover:bg-amber-300 disabled:opacity-60 transition-colors"
            >
              {importing ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
              Add to Catalog
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function DiscoverPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, openAuth } = useAuth();

  const [vibePrompt, setVibePrompt] = useState('');
  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const [activeQuery, setActiveQuery] = useState(searchParams.get('q') || '');
  const [mediaType, setMediaType] = useState(searchParams.get('type') || 'all');
  const [activeTag, setActiveTag] = useState(searchParams.get('tag') || '');
  const [sort, setSort] = useState('title');

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [popularTags, setPopularTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [extResults, setExtResults] = useState([]);
  const [extWarnings, setExtWarnings] = useState([]);
  const [extLoading, setExtLoading] = useState(false);
  const [extSearchedQuery, setExtSearchedQuery] = useState('');
  const [importingKey, setImportingKey] = useState('');
  const [customModalOpen, setCustomModalOpen] = useState(false);

  useEffect(() => {
    const tagFromUrl = searchParams.get('tag') || '';
    setActiveTag(tagFromUrl);
  }, [searchParams]);

  useEffect(() => {
    api
      .tags()
      .then((data) => setPopularTags((data.vibe_tags || []).slice(0, 12)))
      .catch(() => setPopularTags([]));
  }, []);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.listMedia({
        type: mediaType,
        q: activeQuery,
        tag: activeTag,
        sort,
        limit: 80,
      });
      setItems(data.items || []);
      setTotal(data.total || 0);
    } catch (err) {
      setError(err.message || 'Failed to load catalog.');
    } finally {
      setLoading(false);
    }
  }, [mediaType, activeQuery, activeTag, sort]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog, user?.id]);

  const handleVibeJump = (e) => {
    e.preventDefault();
    const cleaned = vibePrompt.trim();
    navigate(cleaned ? `/vibe?q=${encodeURIComponent(cleaned)}` : '/vibe');
  };

  const handleCatalogSearch = (e) => {
    e.preventDefault();
    setActiveQuery(searchInput.trim());
  };

  const handleExternalSearch = async () => {
    const cleaned = searchInput.trim();
    if (cleaned.length < 2) return;
    setActiveQuery(cleaned);
    setExtLoading(true);
    setExtWarnings([]);
    setExtSearchedQuery(cleaned);
    try {
      const data = await api.searchExternal(cleaned, mediaType);
      setExtResults(data.results || []);
      setExtWarnings(data.warnings || []);
    } catch (err) {
      setExtResults([]);
      setExtWarnings([err.message || 'Live search failed.']);
    } finally {
      setExtLoading(false);
    }
  };

  const handleImport = async (result) => {
    const key = `${result.media_type}:${result.external_source}:${result.external_id}`;
    setImportingKey(key);
    try {
      const data = await api.importMedia(result);
      navigate(`/media/${data.item.id}`);
    } catch (err) {
      setExtWarnings([err.message || 'Could not import title.']);
    } finally {
      setImportingKey('');
    }
  };

  const toggleTag = (tag) => {
    const next = activeTag === tag ? '' : tag;
    setActiveTag(next);
    const params = new URLSearchParams(searchParams);
    if (next) {
      params.set('tag', next);
    } else {
      params.delete('tag');
    }
    setSearchParams(params);
  };

  const clearFilters = () => {
    setSearchInput('');
    setActiveQuery('');
    setMediaType('all');
    setActiveTag('');
    setExtResults([]);
    setExtWarnings([]);
    setExtSearchedQuery('');
    setSearchParams({});
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <section className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#161920] via-[#111419] to-[#0d0f13] p-6 sm:p-10">
        <div className="max-w-3xl">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-amber-200">
            <Sparkles size={12} /> Cross-Medium Discovery
          </p>
          <h1 className="mt-4 font-serif text-4xl leading-[1.05] text-[#f4f0e8] sm:text-6xl">
            Books and films, indexed by <span className="italic text-amber-300">mood</span>.
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#a8a298]">
            Log every read and watch, write honest reviews, and jump straight from a film to the
            novel that shares its exact emotional pulse.
          </p>

          <form onSubmit={handleVibeJump} className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              value={vibePrompt}
              onChange={(e) => setVibePrompt(e.target.value)}
              placeholder="Try: 2am rainy window, bleak psychological spiral, unreliable narrator..."
              className="flex-1 rounded-xl border border-white/12 bg-[#0b0d10]/90 px-4 py-3 text-sm text-[#f2eee7] placeholder-[#67625b] focus:border-amber-400/60 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-semibold text-[#111214] hover:bg-amber-300 transition-colors"
            >
              <Sparkles size={15} />
              Match My Vibe
            </button>
          </form>
        </div>
      </section>

      <section className="mt-8 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <form onSubmit={handleCatalogSearch} className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1 max-w-md">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#757068]"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search title, author, director, or vibe..."
                className="w-full rounded-lg border border-white/10 bg-[#12151a] py-2 pl-9 pr-3 text-sm text-[#edeae4] placeholder-[#656058] focus:border-amber-400/50 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg border border-white/12 bg-white/6 px-3.5 py-2 text-xs font-medium text-[#edeae4] hover:bg-white/10 transition-colors"
            >
              Filter
            </button>
            <button
              type="button"
              disabled={searchInput.trim().length < 2 || extLoading}
              onClick={handleExternalSearch}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3.5 py-2 text-xs font-medium text-amber-200 hover:bg-amber-400/18 disabled:opacity-40 transition-colors"
            >
              {extLoading ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />}
              Search Open Library &amp; TMDB
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-white/10 bg-[#12151a] p-0.5">
              {[
                ['all', 'All'],
                ['book', 'Books'],
                ['movie', 'Movies'],
              ].map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setMediaType(val)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    mediaType === val
                      ? 'bg-amber-400 text-[#111214]'
                      : 'text-[#9c968c] hover:text-[#edeae4]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="rounded-lg border border-white/10 bg-[#12151a] px-2.5 py-1.5 text-xs text-[#cfc8bc] focus:border-amber-400/50 focus:outline-none"
            >
              <option value="title">A–Z</option>
              <option value="year_desc">Newest first</option>
              <option value="year_asc">Oldest first</option>
              <option value="rating">Highest rated</option>
              <option value="recent">Recently added</option>
            </select>

            <button
              type="button"
              onClick={() => (user ? setCustomModalOpen(true) : openAuth('login'))}
              className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#edeae4] hover:border-amber-400/40 transition-colors"
            >
              <Plus size={13} />
              Custom Title
            </button>
          </div>
        </div>

        {popularTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {popularTags.map(({ tag }) => (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                className={`rounded-full px-3 py-1 text-xs transition-colors border ${
                  activeTag === tag
                    ? 'border-amber-400/60 bg-amber-400/18 text-amber-200'
                    : 'border-white/8 bg-[#12151a] text-[#9c968c] hover:border-white/20 hover:text-[#edeae4]'
                }`}
              >
                {tag}
              </button>
            ))}
            {(activeQuery || activeTag || mediaType !== 'all') && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs text-[#9c968c] hover:text-[#edeae4]"
              >
                <X size={12} /> Clear
              </button>
            )}
          </div>
        )}
      </section>

      {(extSearchedQuery || extResults.length > 0 || extWarnings.length > 0) && (
        <section className="mt-8 rounded-2xl border border-white/8 bg-[#0e1116] p-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-serif text-2xl text-[#f2eee7]">
              Live Results for &ldquo;{extSearchedQuery}&rdquo;
            </h2>
            <button
              type="button"
              onClick={() => {
                setExtResults([]);
                setExtWarnings([]);
                setExtSearchedQuery('');
              }}
              className="text-xs text-[#8e8980] hover:text-[#edeae4]"
            >
              Dismiss
            </button>
          </div>

          {extWarnings.map((msg) => (
            <p
              key={msg}
              className="mt-2 rounded-lg border border-amber-400/20 bg-amber-400/8 px-3 py-2 text-xs text-amber-200/90"
            >
              {msg}
            </p>
          ))}

          {extLoading ? (
            <div className="flex items-center gap-2 py-8 text-sm text-[#9c968c]">
              <Loader2 size={16} className="animate-spin text-amber-300" />
              Searching external catalogs...
            </div>
          ) : extResults.length > 0 ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {extResults.map((row) => {
                const key = `${row.media_type}:${row.external_source}:${row.external_id}`;
                return (
                  <ExternalResultRow
                    key={key}
                    item={row}
                    importing={importingKey === key}
                    onImport={handleImport}
                    onOpen={(id) => navigate(`/media/${id}`)}
                  />
                );
              })}
            </div>
          ) : (
            <p className="mt-3 text-xs text-[#8e8980]">No live matches returned for this query.</p>
          )}
        </section>
      )}

      <section className="mt-10">
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 className="font-serif text-3xl text-[#f2eee7]">
            {activeTag ? `Tagged “${activeTag}”` : activeQuery ? `Catalog matches` : 'The Catalog'}
          </h2>
          <span className="text-xs text-[#8e8980] tabular-nums">{total} titles</span>
        </div>

        {error && (
          <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
            {error}
          </p>
        )}

        {loading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className="aspect-[2/3] animate-pulse rounded-xl border border-white/6 bg-[#12151a]"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-white/8 bg-[#12151a] p-10 text-center">
            <p className="font-serif text-2xl text-[#e2ddd4]">Nothing in the local shelf matches yet.</p>
            <p className="mt-2 text-xs text-[#9c968c]">
              Try searching Open Library &amp; TMDB above or add it directly as a custom title.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {items.map((item) => (
              <MediaCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>

      <AddCustomMediaModal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        onCreated={(created) => {
          setCustomModalOpen(false);
          navigate(`/media/${created.id}`);
        }}
      />
    </div>
  );
}
