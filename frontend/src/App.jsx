import { lazy, startTransition, Suspense, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import SideNav from './components/SideNav.jsx';
import UserMenu from './components/UserMenu.jsx';
import { useLanguage } from './contexts/LanguageContext.jsx';
import LogoWordmark from './components/LogoWordmark.jsx';
import { DashboardProvider, prefetchDashboard } from './contexts/DashboardContext.jsx';
import { SHOW_DEVELOPMENT_PAGE } from './constants.js';
import NetWorthPage from './pages/NetWorthPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import { fetchJson, postJson } from './utils/api.js';
import { resolveFrontendBuildVersion } from './utils/version.js';
// Page styles stay in the entry bundle: their order relative to App.css decides which rules win.
import './pages/RebalancePage.css';
import './pages/WhatIfScenariosPage.css';
import './App.css';

// The landing page ships in the entry bundle; the others load on demand.
const pageLoaders = {
  '/portfolio': () => import('./pages/PortfolioPage.jsx'),
  '/trading-performance': () => import('./pages/ProfitabilityPage.jsx'),
  '/rebalance': () => import('./pages/RebalancePage.jsx'),
  '/scenario-planning': () => import('./pages/WhatIfScenariosPage.jsx'),
  '/settings': () => import('./pages/SettingsPage.jsx'),
};
const PortfolioPage = lazy(pageLoaders['/portfolio']);
const ProfitabilityPage = lazy(pageLoaders['/trading-performance']);
const RebalancePage = lazy(pageLoaders['/rebalance']);
const WhatIfScenariosPage = lazy(pageLoaders['/scenario-planning']);
const SettingsPage = lazy(pageLoaders['/settings']);
const DevelopmentPage = lazy(() => import('./pages/DevelopmentPage.jsx'));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage.jsx'));
const AiAnalysisFab = lazy(() => import('./components/AiAnalysisFab.jsx'));

const preloadPage = (path) => pageLoaders[path]?.().catch(() => {});
// Opened directly on another page: download it while the session check is still running.
preloadPage(window.location.pathname);

/** Fetch the remaining pages once the first one has settled, so switching pages stays instant. */
const PRELOAD_PAGES_DELAY_MS = 3000;

async function fetchSession() {
  // Start both requests together; if the visitor turns out to be signed out, the dashboard one just gets a 401.
  prefetchDashboard();
  try {
    const response = await fetchJson('/api/auth/session');
    const authenticated = Boolean(response?.authenticated);
    return { isLoading: false, authenticated, user: authenticated ? response.user : null, error: '' };
  } catch (error) {
    return { isLoading: false, authenticated: false, user: null, error: error?.message || 'Auth check failed.' };
  }
}

function LoadingScreen() {
  const { t } = useLanguage();
  return (
    <main className="authScreen">
      <section className="authCard">
        <h1>My Worth Track</h1>
        <p>{t('app.checkingSession')}</p>
      </section>
    </main>
  );
}

export default function App() {
  const { t } = useLanguage();
  const hideValues = false; // Privacy mode removed; always show full values.
  const [session, setSession] = useState({ isLoading: true, authenticated: false, user: null, error: '' });
  const [buildVersion] = useState(() => resolveFrontendBuildVersion());

  async function refreshSession() {
    setSession((prev) => ({ ...prev, isLoading: true, error: '' }));
    setSession(await fetchSession());
  }

  useEffect(() => {
    // A transition lets React skip the loading flash when the page's code is already here.
    fetchSession().then((next) => startTransition(() => setSession(next)));
    const timer = setTimeout(() => {
      Object.keys(pageLoaders).forEach(preloadPage);
    }, PRELOAD_PAGES_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  async function handleLogout() {
    try {
      await postJson('/api/auth/logout', {});
    } catch {
      // ignore logout error and clear UI session anyway
    }
    setSession({ isLoading: false, authenticated: false, user: null, error: '' });
  }

  if (session.isLoading) {
    return (
      <LoadingScreen />
    );
  }

  if (!session.authenticated) {
    return <LoginPage />;
  }

  if (!session.user?.onboardingCompleted) {
    return (
      <Suspense fallback={<LoadingScreen />}>
        <OnboardingPage onCompleted={refreshSession} />
      </Suspense>
    );
  }

  return (
    <DashboardProvider>
      <div className="appShell">
        <header className="appHeader">
          <span className="appHeaderBrand">
            <LogoWordmark label={t('app.brand')} />
          </span>
          <UserMenu
            user={session.user}
            onLogout={handleLogout}
          />
        </header>
        <div className="appBody">
          <SideNav />
          <main className="mainContent">
            {session.error && <p className="error">{session.error}</p>}
            <Suspense fallback={<p>{t('app.loading')}</p>}>
              <Routes>
                <Route path="/login" element={<Navigate to="/net-worth" replace />} />
                <Route path="/onboarding" element={<Navigate to="/net-worth" replace />} />
                <Route path="/net-worth" element={<NetWorthPage hideValues={hideValues} />} />
                <Route path="/overview" element={<Navigate to="/net-worth" replace />} />
                <Route path="/portfolio" element={<PortfolioPage hideValues={hideValues} />} />
                <Route path="/trading-performance" element={<ProfitabilityPage hideValues={hideValues} />} />
                <Route path="/rebalance" element={<RebalancePage hideValues={hideValues} />} />
                <Route path="/rebalance-sell-down" element={<Navigate to="/rebalance" replace />} />
                <Route path="/strategy-simulator" element={<Navigate to="/rebalance" replace />} />
                <Route path="/scenario-planning" element={<WhatIfScenariosPage hideValues={hideValues} />} />
                <Route path="/what-if-scenarios" element={<Navigate to="/scenario-planning" replace />} />
                <Route path="/profitability" element={<Navigate to="/trading-performance" replace />} />
                {SHOW_DEVELOPMENT_PAGE && (
                  <Route path="/development" element={<DevelopmentPage frontendVersion={buildVersion} />} />
                )}
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/net-worth" replace />} />
              </Routes>
            </Suspense>
          </main>
        </div>
        <Suspense fallback={null}>
          <AiAnalysisFab />
        </Suspense>
      </div>
    </DashboardProvider>
  );
}
