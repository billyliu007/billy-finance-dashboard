/**
 * Guilloche rosette: the engraved security pattern found on banknotes, drawn as two families
 * of wavy rings whose phases run in opposite directions, so the lines weave into a lattice.
 * Pure decoration (aria-hidden); styles/themes/banknote.css shows it only in that theme.
 */

const SIZE = 400;
const CENTER = SIZE / 2;
const STEPS = 360;

function ring(baseRadius, amplitude, lobes, phase) {
  let d = '';
  for (let i = 0; i <= STEPS; i += 1) {
    const t = (i / STEPS) * Math.PI * 2;
    const r = baseRadius + amplitude * Math.sin(lobes * t + phase);
    const x = CENTER + r * Math.cos(t);
    const y = CENTER + r * Math.sin(t);
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${d}Z`;
}

function buildPaths() {
  const paths = [];
  const rings = 26;
  for (let i = 0; i < rings; i += 1) {
    const base = 104 + i * 3.4;
    const phase = (i / rings) * Math.PI * 2;
    paths.push(ring(base, 9, 24, phase));
    paths.push(ring(base + 1.7, 9, 24, -phase));
  }
  // inner medallion: a quieter, tighter weave
  for (let i = 0; i < 8; i += 1) {
    const phase = (i / 8) * Math.PI;
    paths.push(ring(58 + i * 3, 5, 12, phase));
  }
  return paths;
}

// Computed once per page load; the geometry never changes.
const PATHS = buildPaths();

export default function Guilloche({ className = '' }) {
  return (
    <svg
      className={`guilloche ${className}`}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      aria-hidden="true"
      focusable="false"
    >
      <g fill="none" stroke="currentColor" strokeWidth="0.6">
        {PATHS.map((d, index) => (
          <path key={index} d={d} />
        ))}
      </g>
    </svg>
  );
}
