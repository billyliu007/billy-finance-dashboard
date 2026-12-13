/**
 * Brand mark: a rounded tile with a rising line, plus the product name in the system font.
 * Colors come from tokens so it follows light and dark appearance.
 */
export default function LogoWordmark({ label }) {
  const text = String(label || '').trim() || 'My Worth Track';

  return (
    <span className="logoWordmark" role="img" aria-label={text}>
      <svg className="logoMark" width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" focusable="false">
        <rect width="28" height="28" rx="7" fill="var(--accent-fill)" />
        <path
          d="M7 18.5 11.5 14l3 3L21 10.5"
          fill="none"
          stroke="var(--on-accent)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="logoText" aria-hidden="true">{text}</span>
    </span>
  );
}
