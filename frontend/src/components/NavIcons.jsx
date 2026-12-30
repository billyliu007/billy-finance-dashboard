/**
 * Line icons for the main navigation (24×24, 1.75 stroke to match adjacent text weight).
 * Drawn for this app; they inherit color from the nav item.
 */
function Icon({ children }) {
  return (
    <svg
      className="navIcon"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function NetWorthIcon() {
  return (
    <Icon>
      <path d="M3 17.5 8.5 12l3.5 3.5L20.5 7" />
      <path d="M15 7h5.5v5.5" />
    </Icon>
  );
}

export function HoldingsIcon() {
  return (
    <Icon>
      <path d="M12 3a9 9 0 1 0 9 9h-9z" />
      <path d="M15 3.5A9 9 0 0 1 20.5 9H15z" />
    </Icon>
  );
}

export function PerformanceIcon() {
  return (
    <Icon>
      <path d="M4 20h16" />
      <rect x="5.5" y="12" width="3" height="5" rx="1" />
      <rect x="10.5" y="8" width="3" height="9" rx="1" />
      <rect x="15.5" y="4" width="3" height="13" rx="1" />
    </Icon>
  );
}

export function ScenarioIcon() {
  return (
    <Icon>
      <path d="M5 4v16" />
      <path d="M5 12c4 0 5-6 10-6h4" />
      <path d="M5 12c4 0 5 6 10 6h4" />
      <path d="m16.5 3.5 2.5 2.5-2.5 2.5" />
      <path d="m16.5 15.5 2.5 2.5-2.5 2.5" />
    </Icon>
  );
}

export function ViewpointsIcon() {
  return (
    <Icon>
      <path d="M3 20h18" />
      <path d="M5 16v-3M9 16v-5M19 16v-4" />
      <path d="M14 16V9" />
      <path d="m14 3 3 3-3 3-3-3z" />
    </Icon>
  );
}

export function DevelopmentIcon() {
  return (
    <Icon>
      <path d="m8 8-4 4 4 4" />
      <path d="m16 8 4 4-4 4" />
      <path d="m13.5 5-3 14" />
    </Icon>
  );
}
