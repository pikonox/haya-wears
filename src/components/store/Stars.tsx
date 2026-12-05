export function Stars({ rating, count, size = 14 }: { rating: number; count?: number; size?: number }) {
  const pct = Math.max(0, Math.min(100, (rating / 5) * 100));
  const star = "M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.8L10 1.5z";
  return (
    <span className="inline-flex items-center gap-1.5" aria-label={`Rated ${rating} out of 5${count ? `, ${count} reviews` : ""}`}>
      <span className="relative inline-block" style={{ width: size * 5, height: size }} aria-hidden="true">
        <svg viewBox="0 0 100 20" width={size * 5} height={size} className="absolute inset-0 text-line">
          {[0, 1, 2, 3, 4].map((i) => (
            <path key={i} d={star} transform={`translate(${i * 20} 0)`} fill="currentColor" />
          ))}
        </svg>
        <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${pct}%` }}>
          <svg viewBox="0 0 100 20" width={size * 5} height={size} className="text-gold">
            {[0, 1, 2, 3, 4].map((i) => (
              <path key={i} d={star} transform={`translate(${i * 20} 0)`} fill="currentColor" />
            ))}
          </svg>
        </span>
      </span>
      {count !== undefined ? <span className="text-sm text-ink-mute">({count})</span> : null}
    </span>
  );
}
