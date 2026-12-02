export const Drop = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path d="M12 2.5c3.6 4.6 6.6 8.2 6.6 12a6.6 6.6 0 0 1-13.2 0c0-3.8 3-7.4 6.6-12Z" fill="#3fc8da" />
    <path d="M9 14.5a3.2 3.2 0 0 0 2.6 3.1" stroke="#d9fbff" strokeWidth="1.8" strokeLinecap="round" fill="none" />
  </svg>
);

export const Flame = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M12.4 2.2c.5 3-1.3 4.5-2.7 6.2C8.4 10 7 11.7 7 14.4a5.2 5.2 0 0 0 10.4.3c0-2.3-1-3.7-2.1-4.9.1 1.5-.6 2.3-1.4 2.6.5-3.6-.1-7.6-1.5-10.2Z"
      fill="#f2923f"
    />
  </svg>
);

export const Basin = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 4v10a5 5 0 0 0 5 5h8a5 5 0 0 0 5-5V4" fill="none" stroke="#f2923f" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M6.5 13c1.5-1 3-1 4.5 0s3 1 4.5 0 1.5-.5 2-.8" fill="none" stroke="#3fc8da" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const Arrow = () => (
  <svg viewBox="0 0 10 10" aria-hidden="true">
    <path d="M5 1v7M2 5.5 5 8.5l3-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
