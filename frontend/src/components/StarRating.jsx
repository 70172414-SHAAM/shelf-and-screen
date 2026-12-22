import { useState } from 'react';
import { Star } from 'lucide-react';

export default function StarRating({
  value = null,
  onChange,
  readOnly = false,
  size = 18,
  showValue = false,
}) {
  const [hovered, setHovered] = useState(null);
  const current = hovered !== null ? hovered : Number(value || 0);

  const handleSelect = (rating) => {
    if (readOnly || !onChange) return;
    if (Number(value) === rating) {
      onChange(null);
    } else {
      onChange(rating);
    }
  };

  return (
    <div className="inline-flex items-center gap-1.5">
      <div
        className="inline-flex items-center gap-0.5"
        onMouseLeave={() => setHovered(null)}
        aria-label={value ? `Rated ${value} out of 5` : 'Not rated'}
      >
        {[1, 2, 3, 4, 5].map((starIndex) => {
          const fillPercent =
            current >= starIndex ? 100 : current >= starIndex - 0.5 ? 50 : 0;

          return (
            <div
              key={starIndex}
              className={`relative ${readOnly ? '' : 'cursor-pointer'}`}
              style={{ width: size, height: size }}
            >
              <Star
                size={size}
                className="text-white/18"
                strokeWidth={1.6}
              />
              {fillPercent > 0 && (
                <div
                  className="pointer-events-none absolute inset-y-0 left-0 overflow-hidden"
                  style={{ width: `${fillPercent}%` }}
                >
                  <Star
                    size={size}
                    className="fill-amber-400 text-amber-400"
                    strokeWidth={1.6}
                  />
                </div>
              )}
              {!readOnly && (
                <>
                  <button
                    type="button"
                    aria-label={`Rate ${starIndex - 0.5} stars`}
                    onMouseEnter={() => setHovered(starIndex - 0.5)}
                    onClick={() => handleSelect(starIndex - 0.5)}
                    className="absolute inset-y-0 left-0 w-1/2 cursor-pointer"
                  />
                  <button
                    type="button"
                    aria-label={`Rate ${starIndex} stars`}
                    onMouseEnter={() => setHovered(starIndex)}
                    onClick={() => handleSelect(starIndex)}
                    className="absolute inset-y-0 right-0 w-1/2 cursor-pointer"
                  />
                </>
              )}
            </div>
          );
        })}
      </div>

      {showValue && (
        <span className="text-xs font-medium text-amber-200/90 tabular-nums">
          {value ? Number(value).toFixed(1) : '—'}
        </span>
      )}

      {!readOnly && value !== null && value !== undefined && (
        <button
          type="button"
          onClick={() => onChange && onChange(null)}
          className="ml-1 text-[11px] text-[#8e8980] hover:text-[#edeae4] transition-colors"
        >
          Clear
        </button>
      )}
    </div>
  );
}
