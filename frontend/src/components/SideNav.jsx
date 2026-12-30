import { NavLink } from 'react-router-dom';
import { SHOW_DEVELOPMENT_PAGE } from '../constants.js';
import { useLanguage } from '../contexts/LanguageContext.jsx';
import LogoWordmark from './LogoWordmark.jsx';
import {
  DevelopmentIcon,
  HoldingsIcon,
  NetWorthIcon,
  PerformanceIcon,
  ScenarioIcon,
  ViewpointsIcon,
} from './NavIcons.jsx';

const NAV_ITEMS = [
  { to: '/net-worth', labelKey: 'nav.netWorth', shortKey: 'nav.short.netWorth', icon: <NetWorthIcon /> },
  { to: '/portfolio', labelKey: 'nav.portfolioHoldings', shortKey: 'nav.short.holdings', icon: <HoldingsIcon /> },
  { to: '/trading-performance', labelKey: 'nav.tradingPerformance', shortKey: 'nav.short.performance', icon: <PerformanceIcon /> },
  { to: '/scenario-planning', labelKey: 'nav.scenarioPlanning', shortKey: 'nav.short.scenarios', icon: <ScenarioIcon /> },
  { to: '/viewpoints', labelKey: 'nav.viewpoints', shortKey: 'nav.short.viewpoints', icon: <ViewpointsIcon /> },
];

/**
 * Main navigation. One list of destinations, laid out by available width (see styles/layout.css):
 * a sidebar from 900px up, a bottom tab bar below it. The Development page is a sidebar-only
 * extra; on narrow widths it stays reachable from the user menu.
 */
export default function SideNav() {
  const { t } = useLanguage();

  return (
    <aside className="sideNav" aria-label={t('nav.mainNavigation')}>
      <div className="sideNavBrand">
        <LogoWordmark label={t('app.brand')} />
      </div>
      <nav className="sideNavTabs">
        {NAV_ITEMS.map(({ to, labelKey, shortKey, icon }) => (
          <NavLink
            key={to}
            to={to}
            aria-label={t(labelKey)}
            className={({ isActive }) => `navLink${isActive ? ' active' : ''}`}
          >
            {icon}
            <span className="navLabel navLabel--full" aria-hidden="true">{t(labelKey)}</span>
            <span className="navLabel navLabel--short" aria-hidden="true">{t(shortKey)}</span>
          </NavLink>
        ))}
        {SHOW_DEVELOPMENT_PAGE && (
          <NavLink
            to="/development"
            className={({ isActive }) => `navLink navLink--sidebarOnly${isActive ? ' active' : ''}`}
          >
            <DevelopmentIcon />
            <span className="navLabel navLabel--full">{t('nav.development')}</span>
          </NavLink>
        )}
      </nav>
    </aside>
  );
}
