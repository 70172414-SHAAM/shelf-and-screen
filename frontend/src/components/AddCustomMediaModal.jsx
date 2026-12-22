import { useState } from 'react';
import { Loader2, Plus, X } from 'lucide-react';
import { api } from '../lib/api';

export default function AddCustomMediaModal({ open, onClose, onCreated }) {
  const [mediaType, setMediaType] = useState('movie');
  const [title, setTitle] = useState('');
  const [creator, setCreator] = useState('');
  const [releaseYear, setReleaseYear] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [genresText, setGenresText] = useState('');
  const [vibesText, setVibesText] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const genres = genresText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const vibe_tags = vibesText
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);

      const data = await api.createCustomMedia({
        media_type: mediaType,
        title: title.trim(),
        creator: creator.trim() || 'Unknown',
        release_year: releaseYear ? Number(releaseYear) : null,
        synopsis: synopsis.trim(),
        genres,
        vibe_tags,
      });
      setTitle('');
      setCreator('');
      setReleaseYear('');
      setSynopsis('');
      setGenresText('');
      setVibesText('');
      onCreated(data.item);
    } catch (err) {
      setError(err.message || 'Could not add title.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-white/12 bg-[#13161c] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-3xl text-[#f2eee7]">Add a Custom Title</h2>
            <p className="mt-1 text-xs text-[#9c968c]">
              Drop any book or movie into the catalog and tag its vibe right away.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#8e8980] hover:bg-white/8 hover:text-[#edeae4]"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div className="grid grid-cols-2 rounded-lg bg-[#0b0d10] p-1 border border-white/8">
            <button
              type="button"
              onClick={() => setMediaType('book')}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                mediaType === 'book' ? 'bg-amber-400 text-[#111214]' : 'text-[#9c968c] hover:text-[#edeae4]'
              }`}
            >
              Book
            </button>
            <button
              type="button"
              onClick={() => setMediaType('movie')}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                mediaType === 'movie' ? 'bg-amber-400 text-[#111214]' : 'text-[#9c968c] hover:text-[#edeae4]'
              }`}
            >
              Movie
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#b8b2a7] mb-1">Title *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={mediaType === 'book' ? 'Dune' : 'Incendies'}
                className="w-full rounded-lg border border-white/10 bg-[#0b0d10] px-3 py-2 text-sm text-[#edeae4] placeholder-[#5e5a54] focus:border-amber-400/60 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#b8b2a7] mb-1">Year</label>
              <input
                type="number"
                min="1500"
                max="2035"
                value={releaseYear}
                onChange={(e) => setReleaseYear(e.target.value)}
                placeholder="2010"
                className="w-full rounded-lg border border-white/10 bg-[#0b0d10] px-3 py-2 text-sm text-[#edeae4] placeholder-[#5e5a54] focus:border-amber-400/60 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#b8b2a7] mb-1">
              {mediaType === 'book' ? 'Author' : 'Director'}
            </label>
            <input
              value={creator}
              onChange={(e) => setCreator(e.target.value)}
              placeholder={mediaType === 'book' ? 'Frank Herbert' : 'Denis Villeneuve'}
              className="w-full rounded-lg border border-white/10 bg-[#0b0d10] px-3 py-2 text-sm text-[#edeae4] placeholder-[#5e5a54] focus:border-amber-400/60 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-[#b8b2a7] mb-1">Synopsis</label>
            <textarea
              rows={3}
              value={synopsis}
              onChange={(e) => setSynopsis(e.target.value)}
              placeholder="Short description so the vibe engine can index it accurately..."
              className="w-full rounded-lg border border-white/10 bg-[#0b0d10] px-3 py-2 text-sm text-[#edeae4] placeholder-[#5e5a54] focus:border-amber-400/60 focus:outline-none resize-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#b8b2a7] mb-1">Genres (comma-separated)</label>
              <input
                value={genresText}
                onChange={(e) => setGenresText(e.target.value)}
                placeholder="Drama, Mystery"
                className="w-full rounded-lg border border-white/10 bg-[#0b0d10] px-3 py-2 text-sm text-[#edeae4] placeholder-[#5e5a54] focus:border-amber-400/60 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#b8b2a7] mb-1">Vibe tags (comma-separated)</label>
              <input
                value={vibesText}
                onChange={(e) => setVibesText(e.target.value)}
                placeholder="slow burn, bleak, gut punch"
                className="w-full rounded-lg border border-white/10 bg-[#0b0d10] px-3 py-2 text-sm text-[#edeae4] placeholder-[#5e5a54] focus:border-amber-400/60 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-400 py-2.5 text-sm font-semibold text-[#111214] hover:bg-amber-300 disabled:opacity-60 transition-colors"
          >
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
            Add to Catalog
          </button>
        </form>
      </div>
    </div>
  );
}
