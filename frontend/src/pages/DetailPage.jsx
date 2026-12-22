import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Film,
  Heart,
  ListPlus,
  Loader2,
  Save,
  Star,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import StarRating from '../components/StarRating';
import MediaCard from '../components/MediaCard';
import { formatDate, formatRating, posterPalette, statusLabel } from '../lib/format';

export default function DetailPage() {
  const { id } = useParams();
  const { user, openAuth } = useAuth();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [imgError, setImgError] = useState(false);

  const [status, setStatus] = useState('want');
  const [rating, setRating] = useState(null);
  const [reviewText, setReviewText] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  const [userLists, setUserLists] = useState([]);
  const [selectedListId, setSelectedListId] = useState('');
  const [listFeedback, setListFeedback] = useState('');

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    setImgError(false);
    setFeedback('');
    setListFeedback('');
    try {
      const data = await api.getMedia(id);
      setDetail(data);
      const ue = data.item?.user_entry;
      setStatus(ue?.status || 'want');
      setRating(ue?.rating ?? null);
      setReviewText(ue?.review_text || '');
      setIsFavorite(Boolean(ue?.is_favorite));
    } catch (err) {
      setError(err.message || 'Could not load title.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail, user?.id]);

  useEffect(() => {
    if (!user) {
      setUserLists([]);
      return;
    }
    api
      .getLists()
      .then((data) => {
        const lists = data.lists || [];
        setUserLists(lists);
        setSelectedListId(lists[0] ? String(lists[0].id) : '');
      })
      .catch(() => setUserLists([]));
  }, [user?.id]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!user) {
      openAuth('login');
      return;
    }
    setSaving(true);
    setFeedback('');
    try {
      await api.upsertShelf({
        media_id: Number(id),
        status,
        rating,
        review_text: reviewText,
        is_favorite: isFavorite,
      });
      await loadDetail();
      setFeedback('Saved to your shelf.');
    } catch (err) {
      setFeedback(err.message || 'Could not save entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const entryId = detail?.item?.user_entry?.id;
    if (!entryId) return;
    setSaving(true);
    setFeedback('');
    try {
      await api.deleteShelf(entryId);
      await loadDetail();
      setFeedback('Removed from your shelf.');
    } catch (err) {
      setFeedback(err.message || 'Could not remove entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddToList = async () => {
    if (!user) {
      openAuth('login');
      return;
    }
    if (!selectedListId) return;
    setListFeedback('');
    try {
      await api.addToList(Number(selectedListId), Number(id));
      const picked = userLists.find((l) => String(l.id) === selectedListId);
      setListFeedback(`Added to “${picked?.name || 'list'}”.`);
    } catch (err) {
      setListFeedback(err.message || 'Could not add to list.');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto flex max-w-6xl items-center justify-center gap-2.5 px-4 py-24 text-sm text-[#9c968c]">
        <Loader2 size={18} className="animate-spin text-amber-300" />
        Loading title...
      </div>
    );
  }

  if (error || !detail?.item) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-[#9c968c] hover:text-[#edeae4]">
          <ArrowLeft size={14} /> Back to Discover
        </Link>
        <p className="mt-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error || 'Title not found.'}
        </p>
      </div>
    );
  }

  const { item, reviews, same_vibe_other_medium: crossRecs, same_vibe_same_medium: sameRecs } = detail;
  const showImage = Boolean(item.poster_url) && !imgError;
  const otherLabel = item.media_type === 'book' ? 'Films' : 'Books';

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs text-[#9c968c] hover:text-[#edeae4] transition-colors"
      >
        <ArrowLeft size={14} /> Back to Discover
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#12151a] shadow-2xl">
            <div className="aspect-[2/3] w-full">
              {showImage ? (
                <img
                  src={item.poster_url}
                  alt={item.title}
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div
                  className={`flex h-full w-full flex-col justify-between bg-gradient-to-br p-6 ${posterPalette(
                    item.title,
                    item.media_type
                  )}`}
                >
                  <span className="text-[11px] uppercase tracking-[0.18em] text-[#b4aea4]/80">
                    {item.media_type === 'book' ? 'Book Edition' : 'Feature Film'}
                  </span>
                  <div>
                    <p className="font-serif text-3xl leading-tight text-[#f4f0e8]">{item.title}</p>
                    <div className="mt-3 h-px w-10 bg-amber-400/60" />
                    <p className="mt-2.5 text-sm text-[#c4beb3]">{item.creator}</p>
                  </div>
                  <span className="text-xs text-[#8e8980] tabular-nums">{item.release_year || ''}</span>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 text-center">
            <div className="rounded-xl border border-white/8 bg-[#12151a] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[#8e8980]">Avg Rating</p>
              <p className="mt-1 inline-flex items-center gap-1 text-lg font-semibold text-amber-300 tabular-nums">
                <Star size={14} className="fill-amber-400 text-amber-400" />
                {formatRating(item.avg_rating)}
              </p>
            </div>
            <div className="rounded-xl border border-white/8 bg-[#12151a] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[#8e8980]">Logged By</p>
              <p className="mt-1 text-lg font-semibold text-[#f2eee7] tabular-nums">
                {item.entry_count || 0}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-9 space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#a8a298]">
              <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/6 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider text-[#f2eee7]">
                {item.media_type === 'book' ? <BookOpen size={11} /> : <Film size={11} />}
                {item.media_type === 'book' ? 'Book' : 'Movie'}
              </span>
              {item.release_year && <span className="tabular-nums">{item.release_year}</span>}
              {(item.genres || []).map((g) => (
                <span key={g} className="rounded-md bg-white/5 px-2 py-0.5 text-[11px] text-[#c7c1b6]">
                  {g}
                </span>
              ))}
            </div>

            <h1 className="mt-3 font-serif text-4xl leading-tight text-[#f4f0e8] sm:text-5xl">
              {item.title}
            </h1>
            <p className="mt-1 text-base text-[#b8b2a7]">
              {item.media_type === 'book' ? 'Written by ' : 'Directed by '}
              <span className="text-[#edeae4]">{item.creator}</span>
            </p>

            {item.synopsis && (
              <p className="mt-5 max-w-3xl text-sm leading-relaxed text-[#cfc8bc]">
                {item.synopsis}
              </p>
            )}

            {item.vibe_tags?.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {item.vibe_tags.map((tag) => (
                  <Link
                    key={tag}
                    to={`/?tag=${encodeURIComponent(tag)}`}
                    className="rounded-full border border-amber-400/20 bg-amber-400/8 px-3 py-1 text-xs text-amber-200/90 hover:bg-amber-400/18 transition-colors"
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <section className="rounded-2xl border border-white/10 bg-[#12151a] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-2xl text-[#f2eee7]">Your Log &amp; Review</h2>
              {item.user_entry && (
                <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-0.5 text-[11px] text-emerald-200">
                  On your shelf · {statusLabel(item.user_entry.status, item.media_type)}
                </span>
              )}
            </div>

            {!user ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/8 bg-[#0b0d10] p-4">
                <p className="text-sm text-[#b8b2a7]">
                  Sign in to track status, give a half-star rating, and write a review.
                </p>
                <button
                  type="button"
                  onClick={() => openAuth('login')}
                  className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-[#111214] hover:bg-amber-300 transition-colors"
                >
                  Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleSave} className="mt-4 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  {['want', 'in_progress', 'finished'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatus(st)}
                      className={`rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        status === st
                          ? 'border-amber-400/60 bg-amber-400 text-[#111214]'
                          : 'border-white/10 bg-[#0b0d10] text-[#b8b2a7] hover:text-[#edeae4]'
                      }`}
                    >
                      {statusLabel(st, item.media_type)}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => setIsFavorite((prev) => !prev)}
                    className={`ml-auto inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      isFavorite
                        ? 'border-rose-400/50 bg-rose-400/15 text-rose-200'
                        : 'border-white/10 bg-[#0b0d10] text-[#9c968c] hover:text-[#edeae4]'
                    }`}
                  >
                    <Heart size={13} className={isFavorite ? 'fill-rose-400 text-rose-400' : ''} />
                    {isFavorite ? 'Favorited' : 'Favorite'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs text-[#9c968c]">Rating</span>
                  <StarRating value={rating} onChange={setRating} size={22} showValue />
                </div>

                <textarea
                  rows={4}
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Write what stayed with you — pacing, atmosphere, favorite lines or scenes..."
                  className="w-full rounded-xl border border-white/10 bg-[#0b0d10] p-3.5 text-sm text-[#edeae4] placeholder-[#5e5a54] focus:border-amber-400/60 focus:outline-none resize-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-[#111214] hover:bg-amber-300 disabled:opacity-60 transition-colors"
                    >
                      {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                      Save to Shelf
                    </button>

                    {item.user_entry && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleDelete}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0b0d10] px-3 py-2 text-xs text-[#b8b2a7] hover:border-rose-400/40 hover:text-rose-200 transition-colors"
                      >
                        <Trash2 size={13} />
                        Remove
                      </button>
                    )}

                    {feedback && <span className="text-xs text-amber-200/90">{feedback}</span>}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {userLists.length > 0 ? (
                      <>
                        <select
                          value={selectedListId}
                          onChange={(e) => setSelectedListId(e.target.value)}
                          className="rounded-lg border border-white/10 bg-[#0b0d10] px-2.5 py-1.5 text-xs text-[#cfc8bc] focus:outline-none"
                        >
                          {userLists.map((lst) => (
                            <option key={lst.id} value={String(lst.id)}>
                              {lst.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={handleAddToList}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/6 px-2.5 py-1.5 text-xs text-[#edeae4] hover:bg-white/12 transition-colors"
                        >
                          <ListPlus size={13} /> Add to List
                        </button>
                      </>
                    ) : (
                      <Link
                        to="/profile"
                        className="text-xs text-[#9c968c] underline decoration-white/20 hover:text-[#edeae4]"
                      >
                        Create a custom list in Profile
                      </Link>
                    )}
                    {listFeedback && <span className="text-xs text-emerald-200">{listFeedback}</span>}
                  </div>
                </div>
              </form>
            )}
          </section>

          <section>
            <h2 className="font-serif text-2xl text-[#f2eee7]">
              Reviews <span className="text-base text-[#8e8980]">({reviews?.length || 0})</span>
            </h2>
            {!reviews || reviews.length === 0 ? (
              <p className="mt-3 rounded-xl border border-white/8 bg-[#12151a] p-5 text-sm text-[#8e8980]">
                No reviews yet. Leave the first take above.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {reviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="rounded-xl border border-white/8 bg-[#12151a] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="text-sm font-medium text-[#f2eee7]">{rev.username}</span>
                        {rev.rating !== null && rev.rating !== undefined && (
                          <StarRating value={rev.rating} readOnly size={13} showValue />
                        )}
                      </div>
                      <span className="text-[11px] text-[#7e7971]">
                        {statusLabel(rev.status, item.media_type)} · {formatDate(rev.updated_at)}
                      </span>
                    </div>
                    <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-[#cfc8bc]">
                      {rev.review_text}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {crossRecs?.length > 0 && (
        <section className="mt-14">
          <h2 className="font-serif text-3xl text-[#f2eee7]">
            Same Vibe, Other Medium <span className="text-amber-300">({otherLabel})</span>
          </h2>
          <p className="mt-1 text-xs text-[#9c968c]">
            Cross-medium recommendations matched from {item.title}&rsquo;s tone, tags, and reviews.
          </p>
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {crossRecs.map((rec) => (
              <MediaCard
                key={rec.id}
                item={rec}
                matchScore={rec.match_score}
                whyItFits={rec.why_it_fits}
                matchedTags={rec.matched_tags}
              />
            ))}
          </div>
        </section>
      )}

      {sameRecs?.length > 0 && (
        <section className="mt-12">
          <h2 className="font-serif text-2xl text-[#f2eee7]">More Like This</h2>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {sameRecs.map((rec) => (
              <MediaCard
                key={rec.id}
                item={rec}
                matchScore={rec.match_score}
                whyItFits={rec.why_it_fits}
                matchedTags={rec.matched_tags}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
