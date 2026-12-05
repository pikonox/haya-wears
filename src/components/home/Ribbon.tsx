function Row({ items, hidden }: { items: string[]; hidden?: boolean }) {
  return (
    <ul className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {items.map((item, i) => (
        <li key={i} className="flex items-center whitespace-nowrap font-display text-[1.35rem] italic md:text-2xl">
          <span className="px-6 md:px-9">{item}</span>
          <svg width="12" height="12" viewBox="0 0 12 12" className="text-gold" aria-hidden="true">
            <path d="M6 0l1.6 4.4L12 6 7.6 7.6 6 12 4.4 7.6 0 6l4.4-1.6z" fill="currentColor" />
          </svg>
        </li>
      ))}
    </ul>
  );
}

/** A slow band of promises. Duplicated once so the loop is seamless; the copy is hidden from screen readers the second time. */
export function Ribbon({ items }: { items: string[] }) {
  const list = items.filter(Boolean);
  if (!list.length) return null;
  return (
    <div className="overflow-hidden border-y border-line bg-blush py-3.5 text-ink">
      <div className="flex w-max animate-[ribbon_38s_linear_infinite] hover:[animation-play-state:paused]">
        <Row items={list} />
        <Row items={list} hidden />
      </div>
    </div>
  );
}
