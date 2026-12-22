import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Check,
  Film,
  Heart,
  List,
  Loader2,
  Pencil,
  Plus,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import StarRating from '../components/StarRating';
import { formatDate, formatRating } from '../lib/format';

export default function ProfilePage() {
  const { user, setUser, loading: authLoading, openAuth } = useAuth();

  const [stats, setStats] = useState(null);
  const [lists, setLists] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [editingBio, setEditingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState('');
  const [savingBio, setSavingBio] = useState(false);

  const [listName, setListName] = useState('');
  const [listDesc, setListDesc] = useState('');
  const [listPublic, setListPublic] = useState(true);
  const [creatingList, setCreatingList] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [statsData, listsData] = await Promise.all([api.getStats(), api.getLists()]);
      setStats(statsData);
      setLists(listsData.lists || []);
      setBioDraft(statsData.user?.bio || user.bio || '');
    } catch (err) {
      setError(err.message || 'Could not load profile.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveBio = async () => {
    setSavingBio(true);
    setError('');
    try {
      const data = await api.updateProfile({ bio: bioDraft });
      setUser(data.user);
      setStats((prev) => (prev ? { ...prev, user: data.user } : prev));
      setEditingBio(false);
    } catch (err) {
      setError(err.message || 'Could not update bio.');
    } finally {
      setSavingBio(false);
    }
  };

  const handleCreateList = async (e) => {
    e.preventDefault();
    if (!listName.trim()) return;
    setCreatingList(true);
    setError('');
    try {
      const data = await api.createList({
        name: listName.trim(),
        vibe_description: listDesc.trim(),
        is_public: listPublic,
      });
      setLists((prev) => [data.list, ...prev]);
      setListName('');
      setListDesc('');
      setListPublic(true);
    } catch (err) {
      setError(err.message || 'Could not create list.');
    } finally {
      setCreatingList(false);
    }
  };

  const handleDeleteList = async (listId) => {
    setError('');
    try {
      await api.deleteList(listId);
      setLists((prev) => prev.filter((l) => l.id !== listId));
    } catch (err) {
      setError(err.message || 'Could not delete list.');
    }
  };

  const handleRemoveFromList = async (listId, mediaId) => {
    setError('');
    try {
      const data = await api.removeFromList(listId, mediaId);
      setLists((prev) => prev.map((l) => (l.id === listId ? data.list : l)));
    } catch (err) {
      setError(err.message || 'Could not remove item.');
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto flex max-w-5xl items-center justify-center gap-2 py-24 text-sm text-[#9c968c]">
        <Loader2 size={18} className="animate-spin text-amber-300" />
        Loading profile...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <div className="rounded-2xl border border-white/10 bg-[#12151a] p-10">
          <User size={28} className="mx-auto text-amber-300" />
          <h1 className="mt-4 font-serif text-4xl text-[#f4f0e8]">Stats &amp; Vibe Lists</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#9c968c]">
            Sign in to view your reading and film distribution, top mood tags, and custom lists.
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

  const distribution = stats?.rating_distribution || [];
  const maxBucket = Math.max(1, ...distribution.map((b) => b.count || 0));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 space-y-8">
      <section className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#161920] via-[#12151a] to-[#0e1014] p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-400/12 font-serif text-3xl uppercase text-amber-200">
              {user.username.slice(0, 1)}
            </div>
            <div className="min-w-0">
              <h1 className="font-serif text-4xl text-[#f4f0e8]">{user.username}</h1>
              <p className="text-xs text-[#8e8980]">
                Member since {formatDate(user.created_at) || 'recently'}
              </p>

              {editingBio ? (
                <div className="mt-3 max-w-md space-y-2">
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={bioDraft}
                    onChange={(e) => setBioDraft(e.target.value)}
                    placeholder="Short bio about your favorite genres or late-night moods..."
                    className="w-full rounded-lg border border-white/12 bg-[#0b0d10] p-2.5 text-sm text-[#edeae4] focus:border-amber-400/60 focus:outline-none resize-none"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={savingBio}
                      onClick={handleSaveBio}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1 text-xs font-semibold text-[#111214] hover:bg-amber-300"
                    >
                      <Check size={12} /> Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBioDraft(user.bio || '');
                        setEditingBio(false);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1 text-xs text-[#9c968c] hover:text-[#edeae4]"
                    >
                      <X size={12} /> Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <p className="text-sm text-[#cfc8bc]">
                    {user.bio || 'No bio added yet.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setEditingBio(true)}
                    className="inline-flex items-center gap-1 text-xs text-[#9c968c] hover:text-amber-200"
                  >
                    <Pencil size={12} /> Edit
                  </button>
                </div>
              )}
            </div>
          </div>

          <Link
            to="/shelf"
            className="shrink-0 rounded-lg border border-white/12 bg-white/6 px-4 py-2 text-xs font-medium text-[#edeae4] hover:border-amber-400/40"
          >
            Open My Shelf
          </Link>
        </div>
      </section>

      {error && (
        <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200">
          {error}
        </p>
      )}

      {loading && !stats ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#9c968c]">
          <Loader2 size={18} className="animate-spin text-amber-300" />
          Crunching stats...
        </div>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Total Logged', value: stats?.total_logged ?? 0, icon: List },
              { label: 'Books', value: stats?.type_counts?.book ?? 0, icon: BookOpen },
              { label: 'Movies', value: stats?.type_counts?.movie ?? 0, icon: Film },
              {
                label: 'Avg Rating',
                value: formatRating(stats?.avg_rating),
                icon: Star,
                accent: true,
              },
              { label: 'Favorites', value: stats?.favorites_count ?? 0, icon: Heart },
              { label: 'Reviews', value: stats?.reviews_count ?? 0, icon: Pencil },
            ].map(({ label, value, icon: Icon, accent }) => (
              <div
                key={label}
                className="rounded-xl border border-white/8 bg-[#12151a] p-4"
              >
                <div className="flex items-center justify-between text-[#8e8980]">
                  <span className="text-[11px] uppercase tracking-wider">{label}</span>
                  <Icon size={14} className={accent ? 'text-amber-300' : ''} />
                </div>
                <p
                  className={`mt-2 font-serif text-3xl tabular-nums ${
                    accent ? 'text-amber-300' : 'text-[#f2eee7]'
                  }`}
                >
                  {value}
                </p>
              </div>
            ))}
          </section>

          <section className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 rounded-2xl border border-white/8 bg-[#12151a] p-6">
              <h2 className="font-serif text-2xl text-[#f2eee7]">Rating Distribution</h2>
              <p className="mt-1 text-xs text-[#8e8980]">0.5 to 5.0 stars across books &amp; films</p>

              <div className="mt-6 flex h-40 items-end gap-2">
                {distribution.map((bucket) => {
                  const pct = bucket.count > 0 ? Math.max(10, Math.round((bucket.count / maxBucket) * 100)) : 3;
                  return (
                    <div key={bucket.rating} className="flex flex-1 flex-col items-center gap-1.5 h-full justify-end">
                      <span className="text-[10px] text-[#a8a298] tabular-nums">
                        {bucket.count > 0 ? bucket.count : ''}
                      </span>
                      <div
                        className={`w-full rounded-t-md transition-all ${
                          bucket.count > 0
                            ? 'bg-amber-400/85 hover:bg-amber-300'
                            : 'bg-white/6'
                        }`}
                        style={{ height: `${pct}%` }}
                        title={`${bucket.rating}★: ${bucket.count}`}
                      />
                      <span className="text-[10px] text-[#7e7971] tabular-nums">
                        {bucket.rating}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 grid grid-cols-3 gap-2 border-t border-white/8 pt-4 text-center text-xs">
                <div>
                  <span className="text-[#8e8980]">Want / Watchlist</span>
                  <p className="mt-0.5 font-semibold text-[#edeae4] tabular-nums">
                    {stats?.status_counts?.want ?? 0}
                  </p>
                </div>
                <div>
                  <span className="text-[#8e8980]">In Progress</span>
                  <p className="mt-0.5 font-semibold text-[#edeae4] tabular-nums">
                    {stats?.status_counts?.in_progress ?? 0}
                  </p>
                </div>
                <div>
                  <span className="text-[#8e8980]">Finished</span>
                  <p className="mt-0.5 font-semibold text-[#edeae4] tabular-nums">
                    {stats?.status_counts?.finished ?? 0}
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="rounded-2xl border border-white/8 bg-[#12151a] p-6">
                <h2 className="font-serif text-2xl text-[#f2eee7]">Top Vibe Signature</h2>
                {stats?.top_vibes?.length ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {stats.top_vibes.map(({ tag, score }) => (
                      <Link
                        key={tag}
                        to={`/?tag=${encodeURIComponent(tag)}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-400/8 px-3 py-1 text-xs text-amber-200 hover:bg-amber-400/18 transition-colors"
                      >
                        <span>#{tag}</span>
                        <span className="text-[10px] text-amber-300/70 tabular-nums">{score}</span>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-[#8e8980]">
                    Log and favorite a few titles to reveal your top vibe tags.
                  </p>
                )}

                {stats?.top_genres?.length > 0 && (
                  <>
                    <h3 className="mt-6 text-xs font-medium uppercase tracking-wider text-[#9c968c]">
                      Frequent Genres
                    </h3>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {stats.top_genres.map(({ genre }) => (
                        <span
                          key={genre}
                          className="rounded-md border border-white/8 bg-white/5 px-2.5 py-1 text-xs text-[#cfc8bc]"
                        >
                          {genre}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </section>

          <section className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-4">
              <h2 className="font-serif text-3xl text-[#f2eee7]">Custom Vibe Lists</h2>

              <form
                onSubmit={handleCreateList}
                className="rounded-2xl border border-white/8 bg-[#12151a] p-4 space-y-3"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={listName}
                    onChange={(e) => setListName(e.target.value)}
                    placeholder="List title (e.g. Rainy 2AM Rotation)"
                    className="rounded-lg border border-white/10 bg-[#0b0d10] px-3 py-2 text-sm text-[#edeae4] placeholder-[#5e5a54] focus:border-amber-400/60 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={listDesc}
                    onChange={(e) => setListDesc(e.target.value)}
                    placeholder="Short mood description (optional)"
                    className="rounded-lg border border-white/10 bg-[#0b0d10] px-3 py-2 text-sm text-[#edeae4] placeholder-[#5e5a54] focus:border-amber-400/60 focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#a8a298]">
                    <input
                      type="checkbox"
                      checked={listPublic}
                      onChange={(e) => setListPublic(e.target.checked)}
                      className="accent-amber-400"
                    />
                    Public list
                  </label>
                  <button
                    type="submit"
                    disabled={creatingList}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-[#111214] hover:bg-amber-300 disabled:opacity-60"
                  >
                    {creatingList ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                    Create List
                  </button>
                </div>
              </form>

              {lists.length === 0 ? (
                <p className="rounded-xl border border-white/8 bg-[#12151a] p-6 text-sm text-[#8e8980]">
                  No custom lists yet. Create one above, then add books and movies from any title page.
                </p>
              ) : (
                <div className="space-y-3">
                  {lists.map((lst) => (
                    <div key={lst.id} className="rounded-2xl border border-white/8 bg-[#12151a] p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-serif text-2xl text-[#f2eee7]">{lst.name}</h3>
                            <span className="rounded-full bg-white/6 px-2 py-0.5 text-[10px] text-[#b8b2a7]">
                              {lst.is_public ? 'Public' : 'Private'}
                            </span>
                          </div>
                          {lst.vibe_description && (
                            <p className="mt-1 text-xs text-[#9c968c]">{lst.vibe_description}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteList(lst.id)}
                          title="Delete list"
                          className="rounded-lg p-1.5 text-[#8e8980] hover:bg-white/6 hover:text-rose-200"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      {lst.items?.length ? (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {lst.items.map((li) => (
                            <div
                              key={li.id}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0b0d10] px-2.5 py-1.5 text-xs text-[#edeae4]"
                            >
                              <Link
                                to={`/media/${li.media_id}`}
                                className="hover:text-amber-200 transition-colors"
                              >
                                {li.media?.title || `Item #${li.media_id}`}
                              </Link>
                              <button
                                type="button"
                                onClick={() => handleRemoveFromList(lst.id, li.media_id)}
                                title="Remove from list"
                                className="text-[#757068] hover:text-rose-300"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-3 text-xs text-[#7e7971]">
                          Empty list — open any book or movie to add it here.
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 space-y-4">
              <h2 className="font-serif text-3xl text-[#f2eee7]">Recent Reviews</h2>
              {stats?.recent_reviews?.length ? (
                <div className="space-y-3">
                  {stats.recent_reviews.map((rev) => (
                    <article
                      key={rev.id}
                      className="rounded-2xl border border-white/8 bg-[#12151a] p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/media/${rev.media_id}`}
                          className="font-serif text-xl text-[#f2eee7] hover:text-amber-200"
                        >
                          {rev.media?.title}
                        </Link>
                        {rev.rating !== null && rev.rating !== undefined && (
                          <StarRating value={rev.rating} readOnly size={13} showValue />
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#7e7971]">
                        {formatDate(rev.updated_at)}
                      </p>
                      <p className="mt-2 line-clamp-2 text-sm text-[#cfc8bc]">
                        {rev.review_text}
                      </p>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-white/8 bg-[#12151a] p-6 text-sm text-[#8e8980]">
                  No reviews written yet.
                </p>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
