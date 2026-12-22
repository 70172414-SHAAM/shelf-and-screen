export function statusLabel(status, mediaType) {
  if (status === 'want') return mediaType === 'book' ? 'Want to Read' : 'Watchlist';
  if (status === 'in_progress') return mediaType === 'book' ? 'Reading' : 'Watching';
  if (status === 'finished') return mediaType === 'book' ? 'Read' : 'Watched';
  return status;
}

export function formatRating(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
  const num = Number(val);
  return Number.isInteger(num) ? `${num}.0` : num.toFixed(1);
}

export function formatDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

const BOOK_PALETTES = [
  'from-[#241c17] via-[#1b1613] to-[#100e0d] border-amber-500/20',
  'from-[#18211d] via-[#131a17] to-[#0d100f] border-emerald-500/20',
  'from-[#211920] via-[#181318] to-[#0f0d10] border-rose-400/20',
  'from-[#1e1d16] via-[#171611] to-[#0e0e0b] border-yellow-500/20',
];

const MOVIE_PALETTES = [
  'from-[#151c27] via-[#11161e] to-[#0c0e13] border-sky-400/20',
  'from-[#1b1726] via-[#15121d] to-[#0d0c12] border-violet-400/20',
  'from-[#142024] via-[#10181b] to-[#0b0f11] border-cyan-400/20',
  'from-[#231919] via-[#1a1313] to-[#100d0d] border-orange-400/20',
];

export function posterPalette(title = '', mediaType = 'book') {
  let hash = 0;
  for (let i = 0; i < title.length; i += 1) {
    hash = (hash * 31 + title.charCodeAt(i)) >>> 0;
  }
  const pool = mediaType === 'book' ? BOOK_PALETTES : MOVIE_PALETTES;
  return pool[hash % pool.length];
}
