import { useState } from 'react';

/** Shows a property's photos, or a "No photos found" placeholder. */
export default function PhotoFrame({ photos = [], alt, compact = false }) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState({});
  const usable = photos.filter((src) => !failed[src]);

  if (!usable.length) {
    return (
      <div className={`photo photo--empty ${compact ? 'photo--compact' : ''}`} role="img" aria-label="No photos found">
        <svg viewBox="0 0 64 48" aria-hidden="true">
          <path d="M8 24L32 6l24 18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M14 20v22h36V20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="27" y="29" width="10" height="13" fill="none" stroke="currentColor" strokeWidth="2.5" />
        </svg>
        <span>No photos found</span>
      </div>
    );
  }

  const i = Math.min(index, usable.length - 1);
  const step = (d) => setIndex((i + d + usable.length) % usable.length);

  return (
    <div className={`photo ${compact ? 'photo--compact' : ''}`}>
      <img src={usable[i]} alt={alt} loading="lazy" onError={() => setFailed((f) => ({ ...f, [usable[i]]: true }))} />
      {usable.length > 1 && !compact && (
        <>
          <button type="button" className="photo__nav photo__nav--prev" aria-label="Previous photo" onClick={() => step(-1)}>‹</button>
          <button type="button" className="photo__nav photo__nav--next" aria-label="Next photo" onClick={() => step(1)}>›</button>
          <span className="photo__count">{i + 1} of {usable.length}</span>
        </>
      )}
    </div>
  );
}