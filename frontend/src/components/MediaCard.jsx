import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Film, Heart, Star } from 'lucide-react';
import { formatRating, posterPalette, statusLabel } from '../lib/format';

export default function MediaCard({
  item,
  matchScore = null,
  whyItFits = null,
  matchedTags = null,
}) {
  const [imgError, setImgError] = useState(false);
  const showImage = Boolean(item.poster_url) && !imgError;
  const userEntry = item.user_entry;
  const ratingToShow = userEntry?.rating ?? item.avg_rating;

  return (
    <Link
      to={`/media/${item.id}`}
      className="group flex flex-col rounded-xl border border-white/8 bg-[#12151a] overflow-hidden transition-all duration-200 hover:border-amber-400/35 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-black/40"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#0e1115]">
        {showImage ? (
          <img
            src={item.poster_url}
            alt={item.title}
            loading="lazy"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div
            className={`flex h-full w-full flex-col justify-between bg-gradient-to-br p-4 border-b border-white/5 ${posterPalette(
              item.title,
              item.media_type
            )}`}
          >
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-[#b4aea4]/80">
              <span>{item.media_type === 'book' ? 'Edition' : 'Feature'}</span>
              {item.release_year && <span className="tabular-nums">{item.release_year}</span>}
            </div>
            <div className="my-auto py-4">
              <p className="font-serif text-[26px] leading-[1.08] text-[#f2eee7] tracking-tight">
                {item.title}
              </p>
              <div className="mt-3 h-px w-8 bg-amber-400/50" />
              <p className="mt-2.5 text-xs font-medium text-[#b8b2a7]">
                {item.creator}
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-[#8e8980]">
              {item.media_type === 'book' ? <BookOpen size={12} /> : <Film size={12} />}
              <span className="truncate">{(item.genres || []).slice(0, 2).join(' · ') || 'Catalog'}</span>
            </div>
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2.5 bg-gradient-to-b from-black/70 via-black/25 to-transparent">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#edeae4] backdrop-blur-sm border border-white/10">
            {item.media_type === 'book' ? <BookOpen size={10} /> : <Film size={10} />}
            {item.media_type === 'book' ? 'Book' : 'Movie'}
          </span>

          {matchScore !== null && matchScore !== undefined && (
            <span className="rounded-full bg-amber-400/95 px-2 py-0.5 text-[11px] font-semibold text-[#111214] tabular-nums shadow-sm">
              {matchScore}% match
            </span>
          )}
        </div>

        {(userEntry?.is_favorite || userEntry?.status) && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 p-2.5 bg-gradient-to-t from-black/80 via-black/30 to-transparent">
            {userEntry?.status ? (
              <span className="rounded-full bg-white/12 px-2 py-0.5 text-[10px] font-medium text-[#f2eee7] backdrop-blur-sm border border-white/10">
                {statusLabel(userEntry.status, item.media_type)}
              </span>
            ) : (
              <span />
            )}
            {userEntry?.is_favorite && (
              <Heart size={14} className="fill-rose-400 text-rose-400 drop-shadow" />
            )}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-serif text-lg leading-snug text-[#f2eee7] group-hover:text-amber-200 transition-colors line-clamp-2">
            {item.title}
          </h3>
          {ratingToShow !== null && ratingToShow !== undefined && (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-amber-300 tabular-nums mt-0.5">
              <Star size={11} className="fill-amber-400 text-amber-400" />
              {formatRating(ratingToShow)}
            </span>
          )}
        </div>

        <p className="mt-1 text-xs text-[#9c968c] truncate">
          {item.creator}
          {item.release_year ? ` · ${item.release_year}` : ''}
        </p>

        {whyItFits ? (
          <p className="mt-2.5 text-xs leading-relaxed text-[#cfc8bc] line-clamp-2">
            {whyItFits}
          </p>
        ) : null}

        <div className="mt-auto pt-3 flex flex-wrap gap-1.5">
          {(matchedTags?.length ? matchedTags : item.vibe_tags || []).slice(0, 2).map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-white/5 px-2 py-0.5 text-[10px] text-[#bdb7ac] border border-white/6"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>
    </Link>
  );
}
