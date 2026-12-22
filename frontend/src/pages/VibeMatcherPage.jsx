import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Loader2, Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import MediaCard from '../components/MediaCard';

const MOOD_PRESETS = [
  '2am rainy window, bleak psychological spiral, unreliable narrator',
  'rainy neon melancholy, quiet night walk, soft loneliness',
  'slow-burn heartbreak, yearning, bittersweet memory',
  'mind-bending puzzle, obsessive rivalry, dark twist',
  'late-night cozy, whimsical comfort watch, warm nostalgia',
  'dark academia, autumn mystery, moral decay',
];

export default function VibeMatcherPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();

  const initialQ = searchParams.get('q') || '';
  const [query, setQuery] = useState(initialQ);
  const [mediaType, setMediaType] = useState('all');
  const [excludeFinished, setExcludeFinished] = useState(false);
  const [limit, setLimit] = useState(8);

  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runMatch = useCallback(
    async (text, opts = {}) => {
      const cleaned = (text ?? query).trim();
      if (cleaned.length < 2) {
        setError('Describe a mood or vibe (at least 2 characters).');
        return;
      }
      setLoading(true);
      setError('');
      try {
        const data = await api.matchVibe({
          query: cleaned,
          media_type: opts.mediaType ?? mediaType,
          exclude_finished: user ? (opts.excludeFinished ?? excludeFinished) : false,
          limit: opts.limit ?? limit,
          use_ai: true,
        });
        setPayload(data);
      } catch (err) {
        setError(err.message || 'Vibe search failed.');
      } finally {
        setLoading(false);
      }
    },
    [query, mediaType, excludeFinished, limit, user]
  );

  useEffect(() => {
    if (initialQ.trim().length >= 2) {
      runMatch(initialQ);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (cleaned.length >= 2) {
      setSearchParams({ q: cleaned });
    }
    runMatch(cleaned);
  };

  const applyPreset = (preset) => {
    setQuery(preset);
    setSearchParams({ q: preset });
    runMatch(preset);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <section className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#181620] via-[#111318] to-[#0c0e12] p-6 sm:p-10">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-amber-200">
          <Sparkles size={12} /> Vibe Matcher
        </p>
        <h1 className="mt-4 font-serif text-4xl leading-tight text-[#f4f0e8] sm:text-5xl">
          Describe the feeling. Get books &amp; films back.
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#a8a298]">
          Write a scene, a time of night, or an emotional tone. The matcher compares synopses,
          curated vibe tags, and community reviews across both mediums.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <textarea
            rows={3}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. Empty train station at midnight, bittersweet nostalgia, characters quietly letting go..."
            className="w-full rounded-xl border border-white/12 bg-[#0b0d10]/90 p-4 text-sm text-[#f2eee7] placeholder-[#67625b] focus:border-amber-400/60 focus:outline-none resize-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded-lg border border-white/10 bg-[#0b0d10] p-0.5">
                {[
                  ['all', 'Both'],
                  ['book', 'Books'],
                  ['movie', 'Movies'],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setMediaType(val);
                      if (query.trim().length >= 2 && payload) {
                        runMatch(query, { mediaType: val });
                      }
                    }}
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
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="rounded-lg border border-white/10 bg-[#0b0d10] px-2.5 py-1.5 text-xs text-[#cfc8bc] focus:border-amber-400/50 focus:outline-none"
              >
                <option value={8}>Top 8</option>
                <option value={12}>Top 12</option>
                <option value={16}>Top 16</option>
              </select>

              {user && (
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#b8b2a7]">
                  <input
                    type="checkbox"
                    checked={excludeFinished}
                    onChange={(e) => setExcludeFinished(e.target.checked)}
                    className="rounded border-white/20 bg-[#0b0d10] accent-amber-400"
                  />
                  Hide finished
                </label>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-semibold text-[#111214] hover:bg-amber-300 disabled:opacity-60 transition-colors"
            >
              {loading ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
              Find Matches
            </button>
          </div>
        </form>

        <div className="mt-5 flex flex-wrap gap-2">
          {MOOD_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => applyPreset(preset)}
              className="rounded-full border border-white/10 bg-white/4 px-3 py-1 text-xs text-[#c7c1b6] hover:border-amber-400/40 hover:text-amber-100 transition-colors"
            >
              {preset}
            </button>
          ))}
        </div>
      </section>

      {error && (
        <p className="mt-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </p>
      )}

      {loading && (
        <div className="mt-10 flex items-center justify-center gap-2.5 py-16 text-sm text-[#a8a298]">
          <Loader2 size={18} className="animate-spin text-amber-300" />
          Reading the room and scoring matches...
        </div>
      )}

      {!loading && payload && (
        <section className="mt-10">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-serif text-3xl text-[#f2eee7]">Matched Picks</h2>
              {payload.vibe_summary && (
                <p className="mt-1 text-sm italic text-amber-200/85">{payload.vibe_summary}</p>
              )}
            </div>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-[#b8b2a7]">
              {payload.ai_powered ? 'AI-enhanced + TF-IDF' : 'TF-IDF Vibe Engine'}
            </span>
          </div>

          {payload.expanded_keywords?.length > 0 && (
            <div className="mb-5 flex flex-wrap gap-1.5">
              {payload.expanded_keywords.map((kw) => (
                <span
                  key={kw}
                  className="rounded-md border border-amber-400/20 bg-amber-400/8 px-2 py-0.5 text-[11px] text-amber-200/90"
                >
                  {kw}
                </span>
              ))}
            </div>
          )}

          {payload.results.length === 0 ? (
            <div className="rounded-2xl border border-white/8 bg-[#12151a] p-10 text-center">
              <p className="font-serif text-2xl text-[#e2ddd4]">No strong matches for that prompt yet.</p>
              <p className="mt-1 text-xs text-[#9c968c]">
                Try adding mood keywords like &ldquo;bleak&rdquo;, &ldquo;cozy&rdquo;, &ldquo;neon&rdquo;, or &ldquo;heartbreak&rdquo;.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {payload.results.map((item) => (
                <MediaCard
                  key={item.id}
                  item={item}
                  matchScore={item.match_score}
                  whyItFits={item.why_it_fits}
                  matchedTags={item.matched_tags}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
