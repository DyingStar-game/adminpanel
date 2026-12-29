/** A world being born: a disc crossed by its ring. */
export function NebulaMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" aria-hidden>
      <circle cx="12" cy="12" r="6.5" strokeWidth="1.6" />
      <path
        d="M12 18.5a6.5 6.5 0 0 0 4.6-11.1L7.4 16.6A6.5 6.5 0 0 0 12 18.5Z"
        fill="currentColor"
        stroke="none"
      />
      <path d="M2.5 21.5 21.5 2.5" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
