import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Compass,
  Film,
  Heart,
  Library,
  Loader2,
  Pencil,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import StarRating from '../components/StarRating';
import { formatDate, posterPalette, statusLabel } from '../lib/format';

function ShelfRow({ entry, onUpdate, onDelete }) {
  const media = entry.media;
  const [imgError, setImgError] = useState(false);
  const [editingReview, setEditingReview] = useState(false);
  const [draftReview, setDraftReview] = useState(entry.review_text || '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDraftReview(entry.review_text || '');
  }, [entry.review_text]);

  if (!media) return null;
  const showImage = Boolean(media.poster_url) && !imgError;

  const patch = async (payload) => {
    setBusy(true);
    try {
      await onUpdate(entry.id, payload);
    } finally {
      setBusy(false);
    }
  };

  const saveReview = async () => {
    await patch({ review_text: draftReview });
    setEditingReview(false);
  };

  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-white/8 bg-[#12151a] p-4 sm:flex-row">
      <Link
        to={`/media/${media.id}`}
        className="h-32 w-[86px] shrink-0 overflow-hidden rounded-lg border border-white/8 bg-[#0b0d10]"
      >
        {showImage ? (
          <img
            src={media.poster_url}
            alt={media.title}
            loading="lazy"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div
            className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br p-2 text-center ${posterPalette(
              media.title,
              media.media_type
            )}`}
          >
            {media.media_type === 'book' ? (
              <BookOpen size={18} className="text-[#c7c1b6]" />
            ) : (
              <Film size={18} className="text-[#c7c1b6]" />
            )}
          </div>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-wider text-[#9c968c]">
              <span className="inline-flex items-center gap-1 rounded bg-white/6 px-1.5 py-0.5 text-[#ded9d0]">
                {media.media_type === 'book' ? <BookOpen size={10} /> : <Film size={10} />}
                {media.media_type === 'book' ? 'Book' : 'Movie'}
              </span>
              {media.release_year && <span className="tabular-nums">{media.release_year}</span>}
              <span>Updated {formatDate(entry.updated_at)}</span>
            </div>
            <Link
              to={`/media/${media.id}`}
              className="mt-1 block truncate font-serif text-2xl text-[#f2eee7] hover:text-amber-200 transition-colors"
            >
              {media.title}
            </Link>
            <p className="text-xs text-[#9c968c]">{media.creator}</p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => patch({ is_favorite: !entry.is_favorite })}
              title={entry.is_favorite ? 'Remove favorite' : 'Mark favorite'}
              className={`rounded-lg border p-2 transition-colors ${
                entry.is_favorite
                  ? 'border-rose-400/45 bg-rose-400/15 text-rose-300'
                  : 'border-white/10 bg-[#0b0d10] text-[#8e8980] hover:text-[#edeae4]'
              }`}
            >
              <Heart size={14} className={entry.is_favorite ? 'fill-rose-400 text-rose-400' : ''} />
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onDelete(entry.id)}
              title="Remove from shelf"
              className="rounded-lg border border-white/10 bg-[#0b0d10] p-2 text-[#8e8980] hover:border-rose-400/40 hover:text-rose-200 transition-colors"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <select
            value={entry.status}
            disabled={busy}
            onChange={(e) => patch({ status: e.target.value })}
            className="rounded-lg border border-white/10 bg-[#0b0d10] px-2.5 py-1.5 text-xs text-[#edeae4] focus:border-amber-400/50 focus:outline-none"
          >
            <option value="want">{statusLabel('want', media.media_type)}</option>
            <option value="in_progress">{statusLabel('in_progress', media.media_type)}</option>
            <option value="finished">{statusLabel('finished', media.media_type)}</option>
          </select>

          <div className="flex items-center gap-2">
            <StarRating
              value={entry.rating}
              onChange={(val) => patch({ rating: val })}
              size={16}
              showValue
            />
          </div>

          {busy && <Loader2 size={13} className="animate-spin text-amber-300" />}
        </div>

        {editingReview ? (
          <div className="space-y-2">
            <textarea
              rows={3}
              value={draftReview}
              onChange={(e) => setDraftReview(e.target.value)}
              placeholder="Write your thoughts..."
              className="w-full rounded-lg border border-white/12 bg-[#0b0d10] p-3 text-sm text-[#edeae4] placeholder-[#5e5a54] focus:border-amber-400/60 focus:outline-none resize-none"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={saveReview}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-[#111214] hover:bg-amber-300 disabled:opacity-60 transition-colors"
              >
                <Save size={12} /> Save Review
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftReview(entry.review_text || '');
                  setEditingReview(false);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-[#9c968c] hover:text-[#edeae4]"
              >
                <X size={12} /> Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {entry.review_text ? (
              <p className="whitespace-pre-line rounded-lg bg-[#0b0d10]/70 px-3 py-2 text-sm leading-relaxed text-[#cfc8bc] border border-white/6">
                {entry.review_text}
              </p>
            ) : null}
            <div>
              <button
                type="button"
                onClick={() => setEditingReview(true)}
                className="inline-flex items-center gap-1 text-xs text-[#9c968c] hover:text-amber-200 transition-colors"
              >
                <Pencil size={12} />
                {entry.review_text ? 'Edit review' : 'Add a review'}
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

export default function MyShelfPage() {
  const { user, loading: authLoading, openAuth } = useAuth();

  const [mediaType, setMediaType] = useState('all');
  const [status, setStatus] = useState('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sort, setSort] = useState('updated');

  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadShelf = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const data = await api.getShelf({
        type: mediaType,
        status,
        favorites: favoritesOnly ? '1' : '',
        sort,
      });
      setEntries(data.entries || []);
    } catch (err) {
      setError(err.message || 'Could not load your shelf.');
    } finally {
      setLoading(false);
    }
  }, [user, mediaType, status, favoritesOnly, sort]);

  useEffect(() => {
    loadShelf();
  }, [loadShelf]);

  const handleUpdate = async (entryId, payload) => {
    setError('');
    try {
      const data = await api.updateShelf(entryId, payload);
      const updated = data.entry;
      setEntries((prev) =>
        prev
          .map((e) => (e.id === entryId ? updated : e))
          .filter((e) => {
            if (status !== 'all' && e.status !== status) return false;
            if (favoritesOnly && !e.is_favorite) return false;
            return true;
          })
      );
    } catch (err) {
      setError(err.message || 'Update failed.');
    }
  };

  const handleDelete = async (entryId) => {
    setError('');
    try {
      await api.deleteShelf(entryId);
      setEntries((prev) => prev.filter((e) => e.id !== entryId));
    } catch (err) {
      setError(err.message || 'Could not remove item.');
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto flex max-w-5xl items-center justify-center gap-2 py-24 text-sm text-[#9c968c]">
        <Loader2 size={18} className="animate-spin text-amber-300" />
        Loading shelf...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <div className="rounded-2xl border border-white/10 bg-[#12151a] p-10">
          <Library size={28} className="mx-auto text-amber-300" />
          <h1 className="mt-4 font-serif text-4xl text-[#f4f0e8]">Your Personal Shelf</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#9c968c]">
            Sign in to track books you&rsquo;re reading, movies on your watchlist, half-star ratings,
            and reviews in one place.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-semibold text-[#111214] hover:bg-amber-300 transition-colors"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => openAuth('register')}
              className="rounded-xl border border-white/12 bg-white/6 px-5 py-2.5 text-sm font-medium text-[#edeae4] hover:bg-white/10 transition-colors"
            >
              Create Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl text-[#f4f0e8] sm:text-5xl">My Shelf</h1>
          <p className="mt-1 text-sm text-[#9c968c] tabular-nums">
            {entries.length} {entries.length === 1 ? 'title' : 'titles'} showing
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#12151a] px-3 py-2 text-xs text-[#cfc8bc] hover:border-amber-400/40 hover:text-[#edeae4]"
          >
            <Compass size={13} /> Discover
          </Link>
          <Link
            to="/vibe"
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs font-medium text-amber-200 hover:bg-amber-400/18"
          >
            <Sparkles size={13} /> Vibe Matcher
          </Link>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2.5 rounded-2xl border border-white/8 bg-[#0e1116] p-3">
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
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-white/10 bg-[#12151a] px-2.5 py-1.5 text-xs text-[#cfc8bc] focus:border-amber-400/50 focus:outline-none"
        >
          <option value="all">All statuses</option>
          <option value="want">Want / Watchlist</option>
          <option value="in_progress">Reading / Watching</option>
          <option value="finished">Read / Watched</option>
        </select>

        <button
          type="button"
          onClick={() => setFavoritesOnly((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
            favoritesOnly
              ? 'border-rose-400/50 bg-rose-400/15 text-rose-200'
              : 'border-white/10 bg-[#12151a] text-[#9c968c] hover:text-[#edeae4]'
          }`}
        >
          <Heart size={13} className={favoritesOnly ? 'fill-rose-400 text-rose-400' : ''} />
          Favorites
        </button>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="ml-auto rounded-lg border border-white/10 bg-[#12151a] px-2.5 py-1.5 text-xs text-[#cfc8bc] focus:border-amber-400/50 focus:outline-none"
        >
          <option value="updated">Recently updated</option>
          <option value="rating_desc">Highest rated</option>
          <option value="rating_asc">Lowest rated</option>
          <option value="title">Title A–Z</option>
        </select>
      </div>

      {error && (
        <p className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200">
          {error}
        </p>
      )}

      <div className="mt-6 space-y-3.5">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#9c968c]">
            <Loader2 size={16} className="animate-spin text-amber-300" />
            Syncing shelf...
          </div>
        ) : entries.length === 0 ? (
          <div className="rounded-2xl border border-white/8 bg-[#12151a] p-12 text-center">
            <p className="font-serif text-2xl text-[#e2ddd4]">Nothing on this filter yet.</p>
            <p className="mt-2 text-xs text-[#9c968c]">
              Browse Discover or run a vibe prompt to start logging books and films.
            </p>
            <Link
              to="/"
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-[#111214] hover:bg-amber-300"
            >
              Explore Catalog
            </Link>
          </div>
        ) : (
          entries.map((entry) => (
            <ShelfRow
              key={entry.id}
              entry={entry}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
            />
          ))
        )}
      </div>
    </div>
  );
}
